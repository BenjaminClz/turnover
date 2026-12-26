// Photos à la bonne taille : une vignette de 40 px n'a pas besoin de l'original de 5 Mo.
// Le redimensionnement est fait par Vercel (compris dans l'offre gratuite), puis gardé en cache.
// Largeurs autorisées : 96, 256, 384, 640, 1080, 1920 (voir next.config.js).
export const petite = (url, w = 640) => (
  url && url.includes('/storage/v1/object/public/') ? `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url
);

// Attributs d'une photo dont la largeur dépend de l'écran
export const photo = (url, sizes = '100vw', widths = [384, 640, 1080]) => (
  petite(url) === url
    ? { src: url }
    : { src: petite(url, widths[1]), srcSet: widths.map((w) => `${petite(url, w)} ${w}w`).join(', '), sizes }
);

// Si une version réduite manque (limite atteinte, format inconnu), on affiche l'original.
// Placé dans <head> pour couvrir aussi les pages sans JavaScript React.
export const SECOURS_PHOTO = "addEventListener('error',function(e){var i=e.target;if(i&&i.tagName==='IMG'&&!i.dataset.o&&i.src.indexOf('/_next/image?')>0){i.dataset.o=1;i.removeAttribute('srcset');i.src=new URL(i.src).searchParams.get('url')}},true);";
