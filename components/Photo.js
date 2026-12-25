// Photos du site : Axel (@n.ebulaw), créditées en pied de page.
// Deux tailles par image, le navigateur prend la plus légère qui suffit.
const PHOTOS = {
  course: { w: [2000, 1000], h: 1307, alt: 'Un ailier échappe à un plaquage' },
  cercle: { w: [2400, 1200], h: 1408, alt: 'Une équipe en cercle sous les poteaux avant le match' },
  strap: { w: [2000, 1000], h: 1267, alt: 'Une main strappée posée sur l’épaule d’un coéquipier' },
  epaules: { w: [2400, 1200], h: 1440, alt: 'Des joueurs de dos, bras sur les épaules, avant l’engagement' },
  victoire: { w: [2400, 1200], h: 1504, alt: 'Une équipe fête sa victoire, bras levés' },
  passe: { w: [2400, 1200], h: 1344, alt: 'Un joueur s’apprête à écarter le ballon' },
  melee: { w: [2400, 1200], h: 1280, alt: 'Une mêlée, vue derrière le numéro 13' },
  numeros: { w: [2400, 1200], h: 1495, alt: 'Les numéros 9, 14 et 15 de dos, face aux montagnes' },
  onze: { w: [1400, 800], h: 1728, alt: 'Un numéro 11 de dos, mains sur les hanches' },
  ballon: { w: [1400, 800], h: 1176, alt: 'Un ballon posé sur son tee' },
};

export default function Photo({ name, sizes = '100vw', position, decorative = false, priority = false, className, style }) {
  const p = PHOTOS[name];
  if (!p) return null;
  const [big, small] = p.w;
  return (
    <img
      className={className}
      src={`/photos/${name}-${big}.webp`}
      srcSet={`/photos/${name}-${small}.webp ${small}w, /photos/${name}-${big}.webp ${big}w`}
      sizes={sizes} width={big} height={p.h}
      alt={decorative ? '' : p.alt}
      loading={priority ? 'eager' : 'lazy'} decoding="async"
      style={{ objectPosition: position, ...style }}
    />
  );
}

// Photo de l'accueil connecté et couverture de profil, selon le type de compte
const kind = (role) => (role === 'club' ? 'club' : role === 'joueur' || !role ? 'joueur' : 'staff');
export const HOME_PHOTO = {
  joueur: { photo: 'passe', position: '50% 62%' },
  club: { photo: 'cercle', position: '50% 48%' },
  staff: { photo: 'strap', position: '50% 55%' },
};
export const COVER_PHOTO = {
  joueur: { name: 'course', position: '50% 12%' },
  club: { name: 'epaules', position: '50% 34%' },
  staff: { name: 'strap', position: '50% 55%' },
};
export const homePhoto = (role) => HOME_PHOTO[kind(role)];
export const coverPhoto = (role) => COVER_PHOTO[kind(role)];
