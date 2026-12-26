// Photos d'iPhone (HEIC) : seuls Safari et les appareils Apple savent les afficher.
// On les convertit dans le navigateur, avant l'envoi. Le convertisseur
// (3 Mo, public/vendor) n'est téléchargé que si une photo HEIC est choisie sur un
// navigateur qui ne sait pas la lire.
const TIMEOUT = 40000;
const CONVERTER = '/vendor/heic-to-1.6.7.js';

export const isHeicPath = (path) => /\.(heic|heif)$/i.test(path || '');

export async function isHeicFile(file) {
  if (isHeicPath(file.name) || /^image\/hei[cf]/i.test(file.type)) return true;
  if (file.type && !file.type.startsWith('image/')) return false;
  // Certaines photos HEIC sont renommées en .jpg : on lit la signature du fichier
  const head = new Uint8Array(await file.slice(4, 12).arrayBuffer());
  return /^ftyp(heic|heix|hevc|hevx|heim|heis)/.test(String.fromCharCode(...head));
}

async function decode(file) {
  try {
    return await createImageBitmap(file); // Safari : lecture directe
  } catch {
    const { heicTo } = await import(/* webpackIgnore: true */ CONVERTER);
    // Garde-fou : on abandonne au bout de 40 s plutôt que de bloquer la publication
    let timer;
    const tooLong = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Conversion HEIC trop longue')), TIMEOUT); });
    return Promise.race([heicTo({ blob: file, type: 'bitmap' }), tooLong]).finally(() => clearTimeout(timer));
  }
}

const encode = (canvas, type, quality) => new Promise((resolve) => { canvas.toBlob(resolve, type, quality); });

// Prépare une photo avant l'envoi : lisible partout, allégée, et réécrite sans les informations cachées
// par le téléphone (dont la position GPS du lieu où elle a été prise). Les vidéos passent telles quelles.
export async function preparerPhoto(file, max = 2000) {
  const heic = await isHeicFile(file);
  if (!heic && (!file.type.startsWith('image/') || /gif|svg/.test(file.type))) return file;
  let bitmap;
  try { bitmap = heic ? await decode(file) : await createImageBitmap(file); } catch (err) { if (heic) throw err; return file; }
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  let blob = await encode(canvas, 'image/webp', 0.82);
  // Safari ne sait pas écrire en WebP : JPEG, ou PNG pour garder un logo transparent
  if (blob?.type !== 'image/webp') blob = /png|webp/.test(file.type) ? blob : await encode(canvas, 'image/jpeg', 0.86);
  if (!blob) throw new Error('Conversion impossible');
  const name = `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`;
  return new File([blob], name, { type: blob.type });
}

export const heicError = (name) => `${name} n'a pas pu être convertie. Exporte-la en JPEG, puis réessaie.`;
