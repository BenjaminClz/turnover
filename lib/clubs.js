import { projeter } from '@/lib/carte';
import { simplifier, distanceKm } from '@/lib/geo';

// « RC Annemasse » et « Rugby Club Annemasse » désignent le même club
const cle = (nom) => simplifier(nom).replace(/\brc\b/g, 'rugby club').replace(/\bclub de rugby\b/g, 'rugby club').split(' ').filter((m) => !['de', 'du', 'des', 'd', 'l', 'la', 'le', 'les'].includes(m)).sort().join(' ');

// Réunit l'annuaire public et les clubs inscrits sur Turnover
// statut : 0 pas encore inscrit, 1 inscrit, 2 inscrit et recrute
export function reunir(annuaire, membres, interets = {}) {
  const parSiren = new Map(membres.filter((m) => m.siren).map((m) => [m.siren, m]));
  // Clubs inscrits sans fiche : reconnus à leur nom, dans un rayon de 12 km. La distance d'abord, le nom ensuite.
  const autres = membres.filter((m) => !m.siren && m.latitude != null).map((m) => ({ m, cle: cle(m.nom) }));
  const memeClub = (nom, lat, lon) => autres.find((o) => Math.abs(o.m.latitude - lat) < 0.12 && distanceKm(o.m.latitude, o.m.longitude, lat, lon) < 12 && o.cle === cle(nom))?.m;
  const vus = new Set();
  const points = annuaire.map(([siren, nom, ville, dep, lat, lon]) => {
    const membre = parSiren.get(siren) || memeClub(nom, lat, lon);
    if (!membre) return { siren, nom, ville, dep, lat, lon, statut: 0, attendu: interets[siren] || 0 };
    vus.add(membre.id);
    return { ...fiche(membre), dep };
  });
  membres.forEach((m) => { if (!vus.has(m.id) && m.latitude != null) points.push(fiche(m)); });
  return points.map((p) => { const [x, y] = projeter(p.lon, p.lat); return { ...p, x, y }; });
}

const fiche = (m) => ({
  id: m.id, siren: m.siren, nom: m.nom, ville: m.ville, dep: null, lat: m.latitude, lon: m.longitude,
  page: `/c/${m.adresse_page || m.id}`, annonces: m.annonces || [], statut: m.annonces?.length ? 2 : 1,
});

export const autourDe = (points, lat, lon) => points
  .map((p) => ({ ...p, distance: distanceKm(lat, lon, p.lat, p.lon) }))
  .sort((a, b) => a.distance - b.distance);

// Fiches de l'annuaire qui peuvent correspondre au compte d'un club : même nom d'abord, puis les plus proches
export function fichesPossibles(annuaire, club, demandee) {
  const mots = new Set(cle(club.nom || '').split(' '));
  const generiques = new Set(['rugby', 'club', 'union', 'sportive', 'sporting', 'association', 'stade', 'entente', 'xv', 'us', 'as']);
  return annuaire
    .map(([siren, nom, ville, dep, lat, lon]) => {
      const km = club.latitude != null ? distanceKm(club.latitude, club.longitude, lat, lon) : null;
      const communs = cle(`${nom} ${ville || ''}`).split(' ').filter((m) => mots.has(m) && !generiques.has(m)).length;
      return { siren, nom, ville, dep, km, communs, note: (siren === demandee ? 100 : 0) + (cle(nom) === cle(club.nom || '') ? 20 : 0) + communs * 6 - (km == null ? 4 : Math.min(km, 60) / 5) };
    })
    .filter((f) => f.siren === demandee || (f.communs > 0 && (f.km == null || f.km < 40)))
    .sort((a, b) => b.note - a.note).slice(0, 3);
}

// « de Toulouse », « d’Annecy », « du Mans », « des Abymes »
export function deVille(nom) {
  if (/^Le /.test(nom)) return `du ${nom.slice(3)}`;
  if (/^Les /.test(nom)) return `des ${nom.slice(4)}`;
  return /^[aeiouyhàâäéèêëîïôöùûü]/i.test(nom) ? `d’${nom}` : `de ${nom}`;
}
