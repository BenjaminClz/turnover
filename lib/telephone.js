// « 06 12 34 56 78 », « +41 79 123 45 67 » → +33612345678, +41791234567. null si ce n'est pas un numéro.
export function normaliserTelephone(saisie) {
  const t = String(saisie || '').replace(/[\s.()/-]/g, '').replace(/^00/, '+');
  if (/^0[1-9]\d{8}$/.test(t)) return `+33${t.slice(1)}`;
  if (/^\+33 ?0?[1-9]\d{8}$/.test(t)) return `+33${t.slice(-9)}`;
  return /^\+[1-9]\d{7,14}$/.test(t) ? t : null;
}
export const afficherTelephone = (t) => (/^\+33\d{9}$/.test(t || '') ? `0${t.slice(3)}`.replace(/(\d{2})(?=\d)/g, '$1 ') : t || '');
