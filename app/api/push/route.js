import { supabaseAdmin } from '@/lib/supabase-admin';
import { pushKeys, validSubscription, userFromRequest } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Ce que le site sait envoyer : clé publique des notifications, et e-mails s'ils sont activés
export async function GET() {
  const keys = await pushKeys();
  return Response.json({ cle: keys?.publicKey || null, emails: Boolean(process.env.RESEND_API_KEY) });
}

// Associe cet appareil à la personne connectée
export async function POST(request) {
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: 'Session invalide.' }, { status: 401 });
  const { subscription } = await request.json().catch(() => ({}));
  if (!validSubscription(subscription)) return Response.json({ error: 'Appareil non reconnu.' }, { status: 400 });
  const { error } = await supabaseAdmin.from('appareils').upsert({
    endpoint: subscription.endpoint, user_id: user.id, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth,
  }, { onConflict: 'endpoint' });
  if (error) console.error('Enregistrement de l’appareil :', error);
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}

export async function DELETE(request) {
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: 'Session invalide.' }, { status: 401 });
  const { endpoint } = await request.json().catch(() => ({}));
  await supabaseAdmin.from('appareils').delete().eq('endpoint', String(endpoint || '')).eq('user_id', user.id);
  return Response.json({ ok: true });
}
