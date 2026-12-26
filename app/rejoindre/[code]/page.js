import SiteHeader from '@/components/site/SiteHeader';
import Rejoindre from '@/components/rejoindre/Rejoindre';
import { supaGet } from '@/lib/lecture';
import { cheminClub } from '@/lib/club';

const lireInvitation = async (code) => (/^[a-z0-9]{10}$/.test(code) ? (await supaGet(`rpc/voir_invitation?p_code=${code}`, 0))?.[0] || null : null);

export async function generateMetadata({ params }) {
  const c = await lireInvitation(params.code);
  const title = c ? `${c.nom} t’attend dans son vestiaire` : 'Invitation expirée | Turnover';
  const description = 'Prends ton maillot et rejoins l’équipe sur Turnover.';
  return { title, description, robots: { index: false }, openGraph: { title, description, type: 'website', url: `/rejoindre/${params.code}` }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function RejoindrePage({ params }) {
  const c = await lireInvitation(params.code);
  return (
    <>
      <SiteHeader />
      <main>
        {c ? <Rejoindre code={params.code} club={{ id: c.club, nom: c.nom, couleur1: c.couleur1, couleur2: c.couleur2, motif: c.motif, membres: c.membres, chemin: cheminClub({ id: c.club, adresse_page: c.adresse_page }) }} /> : (
          <div className="ts-wrap" style={{ paddingTop: '14vh', paddingBottom: '20vh' }}>
            <h1 className="ts-h1" style={{ maxWidth: '14ch' }}>Cette invitation ne marche plus</h1>
            <p className="ts-lead" style={{ marginTop: 24, maxWidth: '44ch' }}>Le club a changé son lien. Demande-lui le nouveau, ou retrouve son vestiaire sur la carte.</p>
            <a href="/clubs" className="tv-b tv-b-primary ts-b-xl" style={{ marginTop: 32 }}>Chercher le club</a>
          </div>
        )}
      </main>
    </>
  );
}
