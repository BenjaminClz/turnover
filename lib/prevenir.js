'use client';

// Demande au serveur d'envoyer les notifications en attente. Sans attendre la réponse.
export async function prevenir(supabase) {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) fetch('/api/notifier', { method: 'POST', keepalive: true, headers: { Authorization: `Bearer ${session.access_token}` } }).catch(() => {});
}
