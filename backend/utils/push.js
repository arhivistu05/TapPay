// Notificari de sistem prin Web Push (biblioteca web-push).
// Ajung pe telefon sau calculator chiar daca aplicatia nu este deschisa.
//
// Cheile VAPID identifica serverul fata de serviciile de push ale
// browserelor. Se pot seta in .env (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
// altfel se genereaza o singura data si se pastreaza in backend/.vapid-keys.json
// (fisier care nu se urca in GitHub).

const fs = require('fs');
const path = require('path');
const webpush = require('web-push');

const KEYS_FILE = process.env.VAPID_KEYS_FILE ||
    path.join(__dirname, '..', '.vapid-keys.json');

// Serviciile de push ale browserelor. Serverul trimite cereri doar catre
// acestea, ca nimeni sa nu-l poata folosi pentru a apela alte adrese.
const DEFAULT_PUSH_HOSTS = [
    'fcm.googleapis.com',            // Chrome, Edge pe Android, Opera, Brave, Samsung
    'push.services.mozilla.com',     // Firefox
    'notify.windows.com',            // Edge pe Windows
    'push.apple.com'                 // Safari (macOS, iPhone)
];

let vapidKeys = null;

function loadVapidKeys() {
    if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
        return {
            publicKey: process.env.VAPID_PUBLIC_KEY,
            privateKey: process.env.VAPID_PRIVATE_KEY
        };
    }

    if (fs.existsSync(KEYS_FILE)) {
        return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
    }

    const keys = webpush.generateVAPIDKeys();
    fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2), { mode: 0o600 });
    console.log(`Web Push: generated VAPID keys in ${KEYS_FILE}`);

    return keys;
}

function ensureConfigured() {
    if (!vapidKeys) {
        vapidKeys = loadVapidKeys();

        const subject = process.env.VAPID_SUBJECT ||
            (process.env.SMTP_USER
                ? `mailto:${process.env.SMTP_USER}`
                : 'mailto:tappay@example.com');

        webpush.setVapidDetails(subject, vapidKeys.publicKey, vapidKeys.privateKey);
    }

    return vapidKeys;
}

function getPublicKey() {
    return ensureConfigured().publicKey;
}

function allowedPushHosts() {
    const extra = (process.env.PUSH_ALLOWED_HOSTS || '')
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean);

    return [...DEFAULT_PUSH_HOSTS, ...extra];
}

function isAllowedEndpoint(endpoint) {
    if (typeof endpoint !== 'string' || endpoint.length > 2048) {
        return false;
    }

    let url;

    try {
        url = new URL(endpoint);
    } catch {
        return false;
    }

    const host = url.hostname.toLowerCase();

    return url.protocol === 'https:' && allowedPushHosts().some(
        (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
}

// Trimite aceeasi notificare catre toate abonamentele unui utilizator.
// Intoarce abonamentele expirate (dezinstalate, permisiune retrasa),
// care trebuie sterse.
async function sendPush(subscriptions, payload) {
    ensureConfigured();

    const body = JSON.stringify(payload);
    const expired = [];
    let sent = 0;

    await Promise.all(subscriptions.map(async (subscription) => {
        try {
            await webpush.sendNotification(
                {
                    endpoint: subscription.endpoint,
                    keys: {
                        p256dh: subscription.p256dh,
                        auth: subscription.auth
                    }
                },
                body,
                { TTL: 60 * 60, urgency: 'high' }
            );
            sent += 1;
        } catch (error) {
            if (error.statusCode === 404 || error.statusCode === 410) {
                expired.push(subscription.id);
            } else {
                console.warn(
                    '[push] Could not send notification:',
                    error.statusCode || '',
                    error.body || error.message
                );
            }
        }
    }));

    return { sent, expired };
}

module.exports = {
    getPublicKey,
    isAllowedEndpoint,
    sendPush
};
