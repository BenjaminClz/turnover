import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { couleursDe, flocage, nomDos } from '@/lib/maillot';

// Images d'aperçu (WhatsApp, Instagram, LinkedIn…) : le maillot accroché au vestiaire, aux couleurs du club.
// Rendu par next/og (Satori), sans masque ni mode de fusion : le décor est percé à la forme du maillot
// (og-maillot.png, avec ses plis) et posé par-dessus les couleurs.
export const TAILLE = { width: 1200, height: 630 };
const M = { x: 682, y: 98, t: 404 }; // place du maillot dans l'image
const LISERE = 'M387.8 119.5L383.2 119.0L380.8 119.5L378.0 121.8L370.2 137.2L362.0 149.2L350.0 162.5L336.8 173.5L335.5 175.2L334.8 179.2L335.5 182.8L337.8 185.2L342.0 186.8L347.2 185.8L359.8 175.2L374.8 159.0L384.2 145.2L391.5 130.5L392.2 127.0L391.5 123.0ZM15.8 119.8L13.0 122.8L13.0 130.2L16.2 138.8L25.2 154.0L37.5 168.8L58.2 188.2L62.0 189.0L66.0 188.0L69.2 184.5L69.8 180.2L68.5 176.5L50.2 159.0L40.2 147.2L33.8 137.2L26.2 121.0L23.5 119.0L20.8 118.5ZM240.0 35.2L236.5 30.2L233.8 29.8L216.2 36.8L201.0 39.8L193.0 40.0L181.8 37.5L171.2 31.0L168.2 30.0L166.0 31.5L163.8 36.0L168.0 38.2L172.0 43.2L178.5 48.8L187.2 51.0L194.0 51.2L214.8 49.0L216.8 47.2L231.5 42.5L235.8 38.2L240.0 36.0Z'; // col et bords de manches

const fichier = (nom) => readFile(path.join(process.cwd(), 'public', nom));
let fonds;
const chargerFonds = () => (fonds ||= Promise.all([
  fichier('maillot/og-fond.jpg').then((b) => `data:image/jpeg;base64,${b.toString('base64')}`),
  fichier('maillot/og-maillot.png').then((b) => `data:image/png;base64,${b.toString('base64')}`),
  fichier('fonts/affiche/archivo-800.ttf'), fichier('fonts/affiche/archivo-600.ttf'), fichier('fonts/affiche/anton.ttf'),
]).catch((err) => { fonds = null; throw err; }));

// Le motif en rectangles : Satori ne connaît pas les dégradés répétés
function Motif({ couleur1: a, couleur2: b, motif }) {
  const t = M.t, bandes = [];
  if (motif === 'cerceaux') for (let y = 0.096; y < 1; y += 0.192) bandes.push([0, y * t, t, 0.096 * t]);
  if (motif === 'rayures') for (let x = 0; x < 1; x += 0.1) bandes.push([x * t, 0, 0.029 * t, t]);
  if (motif === 'bande') bandes.push([0, 0.295 * t, t, 0.32 * t]);
  if (motif === 'moities') bandes.push([t / 2, 0, t / 2, t]);
  if (motif === 'epaules') bandes.push([0, 0, t, 0.195 * t]);
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: t, height: t, display: 'flex', background: a }}>
      {bandes.map(([left, top, width, height], i) => <div key={i} style={{ position: 'absolute', left, top, width, height, background: b }} />)}
    </div>
  );
}

const typo = (s) => (s || '').replace(/'/g, '’');
const taille = (texte, max, large) => Math.min(max, Math.floor(large / (Math.max(...texte.split(' ').map((m) => m.length)) * 0.64)));

// titre : grand texte ; sous : une ligne ou deux ; note : l'essentiel, dans le bandeau jaune-vert
export async function imagePartage({ titre, sous, note, club, nom = 'Ton nom', numero, chasuble = false, logo }) {
  const [fond, fenetre, f800, f600, anton] = await chargerFonds();
  const c = chasuble ? { couleur1: '#d4ff3f', couleur2: '#0b1f1a', motif: 'uni' } : couleursDe(club);
  const f = flocage(c), dos = nomDos(nom), num = String(numero || ''), mot = num && !/^\d+$/.test(num);
  const tNom = Math.min(M.t * 0.082, (M.t * 0.49) / (Math.max(6, dos.length) * 0.74));
  const tNum = mot ? Math.min(M.t * 0.15, (M.t * 0.5) / (num.length * 0.8)) : M.t * 0.37;
  const contour = (col, px) => (col ? { textShadow: [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([x, y]) => `${x * px}px ${y * px}px 0 ${col}`).join(', ') } : {});
  const t = typo(titre);
  return new ImageResponse(
    (
      <div style={{ ...TAILLE, display: 'flex', position: 'relative', background: '#0B1F1A', color: '#E8EEE9', fontFamily: 'Archivo', fontWeight: 600 }}>
        <img src={fond} width={1200} height={630} style={{ position: 'absolute', top: 0, left: 0 }} />
        <div style={{ position: 'absolute', left: M.x, top: M.y, width: M.t, height: M.t, display: 'flex', overflow: 'hidden' }}>
          <Motif {...c} />
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${M.t} ${M.t}" width="${M.t}" height="${M.t}"><path d="${LISERE}" fill="${c.couleur2}"/></svg>`)}`} width={M.t} height={M.t} style={{ position: 'absolute', top: 0, left: 0 }} />
          {dos && <div style={{ position: 'absolute', top: M.t * 0.205, left: 0, width: M.t, display: 'flex', justifyContent: 'center', fontWeight: 800, fontSize: tNom, lineHeight: 1, color: f.nom, ...contour(f.contourNom, 1.4) }}>{dos}</div>}
          {num && <div style={{ position: 'absolute', top: M.t * (mot ? 0.345 : 0.305), left: 0, width: M.t, display: 'flex', justifyContent: 'center', fontWeight: 800, fontSize: tNum, lineHeight: 1, letterSpacing: mot ? -0.5 : -tNum * 0.05, color: f.num, ...contour(f.contourNum, 5) }}>{num}</div>}
          <img src={fenetre} width={M.t} height={M.t} style={{ position: 'absolute', top: 0, left: 0 }} />
        </div>
        <div style={{ position: 'absolute', left: 64, top: 0, width: 580, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {logo && <img src={logo} width={92} height={92} style={{ borderRadius: 9999, objectFit: 'contain', background: '#FFFFFF', marginBottom: 26 }} />}
          <div style={{ display: 'flex', fontWeight: 800, fontSize: taille(t, t.length > 34 ? 56 : t.length > 22 ? 64 : 78, 580), lineHeight: 1.02, letterSpacing: -2, textWrap: 'balance' }}>{t}</div>
          {sous && <div style={{ display: 'flex', marginTop: 18, fontSize: 30, lineHeight: 1.3, color: '#C3CCC5', whiteSpace: 'pre-wrap' }}>{typo(sous)}</div>}
          {note && <div style={{ display: 'flex', alignSelf: 'flex-start', marginTop: 30, padding: '12px 22px', background: '#D4FF3F', color: '#0B1F1A', fontWeight: 800, fontSize: Math.min(32, Math.floor(536 / (note.length * 0.6))), letterSpacing: -0.5 }}>{typo(note)}</div>}
        </div>
        <div style={{ position: 'absolute', left: 64, bottom: 40, display: 'flex', fontFamily: 'Anton', fontWeight: 400, fontSize: 28, letterSpacing: 1, color: '#E8EEE9' }}>TURNOVER</div>
      </div>
    ),
    {
      ...TAILLE,
      fonts: [{ name: 'Archivo', data: f800, weight: 800, style: 'normal' }, { name: 'Archivo', data: f600, weight: 600, style: 'normal' }, { name: 'Anton', data: anton, weight: 400, style: 'normal' }],
    },
  );
}
