'use client';

import { useInstall } from '@/lib/appareil';

const GUIDES = {
  iphone: { nom: 'Sur iPhone et iPad', etapes: [
    <>Ouvre <b>turnover-sport.fr</b> dans <b>Safari</b>.</>,
    <>Touche <b>Partager</b>, le carré avec une flèche vers le haut. Sur certains iPhone, il est rangé sous <b>…</b></>,
    <>Fais défiler, puis touche <b>Sur l’écran d’accueil</b> et <b>Ajouter</b>.</>,
    <>Ouvre Turnover depuis ton écran d’accueil et active les notifications.</>,
  ] },
  android: { nom: 'Sur Android', etapes: [
    <>Ouvre <b>turnover-sport.fr</b> dans <b>Chrome</b>.</>,
    <>Touche <b>⋮</b> en haut à droite.</>,
    <>Touche <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.</>,
  ] },
  ordinateur: { nom: 'Sur ordinateur', etapes: [
    <>Ouvre <b>turnover-sport.fr</b> dans <b>Chrome</b> ou <b>Edge</b>.</>,
    <>Clique sur l’icône d’installation, à droite de la barre d’adresse.</>,
    <>Sur Mac avec <b>Safari</b> : menu <b>Fichier</b>, puis <b>Ajouter au Dock</b>.</>,
  ] },
};

// Les étapes de l'appareil utilisé passent en premier
export default function InstallGuide() {
  const { ready, installed, canPrompt, platform, install } = useInstall();
  const mine = platform === 'ipad' ? 'iphone' : platform;
  const order = Object.keys(GUIDES).sort((a, b) => (b === mine) - (a === mine));

  return (
    <div className="ts-install">
      {ready && installed && <p className="ts-install-now">Turnover est installé sur cet appareil. <a href="/app">Ouvrir mon espace</a></p>}
      {ready && !installed && canPrompt && (
        <div className="ts-install-now">
          <button type="button" className="tv-b tv-b-primary tv-b-lg" onClick={install}>Installer Turnover</button>
        </div>
      )}
      <div className="ts-install-guides">
        {order.map((k) => (
          <section key={k}>
            <h2>{GUIDES[k].nom}</h2>
            <ol>{GUIDES[k].etapes.map((e, i) => <li key={i}>{e}</li>)}</ol>
          </section>
        ))}
      </div>
    </div>
  );
}
