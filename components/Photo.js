// Photos du site : Axel (@n.ebulaw), créditées en pied de page.
// Choix volontaire : joueurs de dos, en mouvement ou en détail, aucun visage reconnaissable.
// Deux tailles par image, le navigateur prend la plus légère qui suffit.
const PHOTOS = {
  course: { w: [2000, 1000], h: 1307, alt: 'Un ailier échappe à un plaquage' },
  strap: { w: [2000, 1000], h: 1267, alt: 'Une main strappée posée sur l’épaule d’un coéquipier' },
  fete: { w: [2400, 1200], h: 1377, alt: 'Des joueurs de dos fêtent la victoire, gourdes levées vers le ciel' },
  touche: { w: [2400, 1200], h: 960, alt: 'Deux sauteurs en touche, bras tendus vers le ciel' },
  etreinte: { w: [2400, 1200], h: 1465, alt: 'Des joueurs de dos, bras sur les épaules' },
  bras: { w: [2000, 1000], h: 867, alt: 'Des bras noués dans le dos, maillots couverts de terre' },
  elan: { w: [2000, 1000], h: 800, alt: 'Un joueur en pleine course, flou de vitesse' },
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
  joueur: { photo: 'course', position: '50% 18%' },
  club: { photo: 'etreinte', position: '50% 22%' },
  staff: { photo: 'strap', position: '50% 55%' },
};
export const COVER_PHOTO = {
  joueur: { name: 'elan', position: '50% 40%' },
  club: { name: 'bras', position: '50% 50%' },
  staff: { name: 'strap', position: '50% 55%' },
};
export const homePhoto = (role) => HOME_PHOTO[kind(role)];
export const coverPhoto = (role) => COVER_PHOTO[kind(role)];
