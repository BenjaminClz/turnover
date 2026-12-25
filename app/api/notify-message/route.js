import { supabaseAdmin } from '@/lib/supabase-admin';
import { sendEmail, esc, SITE_URL } from '@/lib/email';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// On laisse 45 s au destinataire pour lire le message : s'il est en train de discuter, pas d'e-mail
const DELAY = 45000;
const DAY = 24 * 60 * 60 * 1000;

const skip = (reason) => Response.json({ sent: false, reason });

// Appelée par l'expéditeur juste après l'envoi d'un message
export async function POST(request) {
  try {
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
    if (!token) return Response.json({ error: 'Non authentifié.' }, { status: 401 });
    const { data: auth } = await supabaseAdmin.auth.getUser(token);
    if (!auth?.user) return Response.json({ error: 'Session invalide.' }, { status: 401 });
    const senderId = auth.user.id;

    const { messageId } = await request.json().catch(() => ({}));
    if (!messageId) return Response.json({ error: 'Message manquant.' }, { status: 400 });

    const { data: message } = await supabaseAdmin.from('messages')
      .select('id, conversation_id, sender_id, created_at').eq('id', messageId).maybeSingle();
    // Seul l'auteur d'un message récent peut déclencher l'e-mail
    if (message?.sender_id !== senderId || Date.now() - new Date(message.created_at) > 5 * 60 * 1000) return skip('message non valable');

    const { data: conv } = await supabaseAdmin.from('conversations')
      .select('context, participant_1, participant_2').eq('id', message.conversation_id).maybeSingle();
    if (!conv) return skip('conversation introuvable');
    const recipientId = conv.participant_1 === senderId ? conv.participant_2 : conv.participant_1;

    const [{ data: prefs }, { data: recipient }] = await Promise.all([
      supabaseAdmin.from('profils_prives').select('email_messages').eq('id', recipientId).maybeSingle(),
      supabaseAdmin.from('profiles').select('suspended').eq('id', recipientId).maybeSingle(),
    ]);
    if (prefs?.email_messages === false) return skip('e-mails désactivés');
    if (!recipient || recipient.suspended) return skip('compte indisponible');

    await new Promise((resolve) => setTimeout(resolve, DELAY));

    // Déjà lu, ou un message plus ancien attend encore : l'e-mail est parti pour celui-là.
    // Un seul e-mail par jour et par conversation tant que rien n'est lu.
    const { data: unread } = await supabaseAdmin.from('messages').select('id')
      .eq('conversation_id', message.conversation_id).eq('sender_id', senderId).is('read_at', null)
      .gte('created_at', new Date(Date.now() - DAY).toISOString())
      .order('created_at', { ascending: true }).limit(1);
    if (unread?.[0]?.id !== message.id) return skip('déjà lu ou déjà signalé');

    const [{ data: sender }, { data: account }] = await Promise.all([
      supabaseAdmin.from('profiles').select('nom').eq('id', senderId).maybeSingle(),
      supabaseAdmin.auth.admin.getUserById(recipientId),
    ]);
    const to = account?.user?.email;
    if (!to) return skip('adresse introuvable');

    // Le contenu du message reste sur Turnover : ni le texte ni les coordonnées ne partent par e-mail
    const nom = sender?.nom || 'Un membre';
    const sujet = conv.context ? `Au sujet de : ${conv.context}` : '';
    const { ok } = await sendEmail({
      to, userId: recipientId, liste: 'messages', key: `message/${message.id}`,
      subject: `${nom} t'a écrit sur Turnover`,
      title: `${esc(nom)} t’a écrit`,
      body: sujet ? esc(sujet) : 'Un message t’attend dans ta messagerie.',
      text: `${nom} t'a écrit sur Turnover.${sujet ? `\n${sujet}` : ''}`,
      button: 'Lire le message',
      href: `${SITE_URL}/app?tab=messages&conv=${message.conversation_id}`,
      raison: 'Tu reçois cet e-mail parce que tu as un compte sur Turnover.',
    });
    return Response.json({ sent: ok });
  } catch (err) {
    console.error('Erreur e-mail de message :', err);
    return Response.json({ error: 'Erreur interne.' }, { status: 500 });
  }
}
