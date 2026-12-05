jest.mock('web-push', () => ({
    generateVAPIDKeys: jest.fn(() => ({
        publicKey: 'BTestPublicKey',
        privateKey: 'TestPrivateKey'
    })),
    setVapidDetails: jest.fn(),
    sendNotification: jest.fn().mockResolvedValue({ statusCode: 201 })
}));

const request = require('supertest');
const webpush = require('web-push');
const {
    sequelize,
    User,
    Notification,
    PushSubscription
} = require('../models');
const { createTestApp, tokenFor } = require('./helpers/testApp');

const { app, io } = createTestApp();

const FCM_ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc123';

let ana;
let bogdan;

const auth = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

// Push-ul se trimite in fundal: asteptam sa se termine
const flush = () => new Promise((resolve) => setTimeout(resolve, 30));

function createRequest(user, body = { amount: 2500, reason: 'Pizza' }) {
    return request(app).post('/api/requests').set(auth(user)).send(body);
}

function respond(user, id, status) {
    return request(app)
        .post(`/api/requests/${id}/respond`)
        .set(auth(user))
        .send({ status });
}

function subscribe(user, endpoint = FCM_ENDPOINT) {
    return request(app)
        .post('/api/push/subscribe')
        .set(auth(user))
        .send({ subscription: { endpoint, keys: { p256dh: 'BKey', auth: 'AuthKey' } } });
}

function list(user, query = '') {
    return request(app).get(`/api/notifications${query}`).set(auth(user));
}

beforeEach(async () => {
    await sequelize.sync({ force: true });
    io.clear();
    webpush.sendNotification.mockReset();
    webpush.sendNotification.mockResolvedValue({ statusCode: 201 });

    ana = await User.create({ username: 'ana' });
    bogdan = await User.create({ username: 'bogdan' });
});

afterAll(async () => {
    await sequelize.close();
});

describe('Notificari salvate', () => {
    test('o cerere noua nu trimite notificari nimanui', async () => {
        await createRequest(ana);

        expect(await Notification.count()).toBe(0);
        expect((await list(bogdan)).body.notifications).toHaveLength(0);
    });

    test('acceptarea notifica creatorul, cu link catre detaliile cererii', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        await respond(bogdan, id, 'accepted');

        const res = await list(ana);

        expect(res.body.unreadCount).toBe(1);
        expect(res.body.notifications[0]).toMatchObject({
            type: 'payment_response',
            title: 'Payment request accepted',
            message: 'bogdan accepted your request: Pizza (25.00 RON)',
            url: `/requests/${id}`,
            requestId: id,
            readAt: null
        });

        expect((await list(bogdan)).body.notifications).toHaveLength(0);
    });

    test('refuzul are propriul titlu', async () => {
        const created = await createRequest(ana);
        await respond(bogdan, created.body.paymentRequest.id, 'declined');

        const [notification] = (await list(ana)).body.notifications;

        expect(notification.title).toBe('Payment request declined');
    });

    test('notificarea ajunge live prin Socket.IO (evenimentul notification)', async () => {
        const created = await createRequest(ana);
        io.clear();

        await respond(bogdan, created.body.paymentRequest.id, 'accepted');

        const event = io.emitted.find((e) => e.event === 'notification');

        expect(event.room).toBe(`user_${ana.id}`);
        expect(event.payload.title).toBe('Payment request accepted');
        expect(event.payload.id).toEqual(expect.any(Number));

        // Evenimentul vechi ramane, pentru paginile care il folosesc
        expect(io.emitted.some((e) => e.event === 'paymentResponse')).toBe(true);
    });

    test('marcare ca citita: una, apoi toate', async () => {
        for (const reason of ['A', 'B']) {
            const created = await createRequest(ana, { amount: 100, reason });
            await respond(bogdan, created.body.paymentRequest.id, 'accepted');
        }

        const { notifications } = (await list(ana)).body;

        const one = await request(app)
            .post(`/api/notifications/${notifications[0].id}/read`)
            .set(auth(ana));

        expect(one.status).toBe(200);
        expect(one.body.notification.readAt).not.toBeNull();
        expect((await list(ana)).body.unreadCount).toBe(1);

        const all = await request(app)
            .post('/api/notifications/read-all')
            .set(auth(ana));

        expect(all.body.updated).toBe(1);
        expect((await list(ana)).body.unreadCount).toBe(0);
    });

    test('nu poti marca notificarea altcuiva (404)', async () => {
        const created = await createRequest(ana);
        await respond(bogdan, created.body.paymentRequest.id, 'accepted');
        const [notification] = (await list(ana)).body.notifications;

        const res = await request(app)
            .post(`/api/notifications/${notification.id}/read`)
            .set(auth(bogdan));

        expect(res.status).toBe(404);
    });

    test('lista este ordonata de la cea mai noua si respecta limit', async () => {
        for (const reason of ['Unu', 'Doi', 'Trei']) {
            const created = await createRequest(ana, { amount: 100, reason });
            await respond(bogdan, created.body.paymentRequest.id, 'accepted');
        }

        const res = await list(ana, '?limit=2');

        expect(res.body.notifications.map((n) => n.message)).toEqual([
            'bogdan accepted your request: Trei (1.00 RON)',
            'bogdan accepted your request: Doi (1.00 RON)'
        ]);
        expect(res.body.unreadCount).toBe(3);
    });

    test('fara token: 401', async () => {
        expect((await request(app).get('/api/notifications')).status).toBe(401);
    });

    test('o eroare la notificari nu strica raspunsul la cerere', async () => {
        const error = jest.spyOn(console, 'error').mockImplementation(() => {});
        const created = await createRequest(ana);
        jest.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('db down'));

        const res = await respond(bogdan, created.body.paymentRequest.id, 'accepted');

        expect(res.status).toBe(201);

        error.mockRestore();
        Notification.create.mockRestore();
    });
});

describe('Web Push', () => {
    test('cheia publica VAPID este disponibila', async () => {
        const res = await request(app).get('/api/push/public-key');

        expect(res.status).toBe(200);
        expect(res.body.publicKey).toBe('BTestPublicKey');
    });

    test('abonare: accepta serviciile de push ale browserelor', async () => {
        const urls = [
            FCM_ENDPOINT,
            'https://updates.push.services.mozilla.com/wpush/v2/abc',
            'https://wns2-par02p.notify.windows.com/w/?token=abc',
            'https://web.push.apple.com/abc'
        ];

        for (const url of urls) {
            expect((await subscribe(ana, url)).status).toBe(201);
        }

        expect(await PushSubscription.count()).toBe(4);
    });

    test.each([
        ['adresa interna', 'http://localhost:3000/api/requests'],
        ['site oarecare', 'https://evil.example.com/collect'],
        ['domeniu care doar seamana', 'https://fcm.googleapis.com.evil.com/x'],
        ['http necriptat', 'http://fcm.googleapis.com/fcm/send/abc'],
        ['text', 'nu-e-url']
    ])('abonare: respinge %s (400)', async (_label, endpoint) => {
        expect((await subscribe(ana, endpoint)).status).toBe(400);
    });

    test('acelasi browser, alt cont: abonamentul trece la noul cont', async () => {
        await subscribe(ana);
        const res = await subscribe(bogdan);

        expect(res.status).toBe(200);

        const all = await PushSubscription.findAll();
        expect(all).toHaveLength(1);
        expect(all[0].userId).toBe(bogdan.id);
    });

    test('raspunsul la o cerere trimite push creatorului', async () => {
        await subscribe(ana);
        const created = await createRequest(ana);

        await respond(bogdan, created.body.paymentRequest.id, 'accepted');
        await flush();

        expect(webpush.sendNotification).toHaveBeenCalledTimes(1);

        const [subscription, body] = webpush.sendNotification.mock.calls[0];
        const payload = JSON.parse(body);

        expect(subscription).toEqual({
            endpoint: FCM_ENDPOINT,
            keys: { p256dh: 'BKey', auth: 'AuthKey' }
        });
        expect(payload).toMatchObject({
            title: 'Payment request accepted',
            body: 'bogdan accepted your request: Pizza (25.00 RON)',
            url: `/requests/${created.body.paymentRequest.id}`,
            tag: `payment_response-${created.body.paymentRequest.id}`
        });
    });

    test('abonamentele expirate (410) sunt sterse automat', async () => {
        await subscribe(ana);
        webpush.sendNotification.mockRejectedValueOnce(
            Object.assign(new Error('Gone'), { statusCode: 410 })
        );

        await request(app).post('/api/push/test').set(auth(ana));
        await flush();

        expect(await PushSubscription.count()).toBe(0);
    });

    test('alte erori de push nu sterg abonamentul', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        await subscribe(ana);
        webpush.sendNotification.mockRejectedValueOnce(
            Object.assign(new Error('Server error'), { statusCode: 500 })
        );

        await request(app).post('/api/push/test').set(auth(ana));
        await flush();

        expect(await PushSubscription.count()).toBe(1);
        warn.mockRestore();
    });

    test('notificarea de test ajunge pe toate dispozitivele contului', async () => {
        await subscribe(ana, FCM_ENDPOINT);
        await subscribe(ana, 'https://web.push.apple.com/telefon');

        const res = await request(app).post('/api/push/test').set(auth(ana));
        await flush();

        expect(res.status).toBe(201);
        expect(res.body.devices).toBe(2);
        expect(webpush.sendNotification).toHaveBeenCalledTimes(2);
    });

    test('dezabonare: sterge doar abonamentul propriu', async () => {
        await subscribe(ana);

        const other = await request(app)
            .post('/api/push/unsubscribe')
            .set(auth(bogdan))
            .send({ endpoint: FCM_ENDPOINT });
        expect(other.body.removed).toBe(0);

        const own = await request(app)
            .post('/api/push/unsubscribe')
            .set(auth(ana))
            .send({ endpoint: FCM_ENDPOINT });
        expect(own.body.removed).toBe(1);
    });
});
