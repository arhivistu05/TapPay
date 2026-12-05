// Service worker TapPay: afiseaza notificarile push primite de la server,
// chiar daca aplicatia nu este deschisa (telefon sau calculator).

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

function readPayload(event) {
    if (!event.data) {
        return {};
    }

    try {
        return event.data.json();
    } catch {
        return { body: event.data.text() };
    }
}

async function hasFocusedWindow() {
    const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
    });

    return windows.some(
        (client) => client.visibilityState === 'visible' && client.focused
    );
}

async function isApplePush() {
    const subscription = await self.registration.pushManager.getSubscription();
    return Boolean(subscription && subscription.endpoint.includes('push.apple.com'));
}

self.addEventListener('push', (event) => {
    const data = readPayload(event);

    event.waitUntil((async () => {
        // Cu aplicatia deschisa in fata, notificarea apare deja in pagina.
        // Safari cere insa afisarea fiecarui push, altfel retrage permisiunea.
        if (await hasFocusedWindow() && !(await isApplePush())) {
            return;
        }

        await self.registration.showNotification(data.title || 'TapPay', {
            body: data.body || '',
            tag: data.tag,
            renotify: Boolean(data.tag),
            icon: '/icon-192.png',
            badge: '/badge-96.png',
            data: { url: data.url || '/dashboard', id: data.id }
        });
    })());
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    const target = new URL(
        (event.notification.data && event.notification.data.url) || '/dashboard',
        self.location.origin
    ).href;

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        });

        for (const client of windows) {
            if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                await client.focus();

                if ('navigate' in client) {
                    await client.navigate(target);
                }

                return;
            }
        }

        await self.clients.openWindow(target);
    })());
});
