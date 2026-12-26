import { envoyerEnAttente, userFromRequest } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Appelée après une action (demande d'équipe, réponse à un essai…). Le navigateur ne choisit ni le
// destinataire ni le texte : la base les a déjà écrits, on ne fait que les envoyer.
export async function POST(request) {
  if (!(await userFromRequest(request))) return Response.json({ error: 'Session invalide.' }, { status: 401 });
  return Response.json({ sent: await envoyerEnAttente() });
}
