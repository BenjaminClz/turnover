// Notifications de Turnover, même quand le site est fermé. Rien n'est gardé en mémoire ici :
// les pages viennent toujours du serveur, donc toujours à jour.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch { /* contenu illisible : on affiche le message par défaut */ }
  event.waitUntil(self.registration.showNotification(data.title || 'Turnover', {
    body: data.body || 'Tu as du nouveau sur Turnover.',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: data.tag,
    renotify: Boolean(data.tag),
    data: { url: data.url || '/app' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/app', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find((w) => new URL(w.url).pathname === '/app');
    if (open) {
      try { await open.focus(); await open.navigate(url); return; } catch { /* fenêtre non pilotable : on en ouvre une */ }
    }
    await self.clients.openWindow(url);
  })());
});
