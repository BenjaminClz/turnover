import { Logo } from '@/components/site/SiteHeader';
import Photo from '@/components/Photo';

// cote : ce qui s'affiche à droite sur grand écran, une photo par défaut
export default function AuthShell({ children, cote }) {
  return (
    <div className="ts-auth">
      <main className="ts-auth-main">
        <Logo />
        <div className="ts-auth-form">{children}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 20px', fontSize: 13, color: 'var(--muted)' }}>
          <a href="/mentions-legales">Mentions légales</a>
          <a href="/cgu">CGU</a>
          <a href="/confidentialite">Confidentialité</a>
          {!cote && <a href="https://www.instagram.com/n.ebulaw/" target="_blank" rel="noopener noreferrer">Photo{'\u00a0'}: @n.ebulaw</a>}
        </div>
      </main>
      <div className="ts-auth-side">{cote || <Photo name="onze" sizes="55vw" position="50% 30%" priority />}</div>
    </div>
  );
}
