// Villes et adresses : services officiels français (IGN) et suisse (swisstopo), gratuits et sans clé.
// Turnover vit des deux côtés de la frontière : « Genève » doit donner Genève, pas un hameau du Jura.
const FRANCE = ['https://data.geopf.fr/geocodage/search', 'https://api-adresse.data.gouv.fr/search/']; // le second en secours
const SUISSE = 'https://api3.geo.admin.ch/rest/services/api/SearchServer';

const getJson = async (url) => { const res = await fetch(url); if (!res.ok) throw new Error(String(res.status)); return res.json(); };
export const simplifier = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte');
// « Annemasse, France » ou « Genève, Suisse » (anciennes saisies) : on ne garde que la ville
const sansPays = (s) => s.replace(/,\s*(France|Suisse|Switzerland)\s*$/i, '').trim();

async function chercherFrance(q, extra) {
  for (const base of FRANCE) {
    try {
      const { features = [] } = await getJson(`${base}?q=${encodeURIComponent(q)}${extra}`);
      return features.map((f) => ({
        nom: f.properties.city || f.properties.name, label: f.properties.label, pays: 'France', dep: (f.properties.context || '').split(',')[0].trim(),
        latitude: f.geometry.coordinates[1], longitude: f.geometry.coordinates[0], population: f.properties.population || 0, score: f.properties.score,
      }));
    } catch { /* service suivant */ }
  }
  return [];
}

async function chercherSuisse(q, origin, limit) {
  try {
    const { results = [] } = await getJson(`${SUISSE}?searchText=${encodeURIComponent(q)}&type=locations&origins=${origin}&sr=4326&limit=${limit}&lang=fr`);
    return results.map(({ attrs: a }) => {
      const label = a.label.replace(/<[^>]+>/g, '');
      return { nom: label.replace(/\s*\([A-Z]{2}\)$/, ''), label, pays: 'Suisse', dep: label.match(/\(([A-Z]{2})\)$/)?.[1] || '', latitude: a.lat, longitude: a.lon, population: 0 };
    });
  } catch { return []; }
}

// Propositions pendant la frappe. Le nom exact d'abord, puis les villes les plus peuplées.
export async function chercherVilles(texte, limit = 6) {
  const q = sansPays(texte || '');
  if (q.length < 2) return [];
  const [fr, ch] = await Promise.all([chercherFrance(q, `&type=municipality&autocomplete=1&limit=${limit}`), chercherSuisse(q, 'gg25', 4)]);
  const cible = simplifier(q);
  const rang = (v) => { const n = simplifier(v.nom); return n === cible ? 0 : n.startsWith(cible) ? 1 : 2; };
  return [...fr, ...ch.filter((v) => rang(v) < 2)].sort((a, b) => rang(a) - rang(b) || b.population - a.population).slice(0, limit);
}

export async function geocodeVille(ville) {
  if (!ville?.trim()) return null;
  const suisse = /,\s*(Suisse|Switzerland)\s*$/i.test(ville);
  const villes = await chercherVilles(ville);
  const v = (suisse && villes.find((x) => x.pays === 'Suisse')) || villes[0];
  return v ? { latitude: v.latitude, longitude: v.longitude, label: v.nom } : null;
}

// Adresse complète, avec repli sur la ville
export async function geocodeAdresse(adresse) {
  if (!adresse?.trim()) return null;
  const q = sansPays(adresse);
  const suisse = /,\s*(Suisse|Switzerland)\s*$/i.test(adresse) || /(^|\s)(?:CH-)?1[2-9]\d{2}\s+\p{L}/u.test(q) || /gen[eè]ve|lausanne|nyon/i.test(q);
  const [fr, ch] = await Promise.all([chercherFrance(q, '&limit=1'), suisse ? chercherSuisse(q, 'address', 1) : []]);
  const trouve = (suisse && ch[0]) || (fr[0]?.score > 0.4 ? fr[0] : null) || fr[0];
  return trouve ? { latitude: trouve.latitude, longitude: trouve.longitude, label: trouve.label } : geocodeVille(q);
}

// Formule de Haversine — distance réelle en km entre deux points GPS
export function distanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
