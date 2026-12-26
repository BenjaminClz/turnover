import { createECDH } from 'crypto';
import webpush from 'web-push';
import { supabaseAdmin } from '@/lib/supabase-admin';

// Notifications sur les appareils (téléphone, ordinateur). Côté serveur uniquement.
// La clé de signature est créée par la migration 19, dans une table que seul le serveur lit.
let keysPromise;
export function pushKeys() {
  keysPromise ||= (async () => {
    const { data } = await supabaseAdmin.from('cles_serveur').select('valeur').eq('nom', 'vapid').maybeSingle();
    if (!data?.valeur) return null;
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(Buffer.from(data.valeur, 'hex'));
    return { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: Buffer.from(data.valeur, 'hex').toString('base64url') };
  })().then((keys) => { if (!keys) keysPromise = null; return keys; }, () => { keysPromise = null; return null; });
  return keysPromise;
}

// Seuls les services de notification des navigateurs sont acceptés comme destination
const HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function validSubscription(sub) {
  try {
    const url = new URL(sub.endpoint);
    return url.protocol === 'https:' && sub.endpoint.length < 1000 && HOSTS.some((h) => h.test(url.hostname))
      && /^[\w-]{80,100}={0,2}$/.test(sub.keys.p256dh) && /^[\w-]{20,30}={0,2}$/.test(sub.keys.auth);
  } catch {
    return false;
  }
}

// Envoie à tous les appareils d'une personne. Un appareil qui n'existe plus est oublié.
export async function sendPush(userId, { title, body, url, tag }) {
  const keys = await pushKeys();
  if (!keys) return 0;
  const { data: devices } = await supabaseAdmin.from('appareils').select('endpoint, p256dh, auth').eq('user_id', userId);
  const results = await Promise.all((devices || []).map(async (d) => {
    try {
      await webpush.sendNotification(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        JSON.stringify({ title, body, url, tag }),
        { TTL: 3 * 24 * 3600, urgency: 'high', timeout: 10000, vapidDetails: { subject: 'mailto:turn-over@outlook.fr', ...keys } }
      );
      return 1;
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) await supabaseAdmin.from('appareils').delete().eq('endpoint', d.endpoint);
      else console.error('Notification non envoyée :', err?.statusCode || err?.message);
      return 0;
    }
  }));
  return results.reduce((a, b) => a + b, 0);
}

// Vrai la première fois seulement : évite de prévenir deux fois de la même chose
export async function firstTime(cle) {
  const { error } = await supabaseAdmin.from('envois').insert({ cle });
  return !error;
}

// Notifications écrites par la base (équipe, essais, bénévoles…) : on les envoie sur le téléphone, une seule fois
const SUR_LE_TELEPHONE = ['equipe_demande', 'equipe_arrivee', 'equipe_acceptee', 'essai_accepte', 'essai_refuse', 'essai_annule', 'mission_inscription', 'mission_desistement', 'club_arrive', 'club_a_verifier'];
export async function envoyerEnAttente() {
  const { data } = await supabaseAdmin.from('notifications').select('id, user_id, type, title, body, lien')
    .in('type', SUR_LE_TELEPHONE).is('read_at', null).gte('created_at', new Date(Date.now() - 5 * 60 * 1000).toISOString())
    .order('created_at', { ascending: false }).limit(50);
  const envois = await Promise.all((data || []).map(async (n) => ((await firstTime(`notif/${n.id}`))
    ? sendPush(n.user_id, { title: n.title, body: n.body, url: n.lien || '/app', tag: n.type }) : 0)));
  return envois.filter(Boolean).length;
}

// Comptes bloqués par cette personne, ou qui la bloquent
export async function blockedWith(userId) {
  const { data } = await supabaseAdmin.from('blocages').select('bloqueur, bloque').or(`bloqueur.eq.${userId},bloque.eq.${userId}`);
  return new Set((data || []).map((b) => (b.bloqueur === userId ? b.bloque : b.bloqueur)));
}

export async function userFromRequest(request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return null;
  const { data } = await supabaseAdmin.auth.getUser(token);
  return data?.user || null;
}
