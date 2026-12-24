/* Loaded into the service worker (vite.config.js → importScripts).
   Shows the notice saved by src/features/doctors/bookingAlerts.js when the server sends a ping. */
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const saved = await caches.match('/booking-notice', { cacheName: 'veda-alerts' }).catch(() => null);
    const { title, body, url } = saved ? await saved.json() : { title: 'Veda', body: 'Appointment update', url: '/appointments' };
    await self.registration.showNotification(title, { body, tag: 'booking', renotify: true, icon: '/pwa-192x192.png', data: { url } });
  })());
});

/* A tap opens the page the notice is about. Reminders name no page, so they just bring Veda up. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) { await self.clients.openWindow(url || '/'); return; }
    await open.focus();
    if (url) await open.navigate(url).catch(() => self.clients.openWindow(url));
  })());
});
