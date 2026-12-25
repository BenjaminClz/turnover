'use client';

import { useState, useEffect } from 'react';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try { if (!localStorage.getItem('tv-cookie-consent')) setVisible(true); } catch { /* stockage indisponible */ }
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
