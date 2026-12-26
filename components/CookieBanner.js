'use client';

import { useState, useEffect } from 'react';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  // Une simple information, sans choix à faire : elle attend le premier geste pour ne pas masquer l'arrivée sur le site
  useEffect(() => {
    try { if (localStorage.getItem('tv-cookie-consent')) return undefined; } catch { return undefined; }
    const gestes = ['scroll', 'pointerdown', 'keydown'];
    const montrer = () => { gestes.forEach((g) => window.removeEventListener(g, montrer)); setVisible(true); };
    gestes.forEach((g) => window.addEventListener(g, montrer, { passive: true }));
    return () => gestes.forEach((g) => window.removeEventListener(g, montrer));
  }, []);

  const accept = () => {
    try { localStorage.setItem('tv-cookie-consent', 'accepted'); } catch { /* idem */ }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="ts-cookie" role="region" aria-label="Cookies">
      <p>
        Uniquement des cookies nécessaires au fonctionnement du site, aucune publicité.{' '}
        <a href="/confidentialite">En savoir plus</a>
      </p>
      <button className="tv-b tv-b-secondary tv-b-sm" onClick={accept}>J'ai compris</button>
    </div>
  );
}
