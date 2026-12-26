import { notFound } from 'next/navigation';
import { PUBLIC_CSS, Icon, PhotoGrid, CtaBar, publicUrl, avatarPublic, initials, fetchGallery } from '@/lib/publicPage';
import SiteHeader from '@/components/site/SiteHeader';
import Vestiaire from '@/components/vestiaire/Vestiaire';
import Partager from '@/components/vestiaire/Partager';
import { describeNeed, needTitle, needSub, needPhrase, HIDE_AFTER_DAYS } from '@/lib/needs';
import { ROLES } from '@/lib/constants';
import { contactQuery } from '@/lib/candidature';
import { fetchClub, fetchNeeds, fetchEquipe, fetchMissions, villeDuClub, cheminClub } from '@/lib/club';
import { creneau, jourCourt, heure } from '@/lib/dates';
import { SITE_URL } from '@/lib/site';

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

export async function generateMetadata({ params }) {
  const club = await fetchClub(params.id);
  if (!club) return { title: 'Club introuvable — Turnover', robots: { index: false } };
  const needs = await fetchNeeds(club.id);
  const ville = villeDuClub(club, needs);
  const title = needs.length
    ? `${club.nom} recrute : ${needs.slice(0, 3).map(needTitle).join(', ')}${needs.length > 3 ? '…' : ''} | Turnover`
    : `${club.nom}${ville ? ` — ${ville}` : ''} | Turnover`;
  const description = needs.length
    ? `Entre dans le vestiaire de ${club.nom}${ville ? `, à ${ville}` : ''} : ${pluriel(needs.length, 'place à prendre', 'places à prendre')}. Joueurs, staff et bénévoles, écrivez au club directement.`
    : `Entre dans le vestiaire de ${club.nom}${ville ? `, à ${ville}` : ''}, et écris au club directement.`;
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', url: cheminClub(club) },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: cheminClub(club) },
  };
}

// Inscription avec le bon type de compte ; l'annonce est gardée jusqu'à la conversation avec le club
const applyHref = (club, need) => `/inscription${contactQuery({
  role: ROLES.some((r) => r.value === need?.besoin_type) ? need.besoin_type : 'joueur',
  contact: club.id,
  annonce: need?.id,
})}`;

const JOUR_MS = 24 * 60 * 60 * 1000;
const enHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n+/g, '<br>');

// Données lues par Google : le club, et chaque annonce comme une offre
function donneesGoogle(club, needs, ville) {
  const url = `${SITE_URL}${cheminClub(club)}`;
  const pays = /(suisse|switzerland)\s*$/i.test(club.adresse || '') ? 'CH' : 'FR';
  const cp = (club.adresse || '').match(/\b\d{4,5}\b(?=\s+\D)/)?.[0];
  const adresse = { '@type': 'PostalAddress', addressLocality: ville || '', ...(cp && { postalCode: cp }), addressCountry: pays };
  const logo = publicUrl('avatars', club.avatar_path);
  const organisation = { '@type': 'SportsOrganization', name: club.nom, sport: 'Rugby', url, ...(logo && { logo }) };
  return [
    { '@context': 'https://schema.org', ...organisation, address: adresse },
    ...needs.map((n) => ({
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: needTitle(n),
      description: `<p>${enHtml(`${club.nom} cherche ${needPhrase(n)}${n.niveau ? ` en ${n.niveau}` : ''}${n.ville ? ` à ${n.ville}` : ''}.`)}</p>${n.details ? `<p>${enHtml(n.details)}</p>` : ''}`,
      identifier: { '@type': 'PropertyValue', name: club.nom, value: n.id },
      datePosted: n.created_at,
      validThrough: new Date(Math.max(Date.now() + 14 * JOUR_MS, new Date(n.created_at).getTime() + HIDE_AFTER_DAYS * JOUR_MS)).toISOString(),
      employmentType: n.remuneration ? 'PART_TIME' : 'VOLUNTEER',
      directApply: true,
      hiringOrganization: organisation,
      jobLocation: { '@type': 'Place', address: { ...adresse, addressLocality: n.ville || ville || '' } },
    })),
  ];
}

export default async function PublicClubPage({ params, searchParams }) {
  const club = await fetchClub(params.id);
  if (!club) notFound();

  const [needs, gallery, equipe, missions] = await Promise.all([fetchNeeds(club.id), fetchGallery(club.id), fetchEquipe(club.id), fetchMissions(club.id)]);
  // Arrivée depuis un casier de l'accueil : la place choisie passe en premier
  if (searchParams?.place) needs.sort((a, b) => (b.id === searchParams.place) - (a.id === searchParams.place));
  const ville = villeDuClub(club, needs);
  const infra = Array.isArray(club.infrastructures) ? club.infrastructures : [];
  const mapsHref = club.adresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(club.adresse)}` : null;
  const ouvertes = missions.filter((m) => m.inscrits < m.places);
  const ecusson = club.avatar_path
    ? <img className="tl-ecusson" src={avatarPublic(club.avatar_path, 256)} alt="" width="104" height="104" />
    : <span className="tl-ecusson tl-ecusson-vide" aria-hidden="true">{initials(club.nom)}</span>;
  const sous = [
    ville,
    needs.length > 0 && pluriel(needs.length, 'place à prendre', 'places à prendre').replace(/ /g, '\u00a0'),
    equipe.length > 2 && `${equipe.length}\u00a0dans\u00a0l’équipe`,
  ].filter(Boolean).join(', ') || 'Club de rugby';

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PUBLIC_CSS }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donneesGoogle(club, needs, ville)).replace(/</g, '\\u003c') }} />
      <SiteHeader />

      <main>
        <Vestiaire
          club={{ id: club.id, nom: club.nom, couleur1: club.couleur1, couleur2: club.couleur2, motif: club.motif }}
          place={searchParams?.place} sous={sous} ecusson={ecusson} contact={applyHref(club)} equipe={equipe}
          annonces={needs.map((n) => ({ id: n.id, besoin_type: n.besoin_type, poste: n.poste, niveau: n.niveau, sport: n.sport, specialite: n.specialite, type_mission: n.type_mission, ville: n.ville, urgence: n.urgence, href: applyHref(club, n) }))}
          missions={ouvertes.map((m) => ({ id: m.id, titre: m.titre, quand: `${jourCourt(m.debut)}, ${heure(m.debut)}`, reste: m.places - m.inscrits, href: `/m/${m.id}` }))}
        />

        <div className="tl-suite">
          <div className="ts-wrap tl-corps">
            <div>
              {needs.length > 0 && (
                <section id="annonces">
                  <h2 className="ts-h2">{needs.length > 1 ? 'Les places à prendre' : 'La place à prendre'}</h2>
                  <ul className="tl-liste">
                    {needs.map((n) => (
                      <li key={n.id}>
                        <div>
                          <h3>{needTitle(n)}</h3>
                          <p className="tl-meta">{[needSub(n) || describeNeed(n), n.ville, n.urgence, n.remuneration].filter((x, i, t) => x && t.indexOf(x) === i).join(', ')}</p>
                          {n.details && <p className="tl-details">{n.details}</p>}
                        </div>
                        <a href={applyHref(club, n)} className="tv-b tv-b-secondary">Postuler</a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {missions.length > 0 && (
                <section id="benevoles">
                  <h2 className="ts-h2">Un coup de main&nbsp;?</h2>
                  <ul className="tl-liste">
                    {missions.map((m) => {
                      const reste = m.places - m.inscrits;
                      return (
                        <li key={m.id}>
                          <div>
                            <h3>{m.titre}</h3>
                            <p className="tl-meta">{creneau(m)}{m.lieu ? `, ${m.lieu}` : ''}</p>
                          </div>
                          {reste > 0 ? <a href={`/m/${m.id}`} className="tv-b tv-b-secondary">Il manque {pluriel(reste, 'personne', 'personnes')}</a> : <span className="tl-complet">Complet, merci</span>}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {needs.length === 0 && (
                <section>
                  <h2 className="ts-h2">Tu veux y jouer&nbsp;?</h2>
                  <p className="ts-lead" style={{ marginTop: 20, maxWidth: '46ch' }}>Pas d’annonce en ce moment. Présente-toi quand même&nbsp;: crée ton profil, puis écris au club directement.</p>
                  <a href={applyHref(club)} className="tv-b tv-b-primary ts-b-xl" style={{ marginTop: 28 }}>Écrire au club</a>
                </section>
              )}
              {gallery.length > 0 && (
                <section>
                  <h2 className="ts-h2">En images</h2>
                  <div style={{ marginTop: 28 }}><PhotoGrid items={gallery} /></div>
                </section>
              )}
            </div>
            <aside className="tl-infos">
              {club.adresse && <div><h2>Adresse</h2><p>{club.adresse}</p><a href={mapsHref} target="_blank" rel="noopener noreferrer"><Icon size={15} /> Itinéraire</a></div>}
              {infra.length > 0 && <div><h2>Installations</h2><p>{infra.join(', ')}</p></div>}
              <div><h2>Tu connais quelqu’un&nbsp;?</h2><p>Envoie-lui le vestiaire&nbsp;: son nom peut déjà être sur le maillot.</p><Partager path={cheminClub(club)} titre={`Le vestiaire de ${club.nom}`} /></div>
            </aside>
          </div>
          <div className="tl-barre">
            <CtaBar
              title={needs.length ? 'Une place t’intéresse ?' : `Envie de rejoindre ${club.nom} ?`}
              subtitle="Ton profil est gratuit, et tu écris au club directement."
              label={needs.length > 1 ? 'Voir les places' : needs.length ? 'Postuler' : 'Écrire au club'}
              href={needs.length > 1 ? '#annonces' : applyHref(club, needs[0])}
            />
          </div>
        </div>
      </main>
    </>
  );
}
