'use client';

import { useEffect, useMemo, useRef } from 'react';
import { camera, dessinerSol, dessinerLumieres, dessinerVivants, lireFrance, vol, projeter, VUE_FRANCE, D_MIN, D_MAX } from '@/lib/carte';

// Sur un téléphone, le titre et la recherche occupent le haut : la carte est centrée plus bas
const centre = ({ W, vitrine }) => (vitrine ? (W > 1000 ? [0.49, 0.67] : [0.52, 0.47]) : W < 760 ? [0.63, 0.47] : [0.54, W > 1000 ? 0.56 : 0.5]);

let franceP;
const chargerFrance = () => (franceP ||= fetch('/data/france.json').then((r) => r.json()).then(lireFrance));

// Canvas de la carte. `depart` = { lat, lon, d } : vue à l'ouverture. `vers`, même forme : la caméra y vole quand il change.
// vitrine : carte décorative, sans interaction. Elle avance lentement grâce au CSS, sans rien redessiner.
export default function Carte({ points, depart, vers, ici, rayon, choisi, onChoisir, dep, vitrine = false, noms = true, label }) {
  const boite = useRef(null), toile = useRef(null), etat = useRef(null);
  const props = useRef({});
  const moi = ici && { ...ici, x: projeter(ici.lon, ici.lat)[0], y: projeter(ici.lon, ici.lat)[1] };
  // Les points sont rangés du centre vers les bords : c'est dans cet ordre qu'ils s'allument
  const tri = useMemo(() => {
    const loin = (p) => (p.x - VUE_FRANCE.x) ** 2 + (p.y - VUE_FRANCE.y) ** 2;
    return { calmes: (points || []).filter((p) => p.statut === 0).sort((u, v) => loin(u) - loin(v)), vivants: (points || []).filter((p) => p.statut > 0) };
  }, [points]);
  props.current = { ...tri, points, ici: moi, rayon: rayon || 30, choisi, onChoisir, dep, noms };

  useEffect(() => {
    const canvas = toile.current, ctx = canvas.getContext('2d'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fond = document.createElement('canvas'), fctx = fond.getContext('2d');
    const police = getComputedStyle(document.body).fontFamily;
    const debut = depart ? projeter(depart.lon, depart.lat) : null;
    const e = etat.current = { vue: debut ? { x: debut[0], y: debut[1], d: depart.d } : { ...VUE_FRANCE, ...(vitrine && { d: innerWidth > 1000 ? 1.55 : 1.76 }) }, vol: null, allumage: null, visible: false, france: null, W: 0, H: 0, dpr: 1, actifJusqua: 0, vitrine, fond: '', allumes: 0 };
    let raf = 0;

    const image = (now) => {
      raf = 0;
      if (!e.visible || !e.W) return;
      if (e.vol) { const v = e.vol(now); e.vue = { x: v.x, y: v.y, d: v.d }; if (v.fini) e.vol = null; }
      const lueur = e.allumage === null ? 0 : calme ? 1 : Math.min(1, (now - e.allumage) / 1900);
      const cam = camera(e.vue, e.W, e.H, ...centre(e));
      const { calmes, vivants, ici: la, rayon: r, choisi: sel, dep: d, noms: n } = props.current;
      const nb = lueur >= 1 ? calmes.length : Math.floor(calmes.length * lueur * lueur * (3 - 2 * lueur));

      const cle = [e.vue.x, e.vue.y, e.vue.d, e.W, e.H, e.dpr, !!e.france, d, la?.x, la?.y, r].join();
      const bouge = cle !== e.cle;
      e.cle = cle;
      if (bouge) {
        // En mouvement, tout change à chaque image : on peint directement à l'écran
        ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
        ctx.clearRect(0, 0, e.W, e.H);
        dessinerSol(ctx, { cam, france: e.france, dep: d, ici: la, rayon: r });
        dessinerLumieres(ctx, { cam, points: calmes, a: nb });
        e.fond = '';
      } else {
        // Caméra immobile : le sol et les points déjà allumés sont repris tels quels
        if (cle !== e.fond || e.calmes !== calmes || nb < e.allumes) {
          fctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
          fctx.clearRect(0, 0, e.W, e.H);
          dessinerSol(fctx, { cam, france: e.france, dep: d, ici: la, rayon: r });
          e.fond = cle; e.calmes = calmes; e.allumes = 0;
        }
        if (nb > e.allumes) { dessinerLumieres(fctx, { cam, points: calmes, de: e.allumes, a: nb }); e.allumes = nb; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(fond, 0, 0);
        ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
      }
      dessinerVivants(ctx, { cam, vivants, points: calmes, choisi: sel, ici: la, lueur, temps: calme || vitrine ? 0 : now, noms: n && !e.vol, police });
      // On ne redessine que s'il se passe quelque chose : la batterie des téléphones compte
      if (bouge || e.vol || (lueur > 0 && lueur < 1) || now < e.actifJusqua) demander();
    };
    const demander = () => { if (!raf) raf = requestAnimationFrame(image); };
    e.demander = (ms = 0) => { e.actifJusqua = Math.max(e.actifJusqua, performance.now() + (calme ? 0 : ms)); demander(); };
    e.voler = (cible, ms) => { if (calme) { e.vue = { ...cible }; } else e.vol = vol(e.vue, cible, ms); e.demander(3500); };

    const taille = new ResizeObserver(() => {
      const r = boite.current.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      e.W = r.width; e.H = r.height; e.dpr = dpr;
      canvas.width = fond.width = Math.round(r.width * dpr); canvas.height = fond.height = Math.round(r.height * dpr);
      e.fond = '';
      demander();
    });
    taille.observe(boite.current);

    const regard = new IntersectionObserver(([x]) => {
      e.visible = x.isIntersecting;
      if (!x.isIntersecting) return;
      chargerFrance().then((f) => { e.france = f; if (e.allumage === null && props.current.points?.length) e.allumage = performance.now(); e.demander(vitrine ? 0 : 4000); }).catch(() => {});
      demander();
    }, { rootMargin: '200px' });
    regard.observe(boite.current);

    return () => { cancelAnimationFrame(raf); taille.disconnect(); regard.disconnect(); };
  }, [vitrine]);

  // Nouvelles données : les clubs s'allument une fois arrivés
  useEffect(() => {
    const e = etat.current;
    if (points?.length && e.france && e.allumage === null) e.allumage = performance.now();
    e.demander(vitrine ? 0 : 2500);
  }, [points, ici, choisi, rayon, dep]);

  useEffect(() => {
    if (!vers) return;
    const [x, y] = projeter(vers.lon, vers.lat);
    etat.current.voler({ x, y, d: vers.d || 0.17 }, vers.ms);
  }, [vers]);

  // Gestes : glisser, pincer, Ctrl + molette, double appui, clavier. La molette seule fait défiler la page.
  useEffect(() => {
    if (vitrine) return undefined;
    const canvas = toile.current, doigts = new Map();
    let bouge = 0, ecart = 0, dernier = 0;
    const e = etat.current;
    const cam = () => camera(e.vue, e.W, e.H, ...centre(e));
    const borner = (v) => ({ x: Math.min(0.62, Math.max(-0.72, v.x)), y: Math.min(0.62, Math.max(-0.62, v.y)), d: Math.min(D_MAX, Math.max(D_MIN, v.d)) });
    const local = (ev) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const zoomer = (px, py, k) => {
      const avant = cam().sol(px, py);
      e.vol = null; e.vue = borner({ ...e.vue, d: e.vue.d * k });
      const apres = cam().sol(px, py);
      e.vue = borner({ ...e.vue, x: e.vue.x + avant[0] - apres[0], y: e.vue.y + avant[1] - apres[1] });
      e.demander(1500);
    };
    e.zoomer = (k) => e.voler(borner({ ...e.vue, d: e.vue.d * k }), 420);

    const bas = (ev) => { canvas.setPointerCapture?.(ev.pointerId); doigts.set(ev.pointerId, local(ev)); if (doigts.size === 1) bouge = 0; e.vol = null; };
    const mvt = (ev) => {
      const p = local(ev);
      if (!doigts.has(ev.pointerId)) { if (ev.pointerType === 'mouse') canvas.style.cursor = proche(p) ? 'pointer' : 'grab'; return; }
      const avant = doigts.get(ev.pointerId);
      if (doigts.size === 1) {
        bouge += Math.hypot(p[0] - avant[0], p[1] - avant[1]);
        const c = cam(), a = c.sol(...avant), b = c.sol(...p);
        e.vue = borner({ ...e.vue, x: e.vue.x + a[0] - b[0], y: e.vue.y + a[1] - b[1] });
        doigts.set(ev.pointerId, p); e.demander(1500);
      } else {
        doigts.set(ev.pointerId, p); bouge = 99;
        const [a, b] = [...doigts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (ecart) zoomer((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ecart / n);
        ecart = n;
      }
    };
    const haut = (ev) => {
      const p = local(ev); doigts.delete(ev.pointerId); if (doigts.size < 2) ecart = 0;
      if (ev.type !== 'pointerup' || bouge > 7) return;
      const now = performance.now();
      if (now - dernier < 320) { dernier = 0; e.zoomer(0.45); return; }
      dernier = now;
      props.current.onChoisir?.(proche(p, ev.pointerType === 'mouse' ? 18 : 28));
    };
    const proche = (p, max = 18) => {
      const c = cam(); let best = null, bd = max;
      (props.current.points || []).forEach((q) => { const s = c.voir(q.x, q.y); if (!s) return; const d = Math.hypot(s[0] - p[0], s[1] - p[1]) - q.statut * 3; if (d < bd) { bd = d; best = q; } });
      return best;
    };
    const molette = (ev) => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); zoomer(...local(ev), Math.exp(Math.max(-60, Math.min(60, ev.deltaY)) * 0.012)); };
    const clavier = (ev) => {
      const pas = e.vue.d * 0.16, m = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[ev.key];
      if (m) { ev.preventDefault(); e.voler(borner({ ...e.vue, x: e.vue.x + m[0], y: e.vue.y + m[1] }), 260); }
      if (ev.key === '+' || ev.key === '=') e.zoomer(0.6);
      if (ev.key === '-') e.zoomer(1.6);
    };
    const pts = { pointerdown: bas, pointermove: mvt, pointerup: haut, pointercancel: haut, keydown: clavier };
    Object.entries(pts).forEach(([t, f]) => canvas.addEventListener(t, f));
    canvas.addEventListener('wheel', molette, { passive: false });
    return () => { Object.entries(pts).forEach(([t, f]) => canvas.removeEventListener(t, f)); canvas.removeEventListener('wheel', molette); };
  }, [vitrine]);

  return (
    <div ref={boite} className={`tc-toile${vitrine ? ' tc-vitrine' : ''}`}>
      <canvas ref={toile} tabIndex={vitrine ? -1 : 0} role="img" aria-label={label || 'Carte des clubs de rugby en France'} />
      {!vitrine && (
        <div className="tc-zoom">
          <button type="button" aria-label="Zoomer" onClick={() => etat.current.zoomer(0.55)}>+</button>
          <button type="button" aria-label="Dézoomer" onClick={() => etat.current.zoomer(1.8)}>−</button>
          <button type="button" aria-label="Voir toute la France" onClick={() => etat.current.voler({ ...VUE_FRANCE })}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
