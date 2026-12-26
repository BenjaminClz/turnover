import './clubs.css';
import SiteHeader from '@/components/site/SiteHeader';
import Explorer from '@/components/carte/Explorer';
import { lireAnnuaire, clubsInscrits, DEPARTEMENTS } from '@/lib/annuaire';

export const revalidate = 600;

const TITLE = 'Carte des clubs de rugby de France | Turnover';
const DESCRIPTION = 'Tous les clubs de rugby autour de toi sur une carte. Vois qui recrute, entre dans le vestiaire, ou dis au club que tu veux y jouer.';
export const metadata = {
  title: TITLE, description: DESCRIPTION, alternates: { canonical: '/clubs' },
  openGraph: { type: 'website', url: '/clubs', title: TITLE, description: DESCRIPTION },
};

export default async function ClubsPage() {
  const [{ clubs, date }, { membres, interets }] = await Promise.all([lireAnnuaire(), clubsInscrits()]);
  const parDep = {};
  clubs.forEach((c) => { parDep[c[3]] = (parDep[c[3]] || 0) + 1; });
  const deps = DEPARTEMENTS.filter((d) => parDep[d.code]).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return (
    <>
      <SiteHeader />
      <main>
        <Explorer titre="Trouve ton club" membres={membres} interets={interets}>
          {deps.length > 0 && (
            <section className="ts-wrap tc-section">
              <h2 className="ts-h2">{clubs.length.toLocaleString('fr-FR')} clubs, par département</h2>
              <ul className="tc-deps">{deps.map((d) => <li key={d.code}><a href={`/clubs/${d.slug}`}>{d.nom}<span>{parDep[d.code]}</span></a></li>)}</ul>
              <Source date={date} />
            </section>
          )}
          <Diriges />
        </Explorer>
      </main>
    </>
  );
}

export function Source({ date }) {
  return (
    <p className="tc-source">
      Clubs et associations de rugby déclarés en France. Source{'\u00a0'}: Annuaire des entreprises (Insee), licence ouverte 2.0{date ? `, relevé du ${new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}. Un point est placé dans la commune du club, pas à l’adresse de son stade. Un club manque, ou ne devrait pas être là{'\u00a0'}? <a href="mailto:turn-over@outlook.fr">Écris-nous</a>.
    </p>
  );
}

export function Diriges() {
  return (
    <section className="ts-sec ts-sec-chalk">
      <div className="ts-wrap">
        <h2 className="ts-h2" style={{ maxWidth: '16ch' }}>Ton club est sur la carte. Allume-le.</h2>
        <p className="ts-lead" style={{ marginTop: 24, maxWidth: '50ch' }}>Inscris-le, choisis les couleurs du maillot, ouvre le vestiaire. Ceux qui veulent y jouer sont prévenus de ton arrivée.</p>
        <div className="ts-cta"><a href="/inscription?role=club" className="tv-b ts-b-ink ts-b-xl">Inscrire mon club</a></div>
      </div>
    </section>
  );
}
