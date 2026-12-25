// Terrain de rugby en perspective réelle : une petite caméra 3D projette les
// lignes du terrain (en mètres) vers des tracés SVG. Tout est calculé côté
// serveur, le navigateur ne reçoit que des chemins déjà dessinés.
//
// Repère : x = largeur (-35 à 35), y = longueur (0 = notre en-but, 100 = le leur), z = hauteur.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const NEAR = 1;

function makeCamera({ width, height, eye, target, focal, ox = 0.5, oy = 0.5 }) {
  const f = norm(sub(target, eye));
  const r = norm(cross(f, [0, 0, 1]));
  const u = cross(r, f);
  const toCam = (p) => { const d = sub(p, eye); return [dot(d, r), dot(d, u), dot(d, f)]; };
  const toScreen = ([cx, cy, cz]) => [width * ox + (focal * cx) / cz, height * oy - (focal * cy) / cz];
  return { toCam, toScreen, focal };
}

// Découpe un polygone au plan proche pour éviter les points derrière la caméra
function clipNear(pts) {
  const out = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const inA = a[2] >= NEAR, inB = b[2] >= NEAR;
    if (inA) out.push(a);
    if (inA !== inB) {
      const t = (NEAR - a[2]) / (b[2] - a[2]);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), NEAR]);
    }
  });
  return out;
}

const r1 = (n) => Math.round(n * 10) / 10;

// Numéro, poste (libellé de l'application), position sur le terrain en mètres
export const XV = [
  { n: 1, poste: 'Pilier', x: -10, y: 69 },
  { n: 2, poste: 'Talonneur', x: 0, y: 69 },
  { n: 3, poste: 'Pilier', x: 10, y: 69 },
  { n: 4, poste: '2e ligne', x: -3.6, y: 60.5 },
  { n: 5, poste: '2e ligne', x: 6.2, y: 60.5 },
  { n: 6, poste: '3e ligne', x: -15, y: 53 },
  { n: 7, poste: '3e ligne', x: 15, y: 53 },
  { n: 8, poste: '3e ligne', x: 0, y: 51 },
  { n: 9, poste: 'Demi de mêlée', x: -7.5, y: 43.5 },
  { n: 10, poste: "Demi d'ouverture", x: 5, y: 37.5 },
  { n: 11, poste: 'Ailier', x: -24.5, y: 29.5 },
  { n: 12, poste: 'Centre', x: -9.5, y: 31 },
  { n: 13, poste: 'Centre', x: 13, y: 31 },
  { n: 14, poste: 'Ailier', x: 24.5, y: 29.5 },
  { n: 15, poste: 'Arrière', x: 1, y: 21.5 },
];

export function buildPitch(view) {
  const cam = makeCamera(view);
  const poly = (pts) => {
    const c = clipNear(pts.map(cam.toCam));
    if (c.length < 3) return '';
    return 'M' + c.map((p) => cam.toScreen(p).map(r1).join(' ')).join('L') + 'Z';
  };
  const rect = (x1, y1, x2, y2) => poly([[x1, y1, 0], [x2, y1, 0], [x2, y2, 0], [x1, y2, 0]]);

  // Bandes de tonte
  let stripes = '';
  for (let y = -10; y < 110; y += 10) stripes += rect(-35, y, 35, y + 5);

  // Lignes pleines, à l'épaisseur réelle (légèrement forcée) : elles s'affinent au loin
  const w = 0.11;
  let lines = '';
  const across = (y) => { lines += rect(-35, y - w, 35, y + w); };
  [-10, 0, 22, 50, 78, 100, 110].forEach(across);
  lines += rect(-35 - w, -10, -35 + w, 110) + rect(35 - w, -10, 35 + w, 110);

  // Pointillés : 10 m, 5 m et 15 m
  let dashes = '';
  [40, 60].forEach((y) => { for (let x = -35; x < 35; x += 5) dashes += rect(x + 1.2, y - w * 0.8, x + 3.8, y + w * 0.8); });
  [-30, -20, 20, 30].forEach((x) => {
    [0, 5, 22, 40, 50, 60, 78, 95].forEach((y) => { dashes += rect(x - w * 0.8, y - 2, x + w * 0.8, y + 2); });
  });

  // Poteaux
  const post = (y) => {
    const t = 0.1;
    const v = (x) => poly([[x - t, y, 0], [x + t, y, 0], [x + t, y, 21], [x - t, y, 21]]);
    return v(-2.8) + v(2.8) + poly([[-2.8, y, 3 - t], [2.8, y, 3 - t], [2.8, y, 3 + t], [-2.8, y, 3 + t]]);
  };

  const players = XV.map((p) => {
    const c = cam.toCam([p.x, p.y, 0]);
    const [sx, sy] = cam.toScreen(c);
    return { n: p.n, poste: p.poste, x: r1(sx), y: r1(sy), s: Math.round((cam.focal / c[2]) * 1000) / 1000 };
  });

  return { width: view.width, height: view.height, ground: rect(-60, -30, 60, 160), field: rect(-35, -10, 35, 110), stripes, lines, dashes, posts: post(100), players };
}
