import { createHmac, timingSafeEqual } from 'crypto';
import { SITE_URL } from '@/lib/site';

// Envoi des e-mails par Resend. Côté serveur uniquement.
export { SITE_URL };
const FROM = process.env.EMAIL_FROM || 'Turnover <notifications@turnover-sport.fr>';
const REPLY_TO = 'turn-over@outlook.fr';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Lien de désabonnement signé : il fonctionne sans être connecté, et ne vaut que pour ce compte
export const LISTES = {
  messages: { colonne: 'email_messages', nom: 'e-mails de nouveau message' },
  offres: { colonne: 'email_offres', nom: 'e-mails d’offres du lundi' },
};
const sign = (userId, liste) => createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(`desabonnement:${userId}:${liste}`).digest('hex').slice(0, 40);

export function checkUnsubscribe(userId, liste, cle) {
  if (!userId || !LISTES[liste] || typeof cle !== 'string') return false;
  const expected = Buffer.from(sign(userId, liste));
  const given = Buffer.from(cle);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const unsubscribeQuery = (userId, liste) => `u=${userId}&l=${liste}&k=${sign(userId, liste)}`;

// Mise en page commune : un titre, un contenu, un bouton
function layout({ title, body, button, href, footer }) {
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:0;background:#e9eeeb">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9eeeb"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;font-family:Inter,Arial,sans-serif;color:#0b1f1a">
<tr><td style="padding:28px 32px 0;font-weight:700;font-size:15px;letter-spacing:.02em">TURNOVER</td></tr>
<tr><td style="padding:20px 32px 0;font-size:22px;line-height:1.3;font-weight:700">${title}</td></tr>
<tr><td style="padding:12px 32px 0;font-size:16px;line-height:1.6">${body}</td></tr>
<tr><td style="padding:24px 32px 32px"><a href="${href}" style="display:inline-block;background:#d4ff3f;color:#0b1f1a;text-decoration:none;font-weight:700;font-size:16px;padding:14px 22px;border-radius:8px">${button}</a></td></tr>
</table>
<p style="max-width:520px;margin:20px auto 0;font-family:Inter,Arial,sans-serif;font-size:13px;line-height:1.6;color:#53645d">${footer}</p>
</td></tr></table></body></html>`;
}

// key : deux envois avec la même clé en 24 h ne donnent qu'un seul e-mail
export async function sendEmail({ to, userId, liste, subject, title, body, text, button, href, raison, key }) {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: 'RESEND_API_KEY manquante' };
  const query = unsubscribeQuery(userId, liste);
  const stop = `${SITE_URL}/desabonnement?${query}`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      reply_to: REPLY_TO,
      subject: subject.replace(/\s+/g, ' ').trim(),
      html: layout({ title, body, button, href, footer: `${raison} <a href="${esc(stop)}" style="color:#53645d">Ne plus les recevoir</a>.` }),
      text: `${text}\n\n${button} : ${href}\n\n${raison} Ne plus les recevoir : ${stop}`,
      headers: {
        'List-Unsubscribe': `<${SITE_URL}/api/desabonnement?${query}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }),
  });
  if (res.ok) return { ok: true };
  const error = `${res.status} ${(await res.text()).slice(0, 300)}`;
  console.error('E-mail non envoyé :', error);
  return { ok: false, error };
}
