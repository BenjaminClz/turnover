import '../clubs.css';
import { notFound } from 'next/navigation';
import SiteHeader from '@/components/site/SiteHeader';
import Explorer from '@/components/carte/Explorer';
import VeuxJouer from '@/components/carte/VeuxJouer';
import { Source, Diriges } from '../page';
import { lireAnnuaire, clubsInscrits, DEPARTEMENTS, enDepartement } from '@/lib/annuaire';
import { reunir } from '@/lib/clubs';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;
export const dynamicParams = true;
export const generateStaticParams = () => [];

const trouver = (slug) => DEPARTEMENTS.find((d) => d.slug === slug);
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

async function lire(slug) {
  const dep = trouver(slug);
  if (!dep) return null;
  const [{ clubs, date }, { membres, interets }] = await Promise.all([lireAnnuaire(), clubsInscrits()]);
  const lignes = clubs.filter((c) => c[3] === dep.code);
  // Clubs inscrits de ce département, sans ceux d'à côté qui n'ont pas de fiche
  const sirens = new Set(lignes.map((c) => c[0]));
  const liste = reunir(lignes, membres, interets).filter((c) => (c.siren && sirens.has(c.siren)) || c.dep === dep.code)
    .sort((a, b) => b.statut - a.statut || a.nom.localeCompare(b.nom, 'fr'));
  return { dep, liste, date, membres, interets };
}

export async function generateMetadata({ params }) {
  const r = await lire(params.dep);
  if (!r) return { title: 'Département introuvable | Turnover', robots: { index: false } };
  const ou = enDepartement(r.dep);
  const title = `Clubs de rugby ${ou} (${r.dep.code}) : ${pluriel(r.liste.length, 'club', 'clubs')} | Turnover`;
  const recrutent = r.liste.filter((c) => c.statut === 2).length;
  const description = `Les clubs de rugby ${ou}, ville par ville${recrutent ? `, dont ${pluriel(recrutent, 'qui recrute', 'qui recrutent')}` : ''}. Trouve le tien et dis-lui que tu veux y jouer.`;
  return { title, description, alternates: { canonical: `/clubs/${r.dep.slug}` }, openGraph: { type: 'website', url: `/clubs/${r.dep.slug}`, title, description }, ...(r.liste.length === 0 && { robots: { index: false } }) };
}

export default async function DepartementPage({ params }) {
  const r = await lire(params.dep);
  if (!r) notFound();
  const { dep, liste, date, membres, interets } = r;
  const ou = enDepartement(dep);
  const lats = liste.map((c) => c.lat), lons = liste.map((c) => c.lon);
  const milieu = (t) => (Math.min(...t) + Math.max(...t)) / 2;
  const depart = liste.length ? { lat: milieu(lats), lon: milieu(lons), d: Math.min(0.5, Math.max(0.16, (Math.max(...lats) - Math.min(...lats)) * 0.2 + 0.1)) } : null;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: `Clubs de rugby ${ou}`, numberOfItems: liste.length,
    itemListElement: liste.slice(0, 100).map((c, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'SportsOrganization', name: c.nom, sport: 'Rugby', ...(c.page && { url: `${SITE_URL}${c.page}` }), address: { '@type': 'PostalAddress', addressLocality: c.ville, addressRegion: dep.nom, addressCountry: 'FR' } } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <SiteHeader />
      <main>
        <Explorer titre={`Le rugby ${ou}`} membres={membres} interets={interets} dep={dep.code} depart={depart}>
          <section className="ts-wrap tc-section">
            <a className="tc-fil" href="/clubs">Tous les départements</a>
            <h2 className="ts-h2">{liste.length ? `${pluriel(liste.length, 'club', 'clubs')} ${ou}` : `Aucun club déclaré ${ou}`}</h2>
            <ul className="tc-liste tc-liste-dep">
              {liste.map((c) => (
                <li key={c.siren || c.id}>
                  <div>
                    <h3>{c.nom}</h3>
                    <p>{c.ville}</p>
                    {c.statut === 2 && <p className="tc-cherche">Cherche {c.annonces.slice(0, 2).join(', ')}{c.annonces.length > 2 ? '…' : ''}</p>}
                    {c.attendu > 0 && <p>{pluriel(c.attendu, 'personne veut y jouer', 'personnes veulent y jouer')}</p>}
                  </div>
                  {c.page ? <a href={c.page} className={`tv-b ${c.statut === 2 ? 'tv-b-primary' : 'tv-b-secondary'}`}>Entrer au vestiaire</a> : <VeuxJouer club={{ siren: c.siren, nom: c.nom, ville: c.ville }} />}
                </li>
              ))}
            </ul>
            <Source date={date} />
          </section>
          <Diriges />
        </Explorer>
      </main>
    </>
  );
}
