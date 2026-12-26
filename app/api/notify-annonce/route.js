import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendPush, firstTime, blockedWith, userFromRequest } from '@/lib/push';
import { distanceKm } from '@/lib/geo';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_PLAYERS = 200;

// Appelée par un club juste après la publication d'une annonce : prévient les joueurs du même
// poste, dans leur rayon de recherche. La cloche du site est remplie à part, par le navigateur du club.
export async function POST(request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return Response.json({ error: 'Session invalide.' }, { status: 401 });
    const { needId } = await request.json().catch(() => ({}));
    if (!needId) return Response.json({ error: 'Annonce manquante.' }, { status: 400 });

    const { data: need } = await supabaseAdmin.from('club_needs').select('*').eq('id', needId).maybeSingle();
    if (need?.owner_id !== user.id || Date.now() - new Date(need.created_at) > 5 * 60 * 1000) return Response.json({ sent: 0, reason: 'annonce non valable' });
    if ((need.besoin_type || 'joueur') !== 'joueur' || !need.poste) return Response.json({ sent: 0 });
    if (!(await firstTime(`annonce/${need.id}`))) return Response.json({ sent: 0, reason: 'déjà signalée' });

    const [{ data: players }, hidden] = await Promise.all([
      supabaseAdmin.from('player_listings').select('owner_id, latitude, longitude, distance')
        .eq('published', true).eq('sport', need.sport).eq('poste', need.poste).neq('owner_id', user.id).limit(MAX_PLAYERS),
      blockedWith(user.id),
    ]);
    const near = (players || []).filter((p) => {
      if (hidden.has(p.owner_id)) return false;
      const rayon = Number(p.distance);
      const located = [p.latitude, p.longitude, need.latitude, need.longitude].every((v) => v != null);
      return !rayon || !located || distanceKm(p.latitude, p.longitude, need.latitude, need.longitude) <= rayon;
    });

    const sent = await Promise.all(near.map((p) => sendPush(p.owner_id, {
      title: `${need.club} cherche ton poste`,
      body: [need.poste, need.niveau, need.ville].filter(Boolean).join(', '),
      url: `/app?tab=profil&uid=${need.owner_id}`,
      tag: `annonce-${need.id}`,
    })));
    return Response.json({ sent: sent.filter(Boolean).length });
  } catch (err) {
    console.error('Erreur, annonce à signaler :', err);
    return Response.json({ error: 'Erreur interne.' }, { status: 500 });
  }
}
