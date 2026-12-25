import AuthShell from '@/components/auth/AuthShell';
import { checkUnsubscribe, LISTES } from '@/lib/email';

export const metadata = { title: 'E-mails — Turnover', robots: { index: false } };

export default function DesabonnementPage({ searchParams }) {
  const { u, l, k, ok, erreur } = searchParams || {};
  const liste = LISTES[l];
  const valid = !ok && !erreur && checkUnsubscribe(u, l, k);

  return (
    <AuthShell>
      {ok && liste ? (
        <div role="status">
          <h1>C’est fait</h1>
          <p className="ts-auth-sub">Tu ne recevras plus les {liste.nom}. Tu peux les réactiver depuis « Modifier mes informations ».</p>
          <a href="/app" className="ts-link">Ouvrir Turnover</a>
        </div>
      ) : valid ? (
        <form method="post" action={`/api/desabonnement?u=${u}&l=${l}&k=${k}`}>
          <h1>Ne plus recevoir ces e-mails ?</h1>
          <p className="ts-auth-sub">Tu ne recevras plus les {liste.nom}. Tes messages restent disponibles sur Turnover.</p>
          <button type="submit" className="tv-b tv-b-primary tv-b-lg">Ne plus les recevoir</button>
        </form>
      ) : (
        <div>
          <h1>{erreur ? 'Le réglage n’a pas été enregistré' : 'Ce lien n’est plus valable'}</h1>
          <p className="ts-auth-sub">Connecte-toi, puis ouvre « Modifier mes informations » dans le menu de ton compte pour choisir tes e-mails.</p>
          <a href="/connexion" className="ts-link">Se connecter</a>
        </div>
      )}
    </AuthShell>
  );
}
