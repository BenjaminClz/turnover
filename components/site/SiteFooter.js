'use client';

import { usePathname } from 'next/navigation';
import { Logo } from '@/components/site/SiteHeader';

const LEGAL = [
  { href: '/mentions-legales', label: 'Mentions légales' },
  { href: '/cgu', label: 'CGU' },
  { href: '/confidentialite', label: 'Confidentialité' },
];

// Le photographe demande à être crédité partout où ses photos sont utilisées
function PhotoCredit() {
  return <span>Photos{'\u00a0'}: Axel, <a href="https://www.instagram.com/n.ebulaw/" target="_blank" rel="noopener noreferrer">@n.ebulaw</a></span>;
}

// Pied de page complet sur le site public, réduit dans l'application et les pages de compte
const MINIMAL = ['/app', '/connexion', '/inscription', '/reset-password', '/desabonnement'];

export default function SiteFooter() {
  const path = usePathname() || '/';
  if (MINIMAL.some((p) => path.startsWith(p))) {
    if (path !== '/app') return null; // les pages de compte ont leurs propres liens
    return (
      <footer className="ts-footer-min">
        {LEGAL.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
        <PhotoCredit />
      </footer>
    );
  }

  return (
    <footer className="ts-footer">
      <div className="ts-wrap">
        <div className="ts-footer-top">
          <div>
            <Logo />
            <p>Le marché des transferts du rugby amateur, pour les joueurs, les clubs, le staff et les bénévoles.</p>
          </div>
          <div>
            <h2>Turnover</h2>
            <ul>
              <li><a href="/#joueurs">Joueurs</a></li>
              <li><a href="/#clubs">Clubs</a></li>
              <li><a href="/#staff">Staff</a></li>
              <li><a href="/clubs">Carte des clubs</a></li>
              <li><a href="/#questions">Questions fréquentes</a></li>
            </ul>
          </div>
          <div>
            <h2>Compte</h2>
            <ul>
              <li><a href="/inscription">Créer un compte</a></li>
              <li><a href="/connexion">Se connecter</a></li>
              <li><a href="/installer">Installer Turnover</a></li>
              <li><a href="mailto:turn-over@outlook.fr">Nous écrire</a></li>
            </ul>
          </div>
          <div>
            <h2>Informations légales</h2>
            <ul>{LEGAL.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
          </div>
        </div>
        <div className="ts-footer-end">
          <span>© {new Date().getFullYear()} Turnover</span>
          <PhotoCredit />
        </div>
      </div>
    </footer>
  );
}
