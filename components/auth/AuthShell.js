import { Logo } from '@/components/site/SiteHeader';
import Photo from '@/components/Photo';

export default function AuthShell({ children }) {
  return (
    <div className="ts-auth">
      <div className="ts-auth-main">
        <Logo />
        <div className="ts-auth-form">{children}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 20px', fontSize: 13, color: 'var(--muted)' }}>
          <a href="/mentions-legales">Mentions légales</a>
          <a href="/cgu">CGU</a>
          <a href="/confidentialite">Confidentialité</a>
          <a href="https://www.instagram.com/n.ebulaw/" target="_blank" rel="noopener noreferrer">Photo{'\u00a0'}: @n.ebulaw</a>
        </div>
      </div>
      <div className="ts-auth-side"><Photo name="onze" sizes="55vw" position="50% 30%" priority /></div>
    </div>
  );
}
