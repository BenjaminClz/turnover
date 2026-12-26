import SiteHeader from '@/components/site/SiteHeader';
import Inscription from '@/components/missions/Inscription';
import { avatarPublic, initials } from '@/lib/publicPage';
import { supaGet } from '@/lib/lecture';
import { cleanId } from '@/lib/candidature';
import { cheminClub } from '@/lib/club';
import { creneau } from '@/lib/dates';
import { SITE_URL } from '@/lib/site';

const lireMission = async (id) => (cleanId(id) ? (await supaGet(`public_missions?id=eq.${id}&select=*`, 0))?.[0] || null : null);
const manque = (m) => { const n = m.places - m.inscrits; return n > 1 ? `il manque ${n} personnes` : n === 1 ? 'il manque 1 personne' : 'complet, merci'; };

export async function generateMetadata({ params }) {
  const m = await lireMission(params.id);
  if (!m) return { title: 'Mission terminée | Turnover', robots: { index: false } };
  const title = `${m.titre} : ${manque(m)}`;
  const description = `${m.club_nom}. ${creneau(m)}${m.lieu ? `, ${m.lieu}` : ''}. Inscris-toi en dix secondes, sans compte.`;
  return { title: `${title} | ${m.club_nom}`, description, robots: { index: false }, openGraph: { title, description, type: 'website', url: `/m/${m.id}` }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function MissionPage({ params }) {
  const m = await lireMission(params.id);
  if (!m) {
    return (
      <>
        <SiteHeader />
        <main className="ts-wrap" style={{ paddingTop: '14vh', paddingBottom: '20vh' }}>
          <h1 className="ts-h1" style={{ maxWidth: '14ch' }}>Cette mission est terminée</h1>
          <p className="ts-lead" style={{ marginTop: 24, maxWidth: '44ch' }}>Ou bien le club l’a retirée. D’autres clubs autour de toi cherchent sûrement un coup de main.</p>
          <a href="/clubs" className="tv-b tv-b-primary ts-b-xl" style={{ marginTop: 32 }}>Voir les clubs</a>
        </main>
      </>
    );
  }
  const club = { id: m.club, adresse_page: m.adresse_page, nom: m.club_nom, couleur1: m.couleur1, couleur2: m.couleur2, motif: m.motif };
  club.chemin = cheminClub(club);
  const lieu = m.lieu || m.club_adresse;
  const chemin = `/m/${m.id}`;
  return (
    <>
      <SiteHeader />
      <main>
        <Inscription club={club} mission={{ id: m.id, titre: m.titre, debut: m.debut, fin: m.fin, lieu, details: m.details, chemin, url: `${SITE_URL}${chemin}`, reste: Math.max(0, m.places - m.inscrits) }}>
          <a className="tb-club" href={club.chemin}>
            {m.avatar_path ? <img className="tl-ecusson" src={avatarPublic(m.avatar_path, 96)} alt="" width="34" height="34" /> : <span className="tl-ecusson tl-ecusson-vide" aria-hidden="true">{initials(club.nom)}</span>}
            {club.nom}
          </a>
          <h1 className="ts-h1">{m.titre}</h1>
          <p className="tb-quand">{creneau(m)}</p>
          {lieu && <p className="tb-lieu"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.lieu && m.club_adresse && !/\d{5}/.test(m.lieu) ? `${m.lieu}, ${m.club_adresse}` : lieu)}`} target="_blank" rel="noopener noreferrer">{lieu}</a></p>}
          {m.details && <p className="tb-details">{m.details}</p>}
        </Inscription>
      </main>
    </>
  );
}
