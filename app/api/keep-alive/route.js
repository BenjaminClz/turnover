import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendPush, firstTime } from '@/lib/push';
import { needPhrase, hideDate, CONFIRM_AFTER_DAYS, HIDE_AFTER_DAYS } from '@/lib/needs';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

// « Toujours d'actualité ? » : une fois par annonce restée 60 jours sans confirmation
async function rappelAnnonces() {
  const { data: needs, error } = await supabaseAdmin.from('club_needs').select('*')
    .lte('confirmee_le', daysAgo(CONFIRM_AFTER_DAYS)).gt('confirmee_le', daysAgo(HIDE_AFTER_DAYS));
  if (error) return 0;
  let n = 0;
  for (const need of needs || []) {
    if (!(await firstTime(`rappel/${need.id}/${String(need.confirmee_le).slice(0, 10)}`))) continue;
    const date = hideDate(need).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
    const title = 'Ton annonce est-elle toujours d’actualité ?';
    const body = `Tu cherches ${needPhrase(need)}. Sans réponse, l’annonce sera masquée le ${date}.`;
    await supabaseAdmin.from('notifications').insert({ user_id: need.owner_id, type: 'annonce_a_confirmer', title, body, link_tab: 'club' });
    await sendPush(need.owner_id, { title, body, url: '/app?tab=club', tag: `rappel-${need.id}` });
    n += 1;
  }
  return n;
}

// Chaque jour : une vraie lecture, pour que Supabase ne mette pas le projet en pause, puis les rappels
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { error } = await supabaseAdmin.from('profiles').select('id').limit(1);
  const rappels = error ? 0 : await rappelAnnonces();
  return Response.json({ ok: !error, rappels, error: error?.message ?? null }, { status: error ? 500 : 200 });
}
