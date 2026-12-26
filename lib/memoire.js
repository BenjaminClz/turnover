// Dernières données affichées, gardées sur l'appareil : Turnover s'ouvre avec elles, puis se met à jour.
// Effacées à la déconnexion.
const PREFIXE = 'tv-memoire-';
const DUREE = 7 * 24 * 60 * 60 * 1000;

export function lire(userId, cle) {
  try {
    const m = JSON.parse(localStorage.getItem(`${PREFIXE}${userId}-${cle}`));
    return m && Date.now() - m.t < DUREE ? m.d : null;
  } catch { return null; }
}

export function garder(userId, cle, donnees) {
  try { localStorage.setItem(`${PREFIXE}${userId}-${cle}`, JSON.stringify({ t: Date.now(), d: donnees })); } catch { /* plus de place ou navigation privée */ }
}

export function oublier() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIXE)).forEach((k) => localStorage.removeItem(k)); } catch { /* rien à effacer */ }
}
