'use client';

// Nom écrit sur les maillots : celui du compte, sinon celui que la personne a tapé. Reste dans son navigateur.
const CLE = 'tv-nom';

export function lireNom() {
  try {
    const tape = localStorage.getItem(CLE);
    if (tape) return tape;
    // Profil déjà ouvert sur cet appareil (voir lib/memoire.js)
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k?.startsWith('tv-memoire-') && k.endsWith('-profil')) {
        const p = JSON.parse(localStorage.getItem(k))?.d;
        if (p?.nom && p.role !== 'club') return p.nom.split(' ')[0];
      }
    }
  } catch { /* navigation privée */ }
  return '';
}

export function garderNom(nom) {
  try { if (nom.trim()) localStorage.setItem(CLE, nom.trim().slice(0, 24)); else localStorage.removeItem(CLE); } catch { /* navigation privée */ }
}
