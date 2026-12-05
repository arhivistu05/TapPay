import api from '../services/api';

// Notificarile de sistem (Web Push) cer HTTPS sau localhost, un service
// worker si suport in browser. Pe iPhone merg doar dupa ce aplicatia este
// adaugata pe ecranul principal (Share > Add to Home Screen).
export function isPushSupported() {
    return (
        typeof window !== 'undefined' &&
        window.isSecureContext &&
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window
    );
}

export function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isStandalone() {
    return (
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
    );
}

export function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) {
        return Promise.resolve(null);
    }

    return navigator.serviceWorker.register('/sw.js').catch(() => null);
}

function urlBase64ToUint8Array(base64) {
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = window.atob(normalized);

    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export async function getCurrentSubscription() {
    if (!isPushSupported()) {
        return null;
    }

    const registration = await navigator.serviceWorker.ready;
    return registration.pushManager.getSubscription();
}

// Aboneaza browserul curent si salveaza abonamentul pe server
// (pentru contul logat). Cere permisiunea daca nu a fost data.
export async function subscribeToPush() {
    if (!isPushSupported()) {
        return 'unsupported';
    }

    const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission !== 'granted') {
        return permission === 'denied' ? 'denied' : 'default';
    }

    await registerServiceWorker();
    const registration = await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
        const { data } = await api.get('/push/public-key');

        subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(data.publicKey)
        });
    }

    await api.post('/push/subscribe', { subscription: subscription.toJSON() });

    return 'enabled';
}

// Opreste notificarile pe acest dispozitiv (si la delogare, ca urmatorul
// cont logat in acelasi browser sa nu primeasca notificarile celui anterior)
export async function unsubscribeFromPush() {
    const subscription = await getCurrentSubscription();

    if (!subscription) {
        return;
    }

    try {
        await api.post('/push/unsubscribe', { endpoint: subscription.endpoint });
    } finally {
        await subscription.unsubscribe();
    }
}
