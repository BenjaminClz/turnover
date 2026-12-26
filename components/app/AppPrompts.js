'use client';

import { useEffect, useState } from 'react';

const LATER = 30 * 24 * 60 * 60 * 1000; // « Plus tard » : on n'en reparle pas avant un mois
const asked = (kind) => { try { return Date.now() - Number(localStorage.getItem(`tv-plus-tard-${kind}`) || 0) < LATER; } catch { return false; } };

// Une seule invitation à la fois, sous la barre de navigation : d'abord les notifications,
// puis l'installation. Rien si la personne a déjà choisi.
export default function AppPrompts({ role, push, install, showToast }) {
  const [closed, setClosed] = useState(true);
  const [busy, setBusy] = useState(false);
  const kind = push.status === 'off' ? 'notifications'
    : push.status === 'install' ? 'iphone'
    : ['on', 'unavailable'].includes(push.status) && install.canPrompt && !install.installed ? 'installer'
    : null;
  useEffect(() => { setClosed(!kind || asked(kind)); }, [kind]);

  if (!kind || closed) return null;
  const qui = role === 'club' ? 'un joueur' : 'un club';
  const later = () => { try { localStorage.setItem(`tv-plus-tard-${kind}`, String(Date.now())); } catch { /* navigation privée */ } setClosed(true); };

  const activate = async () => {
    setBusy(true);
    try {
      if (await push.enable()) showToast('Notifications activées sur cet appareil.');
      else showToast('Notifications non activées. Tu peux changer d’avis dans « Modifier mes informations ».');
    } catch (err) {
      console.error(err);
      showToast('Les notifications n’ont pas pu être activées. Réessaie.');
    }
    setBusy(false);
  };

  return (
    <div className="ta-strip" role="region" aria-label="Notifications et installation">
      <div className="ts-wrap">
        <p>
          <strong>{kind === 'installer' ? 'Installe Turnover' : `Sois prévenu dès qu’${qui} t’écrit`}</strong>
          <span>
            {kind === 'notifications' && 'Une notification arrive sur cet appareil, même quand Turnover est fermé.'}
            {kind === 'iphone' && 'Sur iPhone et iPad, ajoute d’abord Turnover à ton écran d’accueil. Ça prend dix secondes.'}
            {kind === 'installer' && 'Ouvre-le comme une application, sans passer par ton navigateur.'}
          </span>
        </p>
        <div>
          {kind === 'notifications' && <button type="button" className="tv-b tv-b-primary" onClick={activate} disabled={busy}>Activer les notifications</button>}
          {kind === 'iphone' && <a href="/installer" className="tv-b tv-b-primary">Voir comment faire</a>}
          {kind === 'installer' && <button type="button" className="tv-b tv-b-primary" onClick={install.install}>Installer</button>}
          <button type="button" className="tv-b tv-b-secondary" onClick={later}>Plus tard</button>
        </div>
      </div>
    </div>
  );
}
