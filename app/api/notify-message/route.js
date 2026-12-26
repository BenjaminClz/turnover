import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendEmail, esc, SITE_URL } from '@/lib/email';
import { sendPush, firstTime, userFromRequest } from '@/lib/push';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// On laisse quelques secondes au destinataire : s'il est dans la conversation, le message est
// marqué comme lu aussitôt et on ne le dérange pas. L'e-mail attend plus longtemps.
const PUSH_DELAY = 5000;
const EMAIL_DELAY = 40000;
const DAY = 24 * 60 * 60 * 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const skip = (reason) => Response.json({ sent: false, reason });

// Appelée par l'expéditeur juste après l'envoi d'un message
export async function POST(request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return Response.json({ error: 'Session invalide.' }, { status: 401 });
    const senderId = user.id;

    const { messageId } = await request.json().catch(() => ({}));
    if (!messageId) return Response.json({ error: 'Message manquant.' }, { status: 400 });

    const { data: message } = await supabaseAdmin.from('messages')
      .select('id, conversation_id, sender_id, content, created_at').eq('id', messageId).maybeSingle();
    // Seul l'auteur d'un message récent peut prévenir son destinataire
    if (message?.sender_id !== senderId || Date.now() - new Date(message.created_at) > 5 * 60 * 1000) return skip('message non valable');

    const { data: conv } = await supabaseAdmin.from('conversations')
      .select('context, participant_1, participant_2, unlocked_by_club').eq('id', message.conversation_id).maybeSingle();
    if (!conv) return skip('conversation introuvable');
    const recipientId = conv.participant_1 === senderId ? conv.participant_2 : conv.participant_1;

    const [{ data: prefs }, { data: recipient }, { data: sender }, { data: sub }] = await Promise.all([
      supabaseAdmin.from('profils_prives').select('email_messages').eq('id', recipientId).maybeSingle(),
      supabaseAdmin.from('profiles').select('role, suspended').eq('id', recipientId).maybeSingle(),
      supabaseAdmin.from('profiles').select('nom').eq('id', senderId).maybeSingle(),
      supabaseAdmin.from('subscriptions').select('status').eq('owner_id', recipientId).maybeSingle(),
    ]);
    if (!recipient || recipient.suspended) return skip('compte indisponible');

    const nom = sender?.nom || 'Un membre';
    const sujet = conv.context ? `Au sujet de : ${conv.context}` : '';
    const href = `/app?tab=messages&conv=${message.conversation_id}`;

    // --- Notification sur ses appareils
    await wait(PUSH_DELAY);
    const { data: fresh } = await supabaseAdmin.from('messages').select('read_at').eq('id', message.id).maybeSingle();
    if (!fresh || fresh.read_at) return skip('déjà lu');
    let push = 0;
    if (await firstTime(`message/${message.id}`)) {
      // Un club gratuit ne voit pas le texte d'une candidature qu'il n'a pas débloquée
      const locked = recipient.role === 'club' && sub?.status !== 'active' && !conv.unlocked_by_club;
      const extrait = message.content.length > 140 ? `${message.content.slice(0, 140)}…` : message.content;
      push = await sendPush(recipientId, {
        title: nom, body: locked ? (sujet || 'Nouvelle candidature') : extrait, url: href, tag: `conv-${message.conversation_id}`,
      });
    }

    // --- E-mail, seulement s'ils sont activés sur le site et chez le destinataire
    if (!process.env.RESEND_API_KEY || prefs?.email_messages === false) return Response.json({ sent: push > 0, push });
    await wait(EMAIL_DELAY);

    // Déjà lu, ou un message plus ancien attend encore : l'e-mail est parti pour celui-là.
    // Un seul e-mail par jour et par conversation tant que rien n'est lu.
    const { data: unread } = await supabaseAdmin.from('messages').select('id')
      .eq('conversation_id', message.conversation_id).eq('sender_id', senderId).is('read_at', null)
      .gte('created_at', new Date(Date.now() - DAY).toISOString())
      .order('created_at', { ascending: true }).limit(1);
    if (unread?.[0]?.id !== message.id) return Response.json({ sent: push > 0, push, reason: 'déjà lu ou déjà signalé' });

    const { data: account } = await supabaseAdmin.auth.admin.getUserById(recipientId);
    const to = account?.user?.email;
    if (!to) return skip('adresse introuvable');

    // Le contenu du message reste sur Turnover : ni le texte ni les coordonnées ne partent par e-mail
    const { ok } = await sendEmail({
      to, userId: recipientId, liste: 'messages', key: `message/${message.id}`,
      subject: `${nom} t'a écrit sur Turnover`,
      title: `${esc(nom)} t’a écrit`,
      body: sujet ? esc(sujet) : 'Un message t’attend dans ta messagerie.',
      text: `${nom} t'a écrit sur Turnover.${sujet ? `\n${sujet}` : ''}`,
      button: 'Lire le message',
      href: `${SITE_URL}${href}`,
      raison: 'Tu reçois cet e-mail parce que tu as un compte sur Turnover.',
    });
    return Response.json({ sent: ok || push > 0, push, email: ok });
  } catch (err) {
    console.error('Erreur, message à signaler :', err);
    return Response.json({ error: 'Erreur interne.' }, { status: 500 });
  }
}
