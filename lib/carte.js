// Carte de France vue de trois quarts, comme depuis un avion de nuit. Dessinée par nos soins sur un canvas :
// aucun fond de carte à télécharger, aucun service extérieur.
// Repère : projection Lambert (celle des cartes de France), 1 unité = 1000 km, y vers le sud.
const R = Math.PI / 180;
const N = 0.7256048376793143, F = 1.8461473497543408, RHO0 = 0.9477600800154734;

export function projeter(lon, lat) {
  const rho = F / Math.tan(Math.PI / 4 + (lat * R) / 2) ** N;
  const t = N * (lon - 3) * R;
  return [6.371 * rho * Math.sin(t), -6.371 * (RHO0 - rho * Math.cos(t))];
}

// Contours des départements : arcs partagés, compressés en écarts (format TopoJSON)
export function lireFrance({ t, a, d }) {
  const arcs = a.map((plat) => {
    const pts = new Float32Array(plat.length);
    let x = 0, y = 0;
    for (let i = 0; i < plat.length; i += 2) {
      x += plat[i]; y += plat[i + 1];
      pts[i] = x * t.scale[0] + t.translate[0];
      pts[i + 1] = y * t.scale[1] + t.translate[1];
    }
    return pts;
  });
  return { arcs, departements: d.map(([code, nom, polygones]) => ({ code, nom, anneaux: polygones.flat() })) };
}

export const VUE_FRANCE = { x: 0.02, y: 0.03, d: 1.62 };
export const D_MIN = 0.055, D_MAX = 2.1;

// Plus on descend, plus la caméra se couche
const inclinaison = (d) => 0.98 - 0.44 * Math.min(1, Math.max(0, (d - 0.1) / 1.3));

export function camera(vue, W, H, oy = 0.54, ox = 0.5) {
  const p = inclinaison(vue.d), s = Math.sin(p), c = Math.cos(p), f = Math.min(W * 1.28, H * 1.25) * 1.02;
  return {
    s, c, f, W, H, cx: W * ox, cy: H * oy, vue,
    // point au sol (x, y), hauteur z → écran, avec l'échelle locale en px par unité
    voir(x, y, z = 0) {
      const rx = x - vue.x, ry = y - vue.y, prof = vue.d - ry * s - z * c;
      if (prof < vue.d * 0.12) return null;
      const k = f / prof;
      return [this.cx + rx * k, this.cy + (ry * c - z * s) * k, k];
    },
    // écran → sol
    sol(px, py) {
      const a = (py - this.cy) / f, ry = (a * vue.d) / (c + a * s), k = f / (vue.d - ry * s);
      return [vue.x + (px - this.cx) / k, vue.y + ry];
    },
  };
}

export const km = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 1000;
const doux = (t) => t * t * (3 - 2 * t);

// Vol d'un point à l'autre : on prend de la hauteur, puis on redescend
export function vol(de, vers, ms) {
  const loin = Math.hypot(vers.x - de.x, vers.y - de.y), sommet = Math.max(de.d, vers.d, Math.min(1.5, loin * 1.6));
  const duree = ms ?? Math.min(2600, 900 + loin * 1700);
  const t0 = performance.now();
  return (now) => {
    const t = Math.min(1, (now - t0) / duree), e = doux(t);
    const bosse = Math.max(0, sommet - Math.max(de.d, vers.d)) * Math.sin(Math.PI * t);
    return { x: de.x + (vers.x - de.x) * e, y: de.y + (vers.y - de.y) * e, d: Math.exp(Math.log(de.d) + (Math.log(vers.d) - Math.log(de.d)) * e) + bosse, fini: t >= 1 };
  };
}

function halo(taille, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = taille;
  const g = c.getContext('2d'), r = taille / 2, grad = g.createRadialGradient(r, r, 0, r, r, r);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, taille, taille);
  return c;
}
let halos;
const lesHalos = () => (halos ||= {
  blanc: halo(48, [[0, 'rgba(255,248,226,1)'], [0.12, 'rgba(255,244,214,.75)'], [0.35, 'rgba(255,236,190,.16)'], [1, 'rgba(255,236,190,0)']]),
  lime: halo(96, [[0, 'rgba(240,255,190,1)'], [0.1, 'rgba(212,255,63,.85)'], [0.32, 'rgba(212,255,63,.22)'], [1, 'rgba(212,255,63,0)']]),
});

// Le dessin est en trois couches. Le sol et les clubs pas encore inscrits (près de deux mille points) ne
// sont redessinés que si la caméra bouge ; au repos, seuls les clubs vivants sont repeints.

// 1) La terre, les départements, le cercle autour de « ici »
export function dessinerSol(ctx, { cam, france, dep, ici, rayon }) {
  const { W, H } = cam;
  if (france) {
    const ecran = france.arcs.map((pts) => {
      const out = new Float32Array(pts.length);
      for (let i = 0; i < pts.length; i += 2) { const p = cam.voir(pts[i], pts[i + 1]); if (p) { out[i] = p[0]; out[i + 1] = p[1]; } else out[i] = NaN; }
      return out;
    });
    const tracer = (path, anneau) => {
      let premier = true;
      anneau.forEach((n) => {
        const inv = n < 0, a = ecran[inv ? ~n : n], m = a.length / 2;
        for (let k = 0; k < m; k += 1) {
          const i = (inv ? m - 1 - k : k) * 2;
          if (Number.isNaN(a[i])) continue;
          if (premier) { path.moveTo(a[i], a[i + 1]); premier = false; } else if (k > 0) path.lineTo(a[i], a[i + 1]);
        }
      });
      path.closePath();
    };
    const terre = new Path2D();
    france.departements.forEach((d) => d.anneaux.forEach((an) => tracer(terre, an)));
    const fond = ctx.createRadialGradient(cam.cx, cam.cy, 0, cam.cx, cam.cy, Math.max(W, H) * 0.75);
    fond.addColorStop(0, '#1C4236'); fond.addColorStop(0.55, '#143227'); fond.addColorStop(1, '#0D241D');
    ctx.fillStyle = fond;
    ctx.fill(terre);
    if (dep) {
      const p = new Path2D();
      france.departements.filter((d) => d.code === dep).forEach((d) => d.anneaux.forEach((an) => tracer(p, an)));
      ctx.fillStyle = 'rgba(212,255,63,.07)'; ctx.fill(p);
      ctx.strokeStyle = 'rgba(212,255,63,.55)'; ctx.lineWidth = 1.5; ctx.stroke(p);
    }
    ctx.beginPath();
    ecran.forEach((a) => { let leve = true; for (let i = 0; i < a.length; i += 2) { if (Number.isNaN(a[i])) { leve = true; continue; } if (leve) { ctx.moveTo(a[i], a[i + 1]); leve = false; } else ctx.lineTo(a[i], a[i + 1]); } });
    ctx.strokeStyle = 'rgba(232,238,233,.13)'; ctx.lineWidth = 1; ctx.stroke();
  }
  if (ici) {
    ctx.beginPath();
    for (let i = 0; i <= 72; i += 1) { const p = cam.voir(ici.x + (Math.cos((i / 36) * Math.PI) * rayon) / 1000, ici.y + (Math.sin((i / 36) * Math.PI) * rayon) / 1000); if (p) (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); }
    ctx.fillStyle = 'rgba(232,238,233,.05)'; ctx.fill();
    ctx.strokeStyle = 'rgba(232,238,233,.45)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.25; ctx.stroke(); ctx.setLineDash([]);
  }
}

const proximite = (vue) => Math.min(1, 0.5 / vue.d);
const taillePetit = (cam) => Math.min(1, Math.max(0.5, cam.f / 1050)); // sur un téléphone, vue d'ensemble : des points plus fins
const auLoin = (k, cam) => Math.min(1, (k / (cam.f / cam.vue.d)) ** 1.5 + 0.12); // les lumières s'estompent avec la distance
const visible = (p, { W, H }) => p && p[0] > -40 && p[0] < W + 40 && p[1] > -40 && p[1] < H + 60;

// 2) Les clubs pas encore inscrits, du rang `de` au rang `a`
export function dessinerLumieres(ctx, { cam, points, de = 0, a = points.length }) {
  const h = lesHalos(), pres = proximite(cam.vue), petit = taillePetit(cam);
  const t = (6.5 + 15 * pres) * (petit + (1 - petit) * pres);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = de; i < a; i += 1) {
    const p = cam.voir(points[i].x, points[i].y);
    if (!visible(p, cam)) continue;
    ctx.globalAlpha = (0.6 + 0.4 * pres) * auLoin(p[2], cam);
    ctx.drawImage(h.blanc, p[0] - t / 2, p[1] - t / 2, t, t);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// 3) Les clubs sur Turnover : leur projecteur monte dans la nuit. Puis le club choisi et les noms.
export function dessinerVivants(ctx, { cam, vivants, points, choisi, ici, lueur = 1, temps = 0, noms = true, police }) {
  const { W, vue } = cam, h = lesHalos(), pres = proximite(vue), petit = taillePetit(cam);
  ctx.globalCompositeOperation = 'lighter';
  const vus = [];
  vivants.forEach((c) => {
    const p = cam.voir(c.x, c.y);
    if (!visible(p, cam)) return;
    vus.push([c, p]);
    const t = (26 * petit + 34 * pres) * (c.statut === 2 ? 1 + 0.1 * Math.sin(temps / 420 + c.x * 40) : 0.8);
    const haut = cam.voir(c.x, c.y, (c.statut === 2 ? 0.085 : 0.05) * Math.min(1, vue.d * 1.4 + 0.12) * lueur);
    ctx.globalAlpha = lueur * auLoin(p[2], cam);
    if (haut) {
      const g = ctx.createLinearGradient(p[0], p[1], haut[0], haut[1]);
      g.addColorStop(0, 'rgba(212,255,63,.75)'); g.addColorStop(1, 'rgba(212,255,63,0)');
      ctx.strokeStyle = g; ctx.lineWidth = c.statut === 2 ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(haut[0], haut[1]); ctx.stroke();
    }
    ctx.drawImage(h.lime, p[0] - t / 2, p[1] - t / 2, t, t);
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // Noms : les plus importants d'abord, sans se chevaucher ni cacher un club déjà sur Turnover
  const pris = vus.map(([, p]) => [p[0] - 9, p[1] - 9, p[0] + 9, p[1] + 9]);
  if (ici) {
    const p = cam.voir(ici.x, ici.y);
    if (p) { ctx.fillStyle = '#E8EEE9'; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#0B1F1A'; ctx.lineWidth = 2; ctx.stroke(); pris.push([p[0] - 9, p[1] - 9, p[0] + 9, p[1] + 9]); }
  }
  const places = pris.length, maxNoms = W < 700 ? 9 : 18;
  const etiquette = (texte, x, y, fort) => {
    ctx.font = `${fort ? 600 : 500} ${fort ? 14 : 12.5}px ${police}`;
    const l = ctx.measureText(texte).width, b = [x + 11, y - 9, x + 15 + l, y + 9];
    if (b[2] > W - 8 || (!fort && pris.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]))) return;
    pris.push(b);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(11,31,26,.85)'; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
    ctx.strokeText(texte, x + 12, y); ctx.fillStyle = fort ? '#fff' : 'rgba(232,238,233,.86)'; ctx.fillText(texte, x + 12, y);
  };
  if (choisi) {
    const p = cam.voir(choisi.x, choisi.y);
    if (p) {
      ctx.strokeStyle = '#D4FF3F'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 12, 0, 7); ctx.stroke();
      etiquette(choisi.nom, p[0] + 6, p[1], true);
    }
  }
  if (!noms || lueur < 1 || vue.d >= 0.42) return;
  const loin = (p) => Math.hypot(p[0] - cam.cx, p[1] - cam.cy);
  [...vus.sort((u, v) => v[0].statut - u[0].statut || loin(u[1]) - loin(v[1])),
    ...points.map((c) => [c, cam.voir(c.x, c.y)]).filter(([, p]) => visible(p, cam)).sort((u, v) => loin(u[1]) - loin(v[1])).slice(0, 40)]
    .forEach(([c, p]) => { if (c !== choisi && pris.length - places < maxNoms) etiquette(c.nom, p[0], p[1], false); });
}
