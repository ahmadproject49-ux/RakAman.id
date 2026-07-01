// ==========================================================================
// SERVICE WORKER - RAKAMAN.ID
// Menangani push notifikasi dan caching dasar
// ==========================================================================

const CACHE_NAME = 'rakaman-v1';

// Install: skip waiting agar SW langsung aktif
self.addEventListener('install', (e) => {
    self.skipWaiting();
});

// Activate: langsung claim semua client
self.addEventListener('activate', (e) => {
    e.waitUntil(clients.claim());
});

// Terima pesan dari halaman utama untuk menampilkan notifikasi
self.addEventListener('message', (e) => {
    if (!e.data) return;

    if (e.data.type === 'SHOW_NOTIFICATION') {
        const { title, body, tag, icon, badge } = e.data;
        e.waitUntil(
            self.registration.showNotification(title, {
                body: body,
                icon: icon || '/icon-192.png',
                badge: badge || '/icon-192.png',
                tag: tag || 'rakaman-notif',
                renotify: true,
                vibrate: [200, 100, 200],
                data: { url: self.location.origin + '/' }
            })
        );
    }
});

// Klik notifikasi: buka atau fokus ke tab aplikasi
self.addEventListener('notificationclick', (e) => {
    e.notification.close();

    const targetUrl = e.notification.data?.url || '/';

    e.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            // Jika sudah ada tab yang terbuka, fokus ke sana
            for (const client of clientList) {
                if (client.url === targetUrl && 'focus' in client) {
                    return client.focus();
                }
            }
            // Jika tidak ada, buka tab baru
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});
