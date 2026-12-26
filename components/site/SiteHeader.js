'use client';

import { useEffect, useState } from 'react';

export function Logo({ href = '/' }) {
  return (
    <a href={href} className="ts-logo" aria-label="Turnover, accueil">
      <img src="/logo.png" alt="" width="28" height="28" />
      <span>TURNOVER</span>
    </a>
  );
}

// Un visiteur déjà connecté voit « Ouvrir Turnover » au lieu de « Se connecter ».
// On lit seulement la présence du cookie de session : inutile de charger Supabase ici.
export default function SiteHeader() {
  const [connected, setConnected] = useState(false);
  useEffect(() => { setConnected(/(^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)); }, []);

  return (
    <header className="ts-header">
      <div className="ts-wrap ts-header-in">
        <Logo />
        <nav className="ts-nav" aria-label="Navigation principale">
          <a href="/#joueurs">Joueurs</a>
          <a href="/#clubs">Clubs</a>
          <a href="/#staff">Staff</a>
          <a href="/clubs">Carte des clubs</a>
          <a href="/#questions">Questions</a>
        </nav>
        <div className="ts-header-actions">
          {connected ? (
            <a href="/app" className="tv-b tv-b-primary">Ouvrir Turnover</a>
          ) : (
            <>
              <a href="/connexion" className="ts-login">Se connecter</a>
              <a href="/inscription" className="tv-b tv-b-primary">Créer un compte</a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
