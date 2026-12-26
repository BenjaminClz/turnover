'use client';

import { useEffect } from 'react';

// Les maillots pendent à leur patère : ils se balancent quand la rangée défile, et la lumière
// glisse sur le tissu selon leur place à l'écran ou celle de la souris.
export function useBalancement(rangee) {
  useEffect(() => {
    const el = rangee.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const piste = el.firstElementChild;
    let raf = 0, visible = true, angle = 0, vitesse = 0, defile = 0, avant = el.scrollLeft, t = 0, survol = null;

    const eclairer = () => {
      const W = innerWidth;
      piste.querySelectorAll('.tm').forEach((m) => {
        if (m === survol?.m) return;
        const r = m.getBoundingClientRect();
        if (r.right < -80 || r.left > W + 80) return;
        m.style.setProperty('--jour', Math.min(1, Math.max(0, (r.left + r.width / 2) / W)).toFixed(3));
      });
    };
    const image = (now) => {
      raf = 0;
      const dt = Math.min(0.034, (now - (t || now - 16)) / 1000); t = now;
      const x = el.scrollLeft, v = (x - avant) / Math.max(dt, 0.008); avant = x;
      defile += (v - defile) * 0.3;
      // Ressort amorti : le maillot traîne derrière le mouvement, puis revient à la verticale
      const but = Math.max(-9, Math.min(9, defile * 0.006));
      vitesse += ((but - angle) * 95 - vitesse * 5.2) * dt;
      angle += vitesse * dt;
      piste.style.setProperty('--balance', `${angle.toFixed(3)}deg`);
      if (Math.abs(v) > 0.5) eclairer();
      if (visible && (Math.abs(angle) > 0.02 || Math.abs(vitesse) > 0.1 || Math.abs(v) > 0.5)) demander();
      else { t = 0; piste.style.setProperty('--balance', '0deg'); }
    };
    const demander = () => { if (!raf) raf = requestAnimationFrame(image); };

    const souris = (e) => {
      if (e.pointerType !== 'mouse') return;
      const m = e.target.closest('.tl-casier')?.querySelector('.tm');
      if (survol && survol.m !== m) lacher();
      if (!m) return;
      const r = m.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      survol = { m };
      m.style.setProperty('--jour', Math.min(1, Math.max(0, px + 0.5)).toFixed(3));
      m.style.setProperty('--ry', `${(px * 16).toFixed(2)}deg`);
      m.style.setProperty('--rx', `${(Math.max(-0.5, Math.min(0.5, py)) * -7).toFixed(2)}deg`);
    };
    const lacher = () => { survol?.m.style.removeProperty('--ry'); survol?.m.style.removeProperty('--rx'); survol = null; };

    const regard = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) eclairer(); });
    regard.observe(el);
    el.addEventListener('scroll', demander, { passive: true });
    el.addEventListener('pointermove', souris, { passive: true });
    el.addEventListener('pointerleave', lacher);
    return () => { cancelAnimationFrame(raf); regard.disconnect(); el.removeEventListener('scroll', demander); el.removeEventListener('pointermove', souris); el.removeEventListener('pointerleave', lacher); };
  }, [rangee]);
}
