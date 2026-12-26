// « Postuler » et « Contacter » depuis une page publique : la personne visée est gardée
// pendant l'inscription, la confirmation par e-mail et la connexion, puis la
// conversation s'ouvre avec elle.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY = 'tv-candidature';
const MAX_AGE = 30 * 24 * 60 * 60 * 1000; // oubliée au bout de 30 jours

export const cleanId = (v) => (typeof v === 'string' && UUID.test(v) ? v : null);

// ?role=joueur&contact=…&annonce=…
export function contactQuery({ role, contact, annonce }) {
  const q = new URLSearchParams();
  if (role) q.set('role', role);
  q.set('contact', contact);
  if (annonce) q.set('annonce', annonce);
  return `?${q}`;
}

// Page à ouvrir après la connexion : uniquement une adresse de l'application, ou une invitation d'équipe
export const safeNext = (v) => (typeof v === 'string' && /^(\/app(\?[\w=&%.-]*)?|\/rejoindre\/[a-z0-9]{10})$/.test(v) ? v : '/app');

export function saveCandidature(userId, { contact, annonce }) {
  try { localStorage.setItem(KEY, JSON.stringify({ userId, contact, annonce, at: Date.now() })); } catch { /* navigation privée */ }
}

// Gardée dans le navigateur, ou dans le compte si l'inscription a été confirmée sur un autre appareil
export function readCandidature(user) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* navigation privée */ }
  if (saved?.userId !== user.id) saved = user.user_metadata?.candidature;
  const contact = cleanId(saved?.contact);
  if (!contact || !(Date.now() - saved.at < MAX_AGE)) return null;
  return { contact, annonce: cleanId(saved.annonce) };
}

export function clearCandidature(supabase, user) {
  try { localStorage.removeItem(KEY); } catch { /* navigation privée */ }
  if (user.user_metadata?.candidature) supabase.auth.updateUser({ data: { candidature: null } });
}
