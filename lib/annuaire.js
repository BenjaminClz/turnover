import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { supaGet } from '@/lib/lecture';
import { needPhrase } from '@/lib/needs';

// Clubs tirés des données publiques (scripts/annuaire.mjs). Lecture côté serveur, une fois.
let lecture;
export const lireAnnuaire = () => (lecture ||= readFile(path.join(process.cwd(), 'public/data/clubs.json'), 'utf8').then(JSON.parse).catch(() => { lecture = null; return { clubs: [], date: null }; }));

export async function ficheAnnuaire(siren) {
  if (!/^\d{9}$/.test(siren || '')) return null;
  const c = (await lireAnnuaire()).clubs.find((x) => x[0] === siren);
  return c ? { siren: c[0], nom: c[1], ville: c[2] } : null;
}

const villeDe = (adresse) => (adresse || '').match(/\b\d{4,5}\s+([^,]+)/)?.[1]?.trim() || null;

// Clubs inscrits, avec leurs annonces en cours ; et nombre de personnes qui attendent les autres
export async function clubsInscrits() {
  const [clubs, needs, interets] = await Promise.all([
    supaGet('public_club_profiles?select=id,nom,adresse,adresse_page,siren,latitude,longitude&limit=5000'),
    supaGet('public_club_needs?select=owner_id,besoin_type,poste,specialite,ville&order=created_at.desc&limit=2000'),
    supaGet('public_interets?select=*&limit=5000'),
  ]);
  const parClub = {};
  (needs || []).forEach((n) => { (parClub[n.owner_id] ||= []).push(n); });
  return {
    membres: (clubs || []).map(({ adresse, ...c }) => ({ ...c, ville: parClub[c.id]?.[0]?.ville || villeDe(adresse), annonces: (parClub[c.id] || []).map(needPhrase) })),
    interets: Object.fromEntries((interets || []).map((i) => [i.siren, i.joueurs])),
  };
}

const NOMS = 'Ain,Aisne,Allier,Alpes-de-Haute-Provence,Hautes-Alpes,Alpes-Maritimes,Ardèche,Ardennes,Ariège,Aube,Aude,Aveyron,Bouches-du-Rhône,Calvados,Cantal,Charente,Charente-Maritime,Cher,Corrèze,,Côte-d’Or,Côtes-d’Armor,Creuse,Dordogne,Doubs,Drôme,Eure,Eure-et-Loir,Finistère,Gard,Haute-Garonne,Gers,Gironde,Hérault,Ille-et-Vilaine,Indre,Indre-et-Loire,Isère,Jura,Landes,Loir-et-Cher,Loire,Haute-Loire,Loire-Atlantique,Loiret,Lot,Lot-et-Garonne,Lozère,Maine-et-Loire,Manche,Marne,Haute-Marne,Mayenne,Meurthe-et-Moselle,Meuse,Morbihan,Moselle,Nièvre,Nord,Oise,Orne,Pas-de-Calais,Puy-de-Dôme,Pyrénées-Atlantiques,Hautes-Pyrénées,Pyrénées-Orientales,Bas-Rhin,Haut-Rhin,Rhône,Haute-Saône,Saône-et-Loire,Sarthe,Savoie,Haute-Savoie,Paris,Seine-Maritime,Seine-et-Marne,Yvelines,Deux-Sèvres,Somme,Tarn,Tarn-et-Garonne,Var,Vaucluse,Vendée,Vienne,Haute-Vienne,Vosges,Yonne,Territoire de Belfort,Essonne,Hauts-de-Seine,Seine-Saint-Denis,Val-de-Marne,Val-d’Oise'.split(',');
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const DEPARTEMENTS = [
  ...NOMS.map((nom, i) => ({ code: String(i + 1).padStart(2, '0'), nom })).filter((d) => d.nom),
  { code: '2A', nom: 'Corse-du-Sud' }, { code: '2B', nom: 'Haute-Corse' },
  { code: '971', nom: 'Guadeloupe' }, { code: '972', nom: 'Martinique' }, { code: '973', nom: 'Guyane' }, { code: '974', nom: 'La Réunion' }, { code: '976', nom: 'Mayotte' },
].map((d) => ({ ...d, slug: `${slug(d.nom)}-${d.code.toLowerCase()}` }));

// « en Haute-Savoie », « dans l'Ain », « à Paris »…
const DANS_LE = /^(Ain|Aisne|Allier|Ardèche|Ariège|Aube|Aude|Aveyron|Eure|Hérault|Indre|Isère|Oise|Orne|Yonne|Essonne)$/;
const DANS_LE2 = /^(Calvados|Cantal|Cher|Doubs|Finistère|Gard|Gers|Jura|Loiret|Lot|Morbihan|Nord|Pas-de-Calais|Puy-de-Dôme|Bas-Rhin|Haut-Rhin|Rhône|Tarn|Var|Vaucluse|Territoire de Belfort|Val-de-Marne|Val-d’Oise)$/;
const PLURIEL = /^(Alpes-|Hautes-|Ardennes|Bouches-|Côtes-|Landes|Pyrénées-|Yvelines|Deux-|Vosges|Hauts-)/;
const SINGULIER_LA = /^(Charente|Corrèze|Creuse|Dordogne|Drôme|Haute-|Loire|Lozère|Manche|Marne|Mayenne|Meuse|Moselle|Nièvre|Sarthe|Savoie|Somme|Vendée|Vienne|Gironde|Seine-|Saône-|Meurthe-|Ille-|Maine-|Côte-|Charente-|Indre-|Eure-|Corse|Guadeloupe|Martinique|Guyane)/;
export const enDepartement = ({ nom }) => (
  nom === 'Paris' || nom === 'Mayotte' ? `à ${nom}` : nom === 'La Réunion' ? 'à La Réunion'
    : DANS_LE.test(nom) ? `dans l’${nom}` : DANS_LE2.test(nom) || /^(Loir-et-Cher|Lot-et-Garonne|Tarn-et-Garonne)$/.test(nom) ? `dans le ${nom}`
      : PLURIEL.test(nom) ? `dans les ${nom}` : SINGULIER_LA.test(nom) ? `en ${nom}` : `dans le ${nom}`
);
