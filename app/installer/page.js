import SiteHeader from '@/components/site/SiteHeader';
import InstallGuide from '@/components/InstallGuide';

export const metadata = {
  title: 'Installer Turnover sur ton téléphone | Turnover',
  description: 'Ajoute Turnover à ton écran d’accueil, sur iPhone, Android ou ordinateur, et reçois une notification à chaque message.',
  alternates: { canonical: '/installer' },
};

export default function InstallerPage() {
  return (
    <>
      <SiteHeader />
      <main className="ts-wrap ts-install-page">
        <h1>Installe Turnover sur ton téléphone</h1>
        <p>C’est gratuit et sans magasin d’applications. Tu l’ouvres depuis ton écran d’accueil, et une notification te prévient à chaque message.</p>
        <InstallGuide />
      </main>
    </>
  );
}
