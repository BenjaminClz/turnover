import qrcode from 'qrcode-generator';
import { buildPitch } from '@/lib/pitch';
import { NUMEROS } from '@/lib/constants';
import { needPhrase } from '@/lib/needs';
import { SITE_URL } from '@/lib/site';

// Affiche d'une annonce, dessinée par next/og (Satori) : un sous-ensemble du CSS,
// et display: flex sur chaque bloc qui a plusieurs enfants.
export const FORMATS = {
  story: { width: 1080, height: 1920 },
  publication: { width: 1080, height: 1350 },
};

const C = { bg: '#0B1F1A', field: '#12332A', stripe: '#163B30', line: '#E8EEE9', text: '#E8EEE9', muted: '#A9B8AF', lime: '#D4FF3F' };

// Instagram recouvre le haut et le bas d'une story : rien d'important au-dessus de 230 ni au-dessous de 1640.
// Le numéro (ou les poteaux, pour le staff) est posé sur le terrain, juste au-dessus du bandeau.
const LAYOUT = {
  story: { top: 236, headline: 404, band: 1330, numero: 560, pitch: { eye: [0, -22, 17], target: [0, 40, 0], focal: 1120, ox: 0.5, oy: 0.6 } },
  publication: { top: 64, headline: 214, band: 1010, numero: 420, pitch: { eye: [0, -22, 17], target: [0, 40, 0], focal: 1000, ox: 0.5, oy: 0.56 } },
};
const BAND = 268;
const LARGEUR = 936;

let fontsPromise;
export function loadAfficheFonts(origin) {
  fontsPromise ||= Promise.all([['Archivo', 800, 'archivo-800'], ['Archivo', 600, 'archivo-600'], ['Anton', 400, 'anton']].map(async ([name, weight, file]) => {
    const res = await fetch(`${origin}/fonts/affiche/${file}.ttf`);
    if (!res.ok) throw new Error(`Police ${file} introuvable`);
    return { name, weight, style: 'normal', data: await res.arrayBuffer() };
  })).catch((err) => { fontsPromise = null; throw err; });
  return fontsPromise;
}

const svg = (width, height, body) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`)}`;

function pitchImage({ width, height }, view) {
  const p = buildPitch({ width, height, ...view });
  return svg(width, height, `
    <defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.bg}"/><stop offset=".42" stop-color="${C.bg}" stop-opacity="0"/></linearGradient></defs>
    <rect width="${width}" height="${height}" fill="${C.bg}"/>
    <path d="${p.field}" fill="${C.field}"/><path d="${p.stripes}" fill="${C.stripe}"/>
    <path d="${p.dashes}" fill="${C.line}" opacity=".45"/><path d="${p.lines}" fill="${C.line}" opacity=".7"/>
    <rect width="${width}" height="${height}" fill="url(#f)"/>`);
}

function qrImage(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return svg(n * 10, n * 10, `<path transform="scale(10)" d="${d}" fill="${C.bg}" shape-rendering="crispEdges"/>`);
}

const initials = (nom) => (nom || '?').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

// Poteaux de rugby : remplacent le numéro quand on cherche un membre du staff
const posts = (h) => svg(420, h, `<path d="M14 0V${h}M406 0V${h}M14 ${Math.round(h * 0.66)}H406" stroke="${C.lime}" stroke-width="22" fill="none"/>`);

export function Affiche({ club, need, logo, format }) {
  const size = FORMATS[format];
  const l = LAYOUT[format];
  const numero = (need.besoin_type || 'joueur') === 'joueur' ? NUMEROS[need.poste] : null;

  // « un » reste collé au mot suivant, et le mot le plus long doit tenir sur une ligne
  const poste = needPhrase(need).replace('un ', 'un\u00a0').replace(/'/g, '’');
  const plusLong = Math.max(...poste.split(' ').map((w) => w.length));
  const titreSize = Math.min(112, Math.floor(LARGEUR / (plusLong * 0.63)));

  const lieu = [need.besoin_type === 'joueur' || !need.besoin_type ? need.niveau : null, need.ville].filter(Boolean).join(', ');
  // « 6-8 » et « 12/13 » prennent plus de place que « 10 »
  const numeroSize = numero ? Math.round(l.numero * ({ 1: 1, 2: 1, 3: 0.8, 4: 0.68 }[numero.length] || 0.6)) : 0;

  return (
    <div style={{ ...size, display: 'flex', position: 'relative', background: C.bg, color: C.text, fontFamily: 'Archivo', fontWeight: 600 }}>
      <img src={pitchImage(size, l.pitch)} width={size.width} height={size.height} style={{ position: 'absolute', top: 0, left: 0 }} />

      <div style={{ position: 'absolute', top: 0, left: 0, width: size.width, height: l.band - 34, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', color: C.lime, fontWeight: 800 }}>
        {numero
          ? <div style={{ display: 'flex', fontSize: numeroSize, lineHeight: 0.73, letterSpacing: -numeroSize * 0.05 }}>{numero}</div>
          : <img src={posts(Math.round(l.numero * 0.8))} width={420} height={Math.round(l.numero * 0.8)} style={{ marginBottom: -34 }} />}
      </div>

      <div style={{ position: 'absolute', top: l.top, left: 72, width: LARGEUR, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {logo
            ? <img src={logo} width={116} height={116} style={{ borderRadius: 9999, objectFit: 'contain', background: '#FFFFFF' }} />
            : <div style={{ width: 116, height: 116, borderRadius: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.text, color: C.bg, fontWeight: 800, fontSize: 44 }}>{initials(club.nom)}</div>}
          <div style={{ display: 'flex', marginLeft: 28, fontSize: club.nom.length > 20 ? 34 : 44, maxWidth: 540, lineHeight: 1.1 }}>{club.nom}</div>
        </div>
        <div style={{ display: 'flex', fontFamily: 'Anton', fontWeight: 400, fontSize: 42, letterSpacing: 1 }}>TURNOVER</div>
      </div>

      <div style={{ position: 'absolute', top: l.headline, left: 72, width: LARGEUR + 40, display: 'flex', flexDirection: 'column', fontWeight: 800, fontSize: titreSize, lineHeight: 1, letterSpacing: -titreSize * 0.035 }}>
        <div style={{ display: 'flex' }}>On cherche</div>
        <div style={{ display: 'flex' }}>{poste}</div>
      </div>

      <div style={{ position: 'absolute', left: 72, top: l.band, width: LARGEUR, height: BAND, display: 'flex', background: C.text, color: C.bg }}>
        <div style={{ width: BAND, height: BAND, display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.lime }}>
          <img src={qrImage(`${SITE_URL}/c/${club.adresse_page || club.id}`)} width={212} height={212} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingLeft: 36, width: LARGEUR - BAND }}>
          <div style={{ display: 'flex', fontWeight: 800, fontSize: 46, letterSpacing: -1.6, lineHeight: 1.05 }}>Scanne pour postuler</div>
          {lieu && <div style={{ display: 'flex', fontSize: 34, marginTop: 14, lineHeight: 1.2 }}>{lieu}</div>}
          {need.urgence && <div style={{ display: 'flex', fontSize: 34, lineHeight: 1.2 }}>{need.urgence}</div>}
          <div style={{ display: 'flex', fontSize: 28, marginTop: 14, color: '#3C5249' }}>turnover-sport.fr</div>
        </div>
      </div>
    </div>
  );
}
