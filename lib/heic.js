// Photos d'iPhone (HEIC) : seuls Safari et les appareils Apple savent les afficher.
// On les convertit en JPEG dans le navigateur, avant l'envoi. Le convertisseur
// (3 Mo, public/vendor) n'est téléchargé que si une photo HEIC est choisie sur un
// navigateur qui ne sait pas la lire.
const MAX_SIDE = 2560;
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

// Renvoie le fichier tel quel, ou sa version JPEG si c'est une photo HEIC
export async function toWebImage(file) {
  if (!(await isHeicFile(file))) return file;
  const bitmap = await decode(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Conversion HEIC impossible');
  const name = `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.jpg`;
  return new File([blob], name, { type: 'image/jpeg' });
}

export const heicError = (name) => `${name} n'a pas pu être convertie. Exporte-la en JPEG, puis réessaie.`;
