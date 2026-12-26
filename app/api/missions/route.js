import { supabaseAdmin } from '@/lib/supabase-admin';
import { envoyerEnAttente, userFromRequest, firstTime } from '@/lib/push';
import { cleanId } from '@/lib/candidature';
import { normaliserTelephone } from '@/lib/telephone';

export const dynamic = 'force-dynamic';

const refuser = (error, status = 400) => Response.json({ error }, { status });

// Limite par adresse, pour qu'un robot ne remplisse pas les missions d'un club : 12 inscriptions par heure.
// L'adresse n'est pas gardée telle quelle, seulement une empreinte qui change chaque heure.
async function tropDeDemandes(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'inconnue';
  const heure = Math.floor(Date.now() / 36e5);
  const empreinte = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}/${heure}/${process.env.SUPABASE_SERVICE_ROLE_KEY}`))).toString('hex').slice(0, 20);
  for (let i = 0; i < 12; i += 1) if (await firstTime(`mission-ip/${empreinte}/${i}`)) return false;
  return true;
}

// Places encore libres, comptées après l'opération : la page affiche toujours le vrai nombre
async function placesLibres(mission) {
  const { data } = await supabaseAdmin.from('public_missions').select('places, inscrits').eq('id', mission).maybeSingle();
  return data ? Math.max(0, data.places - data.inscrits) : 0;
}

// « Je viens aider » : avec ou sans compte
export async function POST(request) {
  try {
    const { mission, prenom, telephone } = await request.json().catch(() => ({}));
    const id = cleanId(mission);
    const nom = String(prenom || '').replace(/[<>\n\r]/g, '').trim().slice(0, 40);
    if (!id) return refuser('Mission introuvable.', 404);
    const user = request.headers.get('authorization') ? await userFromRequest(request) : null;
    const tel = normaliserTelephone(telephone);
    if (!nom) return refuser('Écris ton prénom.');
    if (!user && !tel) return refuser('Ce numéro ne semble pas complet.');
    if (!user && await tropDeDemandes(request)) return refuser('Beaucoup d’inscriptions depuis ta connexion. Réessaie dans une heure.', 429);

    const { data, error } = await supabaseAdmin.rpc('inscrire_mission', { p_mission: id, p_membre: user?.id || null, p_prenom: nom, p_telephone: tel });
    if (error) throw error;
    const { resultat, inscription } = data?.[0] || {};
    if (resultat === 'ok') { await envoyerEnAttente().catch(() => {}); return Response.json({ inscription, reste: await placesLibres(id) }); }
    if (resultat === 'deja') return Response.json({ deja: true, reste: await placesLibres(id) });
    if (resultat === 'complet') return refuser('Quelqu’un vient de prendre la dernière place. Merci quand même\u00a0!', 409);
    if (resultat === 'passee') return refuser('Cette mission est terminée.', 410);
    return refuser('Mission introuvable.', 404);
  } catch (err) {
    console.error('Mission, inscription :', err);
    return refuser('L’inscription n’est pas passée. Réessaie dans un instant.', 500);
  }
}

// « Je ne peux plus venir » : l'identifiant de l'inscription n'est connu que de la personne inscrite
export async function DELETE(request) {
  const { inscription } = await request.json().catch(() => ({}));
  const id = cleanId(inscription);
  if (!id) return refuser('Inscription introuvable.', 404);
  const { data, error } = await supabaseAdmin.from('missions_inscrits').delete().eq('id', id).select('mission');
  if (error) return refuser('L’annulation n’est pas passée. Réessaie dans un instant.', 500);
  await envoyerEnAttente().catch(() => {});
  return Response.json({ ok: true, reste: data?.[0] ? await placesLibres(data[0].mission) : null });
}
