import SiteHeader from '@/components/site/SiteHeader';

export const metadata = { title: 'Politique de confidentialité — Turnover' };

const Section = ({ title, children }) => (
  <section>
    <h2>{title}</h2>
    <div>{children}</div>
  </section>
);

export default function Confidentialite() {
  return (
    <>
      <SiteHeader />
      <main className="ts-legal">
        <h1>Politique de confidentialité</h1>
        <p className="ts-legal-date">Dernière mise à jour : décembre 2026.</p>

        <Section title="1. Données collectées">
          <p>Selon votre profil, Turnover collecte :</p>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>Identité : nom, adresse email, numéro de téléphone. L'adresse email et le numéro ne sont jamais montrés aux autres utilisateurs</li>
            <li>Profil joueur : date de naissance, taille, poids, ville, nationalité, historique de clubs, statistiques sportives déclaratives</li>
            <li>Contenu publié : photos de profil, galerie, messages échangés avec d'autres utilisateurs</li>
            <li>Données de connexion : date de dernière activité</li>
            <li>Si vous activez les notifications : l'adresse technique de votre appareil, effacée quand vous les coupez ou vous déconnectez</li>
            <li>La liste des membres que vous avez bloqués, visible de vous seul</li>
            <li>Votre équipe : le club que vous avez rejoint, votre fonction et votre numéro de maillot</li>
            <li>Les clubs où vous dites vouloir jouer. Un club n'en voit que le nombre, et vos noms seulement une fois qu'il est inscrit et vérifié par Turnover</li>
            <li>Missions bénévoles : votre prénom et, sans compte, votre numéro de téléphone, que seul le club organisateur peut lire</li>
            <li>Les profils que vous consultez : un joueur ou un membre du staff voit quels clubs ont ouvert son profil, un club voit seulement un nombre de visites</li>
            <li>Essais proposés dans la messagerie : date, lieu et réponse</li>
            <li>Données de paiement (clubs abonnés) : traitées exclusivement par notre prestataire Stripe, jamais stockées sur nos serveurs</li>
          </ul>
        </Section>

        <Section title="2. Finalité du traitement">
          <p>Ces données sont utilisées pour :</p>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>Permettre la mise en relation entre joueurs et clubs</li>
            <li>Afficher les profils publics et faciliter la recherche</li>
            <li>Envoyer des notifications sur votre appareil ou par email (message reçu, offres correspondant à un profil), que vous pouvez désactiver à tout moment</li>
            <li>Présenter l'équipe d'un club sur sa page et organiser ses missions bénévoles</li>
            <li>Gérer les abonnements payants des clubs</li>
            <li>Assurer la modération et la sécurité de la plateforme</li>
          </ul>
        </Section>

        <Section title="3. Base légale">
          <p>
            Le traitement repose sur l'exécution du contrat (fourniture du service), le consentement (notifications,
            profil public) et l'intérêt légitime (sécurité, prévention de la fraude).
          </p>
        </Section>

        <Section title="4. Profils publics">
          <p>
            Un joueur peut choisir de rendre son profil accessible publiquement (sans connexion) à des fins de
            visibilité auprès des clubs, via un lien dédié qu'il peut activer ou partager. Seules des informations
            non sensibles sont visibles sur cette page publique (poste, niveau, ville, statistiques déclaratives).
            Aucune coordonnée de contact n'y est affichée.
          </p>
          <p style={{ marginTop: 12 }}>
            Si vous rejoignez l'équipe d'un club, votre prénom, votre fonction et votre numéro de maillot apparaissent
            sur la page publique du club. Vous pouvez les masquer ou quitter l'équipe à tout moment depuis votre profil.
            Le mode discret coupe votre page publique et cache votre annonce à votre club et à ses membres.
          </p>
        </Section>

        <Section title="5. Destinataires des données">
          <p>
            Les données sont hébergées par Supabase (base de données) et Vercel (hébergement du site), et traitées
            par Stripe pour les paiements et Resend pour l'envoi d'emails. Les notifications, si vous les activez, passent
            chiffrées par le service de votre navigateur (Google, Apple, Mozilla ou Microsoft). Aucune donnée n'est vendue à des tiers.
          </p>
          <p style={{ marginTop: 12 }}>
            Quand vous cherchez une ville ou saisissez une adresse, le texte est envoyé aux services publics de géolocalisation
            français (IGN) et suisse (swisstopo). La carte des résultats de recherche, dans l'espace connecté, vient de Google Maps.
            La carte des clubs est dessinée par Turnover, à partir des associations déclarées dans l'Annuaire des entreprises (Insee).
          </p>
        </Section>

        <Section title="6. Durée de conservation">
          <p>
            Les données sont conservées tant que le compte est actif. En cas de suppression de compte, les données
            sont effacées sous 30 jours, sous réserve des obligations légales de conservation (ex. facturation).
          </p>
          <p style={{ marginTop: 12 }}>
            Le numéro de téléphone laissé pour une mission bénévole est effacé 30 jours après la mission. L'historique
            des visites de profil est effacé au bout de 30 jours.
          </p>
        </Section>

        <Section title="7. Vos droits">
          <p>
            Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation et
            de portabilité de vos données. Vous pouvez exercer ces droits en écrivant à turn-over@outlook.fr, ou
            directement depuis votre espace personnel pour la suppression de compte.
          </p>
        </Section>

        <Section title="8. Cookies">
          <p>
            Le site utilise des cookies strictement nécessaires à son fonctionnement (connexion, préférences).
            Aucun cookie publicitaire ou de traçage tiers n'est utilisé à ce jour.
          </p>
        </Section>

        <Section title="9. Contact">
          <p>Pour toute question relative à vos données : turn-over@outlook.fr</p>
        </Section>
      </main>
    </>
  );
}
