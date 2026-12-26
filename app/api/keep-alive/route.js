import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendPush, firstTime } from '@/lib/push';
import { Jour, heure, cleJour } from '@/lib/dates';
import { needPhrase, hideDate, CONFIRM_AFTER_DAYS, HIDE_AFTER_DAYS } from '@/lib/needs';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const HEURE = 60 * 60 * 1000;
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
    const title = 'Ton annonce est-elle toujours d’actualité\u00a0?';
    const body = `Tu cherches ${needPhrase(need)}. Sans réponse, l’annonce sera masquée le ${date}.`;
    await supabaseAdmin.from('notifications').insert({ user_id: need.owner_id, type: 'annonce_a_confirmer', title, body, link_tab: 'club' });
    await sendPush(need.owner_id, { title, body, url: '/app?tab=club', tag: `rappel-${need.id}` });
    n += 1;
  }
  return n;
}

// La veille : rappel au club et aux bénévoles inscrits avec un compte, puis pour les essais acceptés
async function rappelsDuLendemain() {
  const [debut, fin] = [new Date().toISOString(), new Date(Date.now() + 60 * HEURE).toISOString()];
  const demain = cleJour(Date.now() + 24 * HEURE);
  const [{ data: missions }, { data: essais }] = await Promise.all([
    supabaseAdmin.from('missions').select('id, club, titre, debut, lieu, places, missions_inscrits(membre)').gte('debut', debut).lt('debut', fin),
    supabaseAdmin.from('essais').select('id, quand, lieu, conversation_id, conversations(participant_1, participant_2)').eq('statut', 'accepte').gte('quand', debut).lt('quand', fin),
  ]);
  const envois = [];
  for (const m of (missions || []).filter((x) => cleJour(x.debut) === demain)) {
    const inscrits = m.missions_inscrits || [], reste = m.places - inscrits.length;
    const quand = `${Jour(m.debut)}, ${heure(m.debut)}`;
    envois.push([m.club, `mission/${m.id}`, { title: `Demain, ${m.titre} : ${reste > 0 ? `il manque ${reste} personne${reste > 1 ? 's' : ''}` : 'tout le monde est là'}`, body: quand, url: '/app?tab=club&vue=benevoles', tag: `mission-${m.id}` }]);
    inscrits.filter((i) => i.membre).forEach((i) => envois.push([i.membre, `mission/${m.id}`, { title: `Demain : ${m.titre}`, body: [quand, m.lieu].filter(Boolean).join(', '), url: `/m/${m.id}`, tag: `mission-${m.id}` }]));
  }
  for (const e of (essais || []).filter((x) => cleJour(x.quand) === demain)) {
    [e.conversations?.participant_1, e.conversations?.participant_2].filter(Boolean).forEach((id) => envois.push([id, `essai/${e.id}`, { title: 'Essai demain', body: `${Jour(e.quand)}, ${heure(e.quand)}, ${e.lieu}`, url: `/app?tab=messages&conv=${e.conversation_id}`, tag: `essai-${e.id}` }]));
  }
  let n = 0;
  for (const [id, cle, message] of envois) if (await firstTime(`veille/${cle}/${id}`)) n += (await sendPush(id, message)) > 0 ? 1 : 0;
  return n;
}

// Les numéros laissés par les bénévoles sont effacés 30 jours après la mission, les visites de profil au bout de 30 jours
async function effacerAnciennesDonnees() {
  const { data } = await supabaseAdmin.from('missions').select('id').lt('debut', daysAgo(30)).gt('debut', daysAgo(120));
  if (data?.length) await supabaseAdmin.from('missions_inscrits').update({ telephone: null }).in('mission', data.map((m) => m.id)).not('telephone', 'is', null);
  await supabaseAdmin.from('vues').delete().lt('jour', daysAgo(31).slice(0, 10));
  await supabaseAdmin.from('envois').delete().like('cle', 'mission-ip/%').lt('created_at', daysAgo(1));
}

// Chaque jour : une vraie lecture, pour que Supabase ne mette pas le projet en pause, puis les rappels
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { error } = await supabaseAdmin.from('profiles').select('id').limit(1);
  const rappels = error ? 0 : await rappelAnnonces();
  const veille = error ? 0 : await rappelsDuLendemain().catch(() => 0);
  if (!error) await effacerAnciennesDonnees().catch(() => {});
  return Response.json({ ok: !error, rappels, veille, error: error?.message ?? null }, { status: error ? 500 : 200 });
}
