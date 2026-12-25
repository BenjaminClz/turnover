import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendEmail, esc, SITE_URL } from '@/lib/email';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Chaque lundi : les offres de la semaine, envoyées aux joueurs du même poste
export async function GET(request) {
  // Sécurité : seul un appel avec le bon secret (Vercel Cron) peut déclencher l'envoi.
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const now = new Date();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: needs } = await supabaseAdmin.from('club_needs')
    .select('owner_id, club, sport, poste, niveau, ville')
    .eq('besoin_type', 'joueur').gte('created_at', sevenDaysAgo).order('created_at', { ascending: false });
  if (!needs?.length) return Response.json({ sent: 0, reason: 'aucune offre cette semaine' });

  const [{ data: players }, { data: stops }, { data: suspended }] = await Promise.all([
    supabaseAdmin.from('player_listings').select('owner_id, sport, poste').eq('published', true),
    supabaseAdmin.from('profils_prives').select('id').eq('email_offres', false),
    supabaseAdmin.from('profiles').select('id').eq('suspended', true),
  ]);
  const excluded = new Set([...(stops || []), ...(suspended || [])].map((p) => p.id));

  let sent = 0;
  let failed = 0;
  for (const player of players || []) {
    if (excluded.has(player.owner_id)) continue;
    const matches = needs.filter((n) => n.sport === player.sport && n.poste === player.poste && n.owner_id !== player.owner_id);
    if (matches.length === 0) continue;

    const { data: account } = await supabaseAdmin.auth.admin.getUserById(player.owner_id);
    const to = account?.user?.email;
    if (!to) continue;

    const n = matches.length;
    const line = (m) => [m.club, m.niveau, m.ville].filter(Boolean).join(', ');
    const title = n > 1 ? `${n} clubs cherchent ton poste` : `${matches[0].club} cherche ton poste`;
    const intro = `${n > 1 ? 'Offres publiées' : 'Offre publiée'} cette semaine au poste de ${player.poste} :`;
    const { ok } = await sendEmail({
      to, userId: player.owner_id, liste: 'offres', key: `offres/${now.toISOString().slice(0, 10)}/${player.owner_id}`,
      subject: `${title} cette semaine`,
      title: esc(title),
      body: `${esc(intro)}<ul style="margin:12px 0 0;padding-left:20px">${matches.map((m) => `<li style="margin-bottom:6px">${esc(line(m))}</li>`).join('')}</ul>`,
      text: `${intro}\n${matches.map((m) => `- ${line(m)}`).join('\n')}`,
      button: n > 1 ? 'Voir les offres' : 'Voir l’offre',
      href: n > 1 ? `${SITE_URL}/app?tab=recherche` : `${SITE_URL}/app?tab=profil&uid=${matches[0].owner_id}`,
      raison: 'Tu reçois cet e-mail parce que ton profil joueur est publié sur Turnover.',
    });
    if (ok) sent += 1; else failed += 1;
  }

  return Response.json({ sent, failed });
}
