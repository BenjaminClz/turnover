import { XV } from '@/lib/pitch';

// Maillot d'un club : deux couleurs et un motif. Le tissu (plis, coutures, lumière) vient de /public/maillot.
export const MOTIFS = [
  { value: 'uni', label: 'Uni' },
  { value: 'cerceaux', label: 'Cerceaux' },
  { value: 'bande', label: 'Bande' },
  { value: 'rayures', label: 'Rayures' },
  { value: 'moities', label: 'Moitiés' },
  { value: 'epaules', label: 'Épaules' },
];

export const COULEURS_CLUB = ['#0b1f1a', '#101820', '#12356b', '#1f6fd1', '#6db3e8', '#0f6b3f', '#7a1020', '#c8102e', '#e4622b', '#f0b81e', '#ffd100', '#f4f4f0', '#5b2a86', '#6b4423'];

// Clubs qui n'ont pas encore choisi leurs couleurs
export const DEFAUT = { couleur1: '#1b4538', couleur2: '#d4ff3f', motif: 'uni' };
const HEXA = /^#[0-9a-f]{6}$/i;
export const couleursDe = (club) => (HEXA.test(club?.couleur1 || '') && HEXA.test(club?.couleur2 || '')
  ? { couleur1: club.couleur1.toLowerCase(), couleur2: club.couleur2.toLowerCase(), motif: MOTIFS.some((m) => m.value === club.motif) ? club.motif : 'uni' }
  : DEFAUT);

export function fondMaillot({ couleur1: a, couleur2: b, motif }) {
  if (motif === 'cerceaux') return `repeating-linear-gradient(180deg, ${a} 0 9.6%, ${b} 9.6% 19.2%)`;
  if (motif === 'rayures') return `repeating-linear-gradient(90deg, ${b} 0 2.9%, ${a} 2.9% 10%)`;
  if (motif === 'bande') return `linear-gradient(180deg, ${a} 0 29.5%, ${b} 29.5% 61.5%, ${a} 61.5%)`;
  if (motif === 'moities') return `linear-gradient(90deg, ${a} 50%, ${b} 50%)`;
  if (motif === 'epaules') return `linear-gradient(180deg, ${b} 0 19.5%, ${a} 19.5%)`;
  return a;
}

// Contraste entre deux couleurs (formule WCAG)
const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const BLANC = '#ffffff', NOIR = '#0d1512';
const meilleur = (choix, fonds) => choix.map((c) => [Math.min(...fonds.map((f) => contraste(c, f))), c]).sort((a, b) => b[0] - a[0])[0][1];

const surUni = (fond, autre) => (contraste(fond, autre) >= 2.6 ? autre : meilleur([BLANC, NOIR], [fond]));

// Couleurs du flocage, lisibles sur le tissu. Un contour quand le chiffre traverse deux couleurs.
export function flocage({ couleur1: a, couleur2: b, motif }) {
  const nom = surUni(a, b);
  if (motif === 'uni' || motif === 'epaules') return { nom, num: nom, contourNom: null, contourNum: null };
  if (motif === 'bande') return { nom, num: surUni(b, a), contourNom: null, contourNum: null };
  const num = meilleur([BLANC, NOIR], [a, b]);
  const contour = num === BLANC ? meilleur([a, b, NOIR], [BLANC]) : meilleur([a, b, BLANC], [NOIR]);
  // Sur les cerceaux, le nom tient entier sur la première couleur
  return motif === 'cerceaux' ? { nom, num, contourNom: null, contourNum: contour } : { nom: num, num, contourNom: contour, contourNum: contour };
}

// Ce qui est écrit dans le dos selon l'annonce : un numéro pour un joueur, un mot pour les autres
export const MOTS = { sante: 'SOINS', preparateur: 'PRÉPA', entraineur: 'COACH', arbitre: 'ARBITRE', benevole: 'BÉNÉVOLE' };
const SPECIALITES = { Kinésithérapeute: 'KINÉ', 'Médecin du sport': 'MÉDECIN', Ostéopathe: 'OSTÉO', Infirmier: 'INFIRMIER' };
export function dosDe(annonce, rang = 0) {
  const type = annonce.besoin_type || 'joueur';
  if (type !== 'joueur') return SPECIALITES[annonce.specialite] || MOTS[type] || 'STAFF';
  const numeros = XV.filter((p) => p.poste === annonce.poste).map((p) => p.n);
  return numeros.length ? String(numeros[rang % numeros.length]) : '';
}

// « Jean-Baptiste » tient sur le maillot, « Jean-Baptiste de la Tour » devient « JEAN-BAPTISTE »
export function nomDos(nom) {
  const propre = (nom || '').trim().replace(/\s+/g, ' ').toUpperCase();
  return propre.length <= 14 ? propre : propre.split(' ')[0].slice(0, 14);
}
