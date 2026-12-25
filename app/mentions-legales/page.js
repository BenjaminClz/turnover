import SiteHeader from '@/components/site/SiteHeader';

export const metadata = { title: 'Mentions légales — Turnover' };

const Section = ({ title, children }) => (
  <section>
    <h2>{title}</h2>
    <div>{children}</div>
  </section>
);

export default function MentionsLegales() {
  return (
    <>
      <SiteHeader />
      <main className="ts-legal">
        <h1>Mentions légales</h1>
        <p className="ts-legal-date">Dernière mise à jour : juillet 2026.</p>

        <Section title="Éditeur du site">
          <p>
            Le site Turnover (accessible notamment à l'adresse turnover-sport.fr) est édité par :
          </p>
          <p style={{ marginTop: 8 }}>
            <strong>Benjamin Cluzel</strong><br />
            Éditeur individuel — activité non commerciale à ce jour (aucune structure juridique enregistrée,
            aucune facturation en cours)
          </p>
          <p style={{ marginTop: 8 }}>
            Conformément à l'article 6-III de la loi n°2004-575 du 21 juin 2004 pour la confiance dans
            l'économie numérique (LCEN).
          </p>
          <p style={{ marginTop: 8 }}>Contact : turn-over@outlook.fr</p>
        </Section>

        <Section title="Hébergement">
          <p>Le site est hébergé par :</p>
          <p style={{ marginTop: 4 }}>
            Vercel Inc.<br />
            340 S Lemon Ave #4133, Walnut, CA 91789, États-Unis<br />
            <a href="https://vercel.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--lime)' }}>vercel.com</a>
          </p>
        </Section>

        <Section title="Nom de domaine">
          <p>
            Le nom de domaine turnover-sport.fr est enregistré auprès d'OVH SAS, 2 rue Kellermann, 59100
            Roubaix, France.
          </p>
        </Section>

        <Section title="Propriété intellectuelle">
          <p>
            L'ensemble des contenus présents sur le site Turnover (textes, logo, structure, code) est protégé par le droit d'auteur.
            Toute reproduction, représentation ou exploitation, totale ou partielle, sans autorisation préalable, est interdite.
          </p>
        </Section>

        <Section title="Données personnelles">
          <p>
            Le traitement des données personnelles collectées sur le site est détaillé dans notre{' '}
            <a href="/confidentialite" style={{ color: 'var(--lime)' }}>politique de confidentialité</a>.
          </p>
        </Section>

        <Section title="Responsabilité">
          <p>
            Turnover met en relation des joueurs et des clubs amateurs mais n'intervient pas dans la relation contractuelle
            (recrutement, transfert, rémunération) qui peut en découler entre les utilisateurs. Turnover ne saurait être tenu
            responsable des informations publiées par les utilisateurs ni des échanges entre eux.
          </p>
        </Section>

        <Section title="Contact">
          <p>Pour toute question relative au site : turn-over@outlook.fr</p>
        </Section>
      </main>
    </>
  );
}
