// Annuaire des clubs de rugby de France, à partir de deux services publics ouverts :
//   recherche-entreprises.api.gouv.fr (associations déclarées, Insee) et geo.api.gouv.fr (communes).
// Écrit public/data/clubs.json. Lancé tout seul avant chaque mise en ligne ; ne refait le travail
// que si le fichier a plus de 30 jours. En cas de panne, l'ancien fichier est gardé.
//
// Seuls le nom et la commune sont repris. L'adresse ne l'est pas : le siège d'une petite
// association est souvent le domicile de son président.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const SORTIE = new URL('../public/data/clubs.json', import.meta.url);
const CACHE = new URL('../.next/cache/clubs.json', import.meta.url); // gardé par Vercel d'une mise en ligne à l'autre
const API = process.env.ANNUAIRE_API || 'https://recherche-entreprises.api.gouv.fr/search';
const COMMUNES = process.env.ANNUAIRE_COMMUNES || 'https://geo.api.gouv.fr/communes?fields=nom,code,centre,codeDepartement&format=json';
const AGE_MAX = 30 * 24 * 60 * 60 * 1000;
const PAUSE = Number(process.env.ANNUAIRE_PAUSE ?? 170); // le service accepte 7 demandes par seconde
const LIMITE = 100 * 1000; // au-delà, on s'arrête avec ce qu'on a plutôt que de bloquer la mise en ligne

const DEPARTEMENTS = [
  ...Array.from({ length: 95 }, (_, i) => String(i + 1).padStart(2, '0')).filter((d) => d !== '20'), '2A', '2B', '971', '972', '973', '974', '976',
];
// Instances, amicales, autres formes de rugby : ce ne sont pas des clubs de rugby à XV à rejoindre
const EXCLUS = /\b(COMITE|LIGUE|DISTRICT|FEDERATION|SYNDICAT|SUPPORTERS?|AMIS|AMICALE|PARTENAIRES?|ENTREPRISES|VETERANS?|ANCIENS|ARBITRES|EDUCATEURS|MUSEE|BUVETTE|BOUTIQUE|GESTION|COOPERATION|FONDATION|FONDS|ECOLE|COLLEGE|LYCEE|UNIVERSITAIRE|ETUDIANTS?|INSTITUT|CENTRE DE FORMATION|TAG|TOUCH|FLAG|FAUTEUIL|SUBAQUATIQUE|BEACH|XIII|A 13|TREIZE|BOULE|PETANQUE|SCI|IMMOBILIERE?)\b/;

const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });
const debut = Date.now();
let prochaine = 0;

async function demander(url, essais = 4) {
  for (let i = 0; i < essais; i += 1) {
    const quand = Math.max(Date.now(), prochaine);
    prochaine = quand + PAUSE;
    await attendre(quand - Date.now());
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'turnover-sport.fr' }, signal: AbortSignal.timeout(20000) });
      if (res.ok) return await res.json();
      if (res.status !== 429 && res.status < 500) throw new Error(`Refusé : ${res.status}`);
      await attendre((Number(res.headers.get('retry-after')) || 1 + i) * 1000);
    } catch (err) {
      if (/Refusé/.test(err.message) || i === essais - 1) throw err;
      await attendre(500 * (i + 1));
    }
  }
  throw new Error('Service indisponible');
}

const PETITS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'sur', 'sous', 'au', 'aux', 'lès', 'les', 'a']);
const SIGLES = /^(?:[A-Z]{1,2}|[^AEIOUY]{2,5}|[IVX]+|USA|USC|USM|USAP|ASM|ASC|ASV|ASR|AS|US|UA|UAS|SA|SO|CA|CO|EA|ES|OL|UR|AR|RO|USO|UCS|ROC|RAC|COS|SAM|ACS|XV)$/;
const ACCENTS = { ecole: 'école', etoile: 'étoile', evian: 'évian', etudiants: 'étudiants', association: 'association', feminin: 'féminin', pays: 'pays', vallee: 'vallée', cote: 'côte', region: 'région', olympique: 'olympique', mediterranee: 'méditerranée', pyrenees: 'pyrénées', rhone: 'rhône', isere: 'isère', ardeche: 'ardèche', drome: 'drôme', herault: 'hérault', lozere: 'lozère', savoie: 'savoie', leman: 'léman', chateau: 'château', saone: 'saône',
  bearn: 'béarn', filliere: 'fillière', correze: 'corrèze', vendee: 'vendée', gevaudan: 'gévaudan', perigord: 'périgord', cotes: 'côtes', foret: 'forêt', ile: 'île', cevennes: 'cévennes', metropole: 'métropole', athletique: 'athlétique', regional: 'régional', riviere: 'rivière' };
const ABREGES = { st: 'Saint', ste: 'Sainte', mt: 'Mont' };
const capitale = (m) => m.charAt(0).toUpperCase() + m.slice(1);

// « RUGBY CLUB D'ANNEMASSE » → « Rugby Club d'Annemasse ». `villes` rend ses accents au nom de la commune.
export function joliNom(brut, commune = '') {
  const accents = new Map(commune.toLowerCase().split(/[\s'-]+/).map((m) => [m.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), m]));
  return brut.replace(/\s*\([^)]*\)\s*$/, '').replace(/[,;.]+\s*$/, '').replace(/\s+/g, ' ').trim().split(' ').map((mot, i) => (
    mot.split(/(['’-])/).map((part, j, tous) => {
      if (/^['’-]?$/.test(part)) return part;
      const bas = part.toLowerCase();
      if ((tous[j + 1] === "'" || tous[j + 1] === '’') && part.length <= 2) return i === 0 && j === 0 ? capitale(bas) : bas;
      if (PETITS.has(bas) && (i > 0 || j > 0)) return bas;
      if (ABREGES[bas]) return ABREGES[bas];
      if (SIGLES.test(part) && !PETITS.has(bas)) return part;
      return capitale(accents.get(bas) || ACCENTS[bas] || bas);
    }).join('')
  )).join(' ');
}

async function lireAncien() {
  for (const f of [SORTIE, CACHE]) { try { const d = JSON.parse(await readFile(f, 'utf8')); if (d.clubs.length) return d; } catch { /* fichier suivant */ } }
  return null;
}
async function ecrire(donnees) {
  for (const f of [SORTIE, CACHE]) {
    await mkdir(new URL('.', f), { recursive: true });
    await writeFile(f, JSON.stringify(donnees));
  }
}

async function main() {
  const ancien = await lireAncien();
  if (ancien?.clubs?.length > 200 && Date.now() - new Date(ancien.date) < AGE_MAX && !process.argv.includes('--force')) {
    await ecrire(ancien);
    console.log(`Annuaire à jour : ${ancien.clubs.length} clubs.`);
    return;
  }

  const communes = new Map((await demander(COMMUNES)).map((c) => [c.code, c]));
  const trouves = new Map();
  const taches = DEPARTEMENTS.flatMap((dep) => ['rugby', 'xv'].map((q) => ({ dep, q, page: 1 })));
  let manques = 0;

  const travailler = async () => {
    while (taches.length) {
      if (Date.now() - debut > LIMITE) { manques += taches.splice(0).length; return; }
      const { dep, q, page } = taches.shift();
      try {
        const params = new URLSearchParams({ q, departement: dep, activite_principale: '93.12Z', etat_administratif: 'A', per_page: 25, page, minimal: true, include: 'siege' });
        const rep = await demander(`${API}?${params}`);
        if (page === 1) for (let p = 2; p <= Math.min(rep.total_pages || 1, 20); p += 1) taches.push({ dep, q, page: p });
        for (const e of rep.results || []) {
          const nom = e.nom_raison_sociale || e.nom_complet || '';
          const c = communes.get(e.siege?.commune);
          if (!c?.centre || trouves.has(e.siren)) continue;
          if (e.opposition_diffusion_commerciale || e.statut_diffusion === 'P' || !/^9/.test(e.nature_juridique || '')) continue;
          if (EXCLUS.test(nom) || !/RUGBY|\bXV\b|\bRC\b/.test(nom)) continue;
          const [lon, lat] = c.centre.coordinates;
          trouves.set(e.siren, [e.siren, joliNom(nom, c.nom), c.nom, c.codeDepartement, Math.round(lat * 1000) / 1000, Math.round(lon * 1000) / 1000]);
        }
      } catch (err) { manques += 1; console.warn(`Annuaire, ${dep} (${q}, page ${page}) : ${err.message}`); }
    }
  };
  await Promise.all(Array.from({ length: 5 }, travailler));

  const clubs = [...trouves.values()].sort((a, b) => a[3].localeCompare(b[3]) || a[2].localeCompare(b[2], 'fr') || a[1].localeCompare(b[1], 'fr'));
  // Récolte incomplète : on ne remplace pas une bonne liste par une moins bonne
  if (clubs.length < 200 || (ancien?.clubs?.length > clubs.length * 1.15)) throw new Error(`liste trop courte (${clubs.length} clubs, ${manques} demandes en échec)`);
  await ecrire({ date: new Date().toISOString().slice(0, 10), clubs });
  console.log(`Annuaire : ${clubs.length} clubs en ${Math.round((Date.now() - debut) / 1000)} s${manques ? `, ${manques} demandes en échec` : ''}.`);
}

if (process.argv[1]?.endsWith('annuaire.mjs')) {
  main().catch(async (err) => {
    console.warn(`Annuaire non mis à jour : ${err.message}`);
    // La mise en ligne continue quoi qu'il arrive : la carte affiche alors les clubs déjà connus
    await ecrire((await lireAncien()) || { date: null, clubs: [] });
  });
}
