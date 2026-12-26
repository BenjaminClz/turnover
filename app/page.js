import SiteHeader from '@/components/site/SiteHeader';
import TeamSheet from '@/components/site/TeamSheet';
import { PitchGround } from '@/components/site/Pitch';
import Photo from '@/components/Photo';
import { ProfileExample, AdExample } from '@/components/site/Examples';
import { buildPitch } from '@/lib/pitch';
import { SITE_URL } from '@/lib/site';
import { supaGet } from '@/lib/lecture';
import { lireAnnuaire, clubsInscrits } from '@/lib/annuaire';
import { cheminClub } from '@/lib/club';
import Essayage from '@/components/site/Essayage';
import CarteAccueil from '@/components/site/CarteAccueil';
import Niche from '@/components/vestiaire/Niche';

export const revalidate = 600;

const TITLE = 'Turnover — Le marché des transferts du rugby amateur';
const DESCRIPTION = 'Les clubs de rugby amateur publient leurs postes à pourvoir, les joueurs et le staff montrent leur profil, et tout se règle par message. Gratuit pour les joueurs.';

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: 'Turnover', locale: 'fr_FR', url: '/', title: TITLE, description: DESCRIPTION },
};

// Deux cadrages du même terrain : paysage (ordinateur) et portrait (téléphone)
const WIDE = { ...buildPitch({ width: 1440, height: 860, eye: [14, -24, 25], target: [-8, 62, 0], focal: 1030, ox: 0.62, oy: 0.575 }), k: 3.9 };
const TALL = { ...buildPitch({ width: 390, height: 372, eye: [0, -20, 40], target: [0, 47, 0], focal: 424, ox: 0.5, oy: 0.55 }), k: 5 };
const onlyPlayers = ({ width, height, k, players }) => ({ width, height, k, players });

// On n'affiche les annonces en ligne que s'il y en a assez : une liste vide donnerait
// l'impression d'un site abandonné. La base ne renvoie que les annonces confirmées par leur club.
const MIN_LIVE = 4;

async function fetchLive() {
  const rows = await supaGet('public_club_needs?select=id,owner_id,club,besoin_type,poste,niveau,ville,specialite,type_mission,created_at&order=created_at.desc&limit=12');
  if (!rows || rows.length < MIN_LIVE) return [];
  const clubs = await supaGet(`public_club_profiles?id=in.(${[...new Set(rows.map((r) => r.owner_id))].join(',')})&select=*`);
  const parId = Object.fromEntries((clubs || []).map((c) => [c.id, c]));
  return rows.filter((r) => parId[r.owner_id]).map(({ owner_id, created_at, ...r }) => {
    const c = parId[owner_id];
    return { ...r, href: `${cheminClub(c)}?place=${r.id}`, club: { nom: c.nom, couleur1: c.couleur1, couleur2: c.couleur2, motif: c.motif } };
  });
}

const STAFF = [
  { role: 'sante', nom: 'Professionnel de santé', detail: 'Médecin du sport, kinésithérapeute, ostéopathe, préparateur mental, nutritionniste, infirmier' },
  { role: 'preparateur', nom: 'Préparateur physique', detail: 'Pour la présaison ou toute l’année' },
  { role: 'entraineur', nom: 'Entraîneur', detail: 'Général, avants, trois-quarts, défense, mêlée' },
  { role: 'arbitre', nom: 'Arbitre', detail: 'Départemental, régional, fédéral' },
  { role: 'benevole', nom: 'Bénévole', detail: 'Trésorerie, secrétariat, buvette, restauration, sécurité' },
];

const FAQ = [
  { q: 'Combien ça coûte ?', a: 'Rien pour les joueurs et le staff. Un club peut avoir une annonce active et ouvrir une candidature par annonce gratuitement. L’abonnement Turnover Pro lève ces limites.' },
  { q: 'Qui voit mon téléphone et mon e‑mail ?', a: 'Ils n’apparaissent pas sur ta page publique. Tu échanges par la messagerie de Turnover, et tu les donnes à qui tu veux, quand tu veux.' },
  { q: 'Quels niveaux sont concernés ?', a: 'De la Régionale 3 à la Fédérale 1.' },
  { q: 'Et les autres sports ?', a: 'Turnover est réservé au rugby pour le moment.' },
  { q: 'Je peux m’inscrire si je suis mineur ?', a: 'Non. Turnover est réservé aux personnes de 18 ans et plus.' },
  { q: 'Je peux supprimer mon compte ?', a: 'Oui, à tout moment depuis le menu de ton profil. Tu peux aussi y télécharger toutes tes données avant de partir.' },
];

export default async function HomePage() {
  const [live, { clubs }, { membres }] = await Promise.all([fetchLive(), lireAnnuaire(), clubsInscrits()]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'Turnover', url: SITE_URL, inLanguage: 'fr-FR', description: DESCRIPTION },
      { '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />
      <main>
        <TeamSheet
          wide={onlyPlayers(WIDE)} tall={onlyPlayers(TALL)}
          wideGround={<PitchGround id="pw" scene={WIDE} cx="64" cy="66" />}
          tallGround={<PitchGround id="pt" scene={TALL} cx="50" cy="60" />}
        >
          <h1 className="ts-h1">Le marché des transferts du rugby amateur</h1>
          <p className="ts-lead">Les clubs ouvrent leur vestiaire, les joueurs, le staff et les bénévoles y trouvent leur place. La suite se joue en direct, par message.</p>
          <div className="ts-cta">
            <a href="/inscription" className="tv-b tv-b-primary ts-b-xl">Créer un compte gratuit</a>
          </div>
        </TeamSheet>

        <Essayage annonces={live} />

        <section className="ts-sec" id="joueurs">
          <div className="ts-wrap ts-split">
            <div>
              <h2 className="ts-h2">Tout ce qu’un entraîneur veut savoir, sur une seule page</h2>
              <p className="ts-lead">Poste, niveau, gabarit, parcours, photos et vidéos. Tu envoies le lien au club qui t’intéresse, il a tout sous les yeux.</p>
              <ul className="ts-points">
                <li>Cherche un club de 10 à 100 km autour de chez toi, ou dans toute la France.</li>
                <li>Réponds à une annonce directement depuis la messagerie.</li>
                <li>Suis les clubs : leurs nouvelles annonces arrivent dans ton fil.</li>
              </ul>
              <div className="ts-cta"><a href="/inscription?role=joueur" className="tv-b tv-b-primary ts-b-xl">Créer mon profil</a></div>
            </div>
            <ProfileExample />
          </div>
        </section>

        {clubs.length > 100
          ? <CarteAccueil nombre={clubs.length} membres={membres.slice(0, 300)} />
          : <Photo name="fete" className="ts-band" position="50% 70%" />}

        <section className="ts-sec ts-sec-chalk" id="clubs">
          <div className="ts-wrap ts-split ts-split-rev">
            <div>
              <h2 className="ts-h2">Il te manque un pilier ? Publie le poste.</h2>
              <p className="ts-lead">Poste, niveau, ville, délai : l’annonce se remplit en une page. Elle apparaît dans la recherche, dans le fil d’actualité et sur la page publique du club.</p>
              <ul className="ts-points">
                <li>Les candidats t’écrivent dans la messagerie, profil à l’appui.</li>
                <li>Cherche toi-même les joueurs par niveau et par distance.</li>
                <li>Une annonce active et une candidature ouverte gratuitement. Au‑delà, il y a Turnover Pro.</li>
              </ul>
              <div className="ts-cta"><a href="/inscription?role=club" className="tv-b ts-b-ink ts-b-xl">Inscrire mon club</a></div>
            </div>
            <AdExample />
          </div>
        </section>

        <section className="ts-sec ts-sec-chalk" id="benevoles" style={{ paddingTop: 0 }}>
          <div className="ts-wrap ts-split">
            <div>
              <h2 className="ts-h2">Il manque deux personnes à la buvette{'\u00a0'}?</h2>
              <p className="ts-lead">Dis ce qu’il faut faire et combien vous devez être. Tu envoies un seul lien dans le groupe du club, chacun s’inscrit en dix secondes, sans créer de compte.</p>
              <ul className="ts-points">
                <li>Tu vois qui vient, avec son numéro pour l’appeler.</li>
                <li>La veille, une notification te dit s’il manque encore quelqu’un.</li>
                <li>Le match suivant, tu refais la même mission en un clic.</li>
              </ul>
              <div className="ts-cta"><a href="/inscription?role=club" className="tv-b ts-b-ink ts-b-xl">Créer une mission</a></div>
            </div>
            <Niche className="ts-niche" chasuble nom="Ton prénom" numero="BÉNÉVOLE" />
          </div>
        </section>

        <section className="ts-sec" id="staff">
          <div className="ts-wrap ts-staff">
            <Photo name="strap" className="ts-staff-photo" sizes="(max-width: 980px) 100vw, 40vw" position="46% 50%" />
            <div>
            <h2 className="ts-h2 ts-staff-head">Un club, c’est aussi le kiné, l’arbitre et la buvette</h2>
            <ul className="ts-roster">
              {STAFF.map((s) => (
                <li key={s.role}>
                  <a href={`/inscription?role=${s.role}`}><strong>{s.nom}</strong><span>{s.detail}</span></a>
                </li>
              ))}
            </ul>
            </div>
          </div>
        </section>

        <section className="ts-sec ts-sec-chalk" id="questions">
          <div className="ts-wrap ts-faq">
            <h2 className="ts-h2">Questions fréquentes</h2>
            <div>
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M10 3v14M3 10h14" /></svg></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="ts-final">
          <div className="ts-wrap">
            <h2 className="ts-h2">Quel numéro la saison prochaine ?</h2>
            <div className="ts-cta"><a href="/inscription" className="tv-b tv-b-primary ts-b-xl">Créer un compte gratuit</a></div>
          </div>
          <Photo name="numeros" className="ts-final-photo" position="50% 80%" />
        </section>
      </main>
    </>
  );
}
