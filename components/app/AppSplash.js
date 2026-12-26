import { Logo } from '@/components/site/SiteHeader';

// Écran d'ouverture de l'application, et message si la connexion ne répond pas
export default function AppSplash({ failed = false, onRetry }) {
  return (
    <div className="ta-splash">
      <Logo />
      {failed ? (
        <div role="alert">
          <p><strong>Turnover ne répond pas</strong></p>
          <p>Vérifie ta connexion internet. La page réessaie toute seule.</p>
          <button type="button" className="tv-b tv-b-primary" onClick={onRetry}>Réessayer maintenant</button>
        </div>
      ) : (
        <span className="ta-splash-bar" role="status" aria-label="Chargement" />
      )}
    </div>
  );
}
