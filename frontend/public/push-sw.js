/* Push handlers appended to the generated Workbox service worker via importScripts. */

self.addEventListener('push', (event) => {
    if (!event.data) return;
    let payload = {};
    try {
        payload = event.data.json();
    } catch (error) {
        payload = { title: 'Lost & Found', body: event.data.text() };
    }
    const title = payload.title || 'Lost & Found';
    event.waitUntil(
        self.registration.showNotification(title, {
            body: payload.body || '',
            icon: '/icons/pwa-192.png',
            badge: '/icons/pwa-192.png',
            tag: payload.tag || 'lost-found',
            data: { url: payload.url || '/' },
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
            const existing = clients.find((client) => client.url.startsWith(self.location.origin));
            if (existing) {
                existing.navigate(target);
                return existing.focus();
            }
            return self.clients.openWindow(target);
        })
    );
});
