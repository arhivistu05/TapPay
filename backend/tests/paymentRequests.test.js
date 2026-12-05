const request = require('supertest');
const { sequelize, User, PaymentResponse } = require('../models');
const { createTestApp, tokenFor } = require('./helpers/testApp');

const { app, io } = createTestApp();

let ana;
let bogdan;
let cristi;

async function createRequest(user, body = { amount: 2500, reason: 'Cinema' }) {
    return request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${tokenFor(user)}`)
        .send(body);
}

async function respond(user, requestId, status) {
    return request(app)
        .post(`/api/requests/${requestId}/respond`)
        .set('Authorization', `Bearer ${tokenFor(user)}`)
        .send({ status });
}

async function join(user, requestId) {
    return request(app)
        .post(`/api/requests/${requestId}/join`)
        .set('Authorization', `Bearer ${tokenFor(user)}`);
}

async function getDetails(user, requestId) {
    return request(app)
        .get(`/api/requests/${requestId}`)
        .set('Authorization', `Bearer ${tokenFor(user)}`);
}

beforeEach(async () => {
    await sequelize.sync({ force: true });
    io.clear();

    ana = await User.create({ username: 'ana' });
    bogdan = await User.create({ username: 'bogdan' });
    cristi = await User.create({ username: 'cristi' });
});

afterAll(async () => {
    await sequelize.close();
});

describe('Autentificare pe rutele /api/requests', () => {
    test('fara token: 401', async () => {
        const res = await request(app).get('/api/requests/me');
        expect(res.status).toBe(401);
    });

    test('token invalid: 401', async () => {
        const res = await request(app)
            .get('/api/requests/me')
            .set('Authorization', 'Bearer token-gresit');

        expect(res.status).toBe(401);
    });
});

describe('POST /api/requests (creare cerere)', () => {
    test('creeaza cererea, linkul si codul QR', async () => {
        const res = await createRequest(ana);

        expect(res.status).toBe(201);

        const { paymentRequest, paymentUrl, qrCode } = res.body;

        expect(paymentRequest.id).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
        );
        expect(paymentRequest.amount).toBe(2500);
        expect(paymentRequest.reason).toBe('Cinema');
        expect(paymentRequest.requesterId).toBe(ana.id);
        expect(paymentRequest.createdAt).toBeDefined();

        expect(paymentUrl).toBe(
            `http://localhost:5173/pay/${paymentRequest.id}`
        );
        expect(qrCode).toMatch(/^data:image\/png;base64,/);
    });

    test('nu trimite cererea nimanui automat', async () => {
        const res = await createRequest(ana);

        expect(res.body.recipientsCount).toBeUndefined();
        expect(await PaymentResponse.count()).toBe(0);
        expect(io.emitted).toHaveLength(0);

        const incoming = await request(app)
            .get('/api/requests/incoming')
            .set('Authorization', `Bearer ${tokenFor(bogdan)}`);

        expect(incoming.body.totalIncoming).toBe(0);
    });

    test.each([
        ['suma zero', { amount: 0, reason: 'Cinema' }],
        ['suma negativa', { amount: -5, reason: 'Cinema' }],
        ['suma cu zecimale', { amount: 12.5, reason: 'Cinema' }],
        ['suma ca text', { amount: '2500', reason: 'Cinema' }],
        ['motiv gol', { amount: 2500, reason: '   ' }],
        ['motiv lipsa', { amount: 2500 }]
    ])('respinge datele invalide: %s (400)', async (_label, body) => {
        const res = await createRequest(ana, body);
        expect(res.status).toBe(400);
    });
});

describe('GET /api/requests/:id (detalii)', () => {
    test('creatorul vede raspunsurile, totalul si codul QR', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        await respond(bogdan, id, 'accepted');
        await respond(cristi, id, 'declined');

        const res = await getDetails(ana, id);

        expect(res.status).toBe(200);
        expect(res.body.amount).toBe(2500);
        expect(res.body.reason).toBe('Cinema');
        expect(res.body.acceptedCount).toBe(1);
        expect(res.body.declinedCount).toBe(1);
        expect(res.body.pendingCount).toBe(0);
        expect(res.body.total).toBe(2500);
        expect(res.body.qrCode).toMatch(/^data:image\/png;base64,/);

        const statuses = Object.fromEntries(
            res.body.responses.map(r => [r.requestee.username, r.status])
        );

        expect(statuses).toEqual({ bogdan: 'accepted', cristi: 'declined' });
    });

    test('totalul este suma inmultita cu numarul de acceptari', async () => {
        const created = await createRequest(ana, {
            amount: 1000,
            reason: 'Pizza'
        });
        const id = created.body.paymentRequest.id;

        await respond(bogdan, id, 'accepted');
        await respond(cristi, id, 'accepted');

        const res = await getDetails(ana, id);

        expect(res.body.total).toBe(2000);
    });

    test('un destinatar vede doar detaliile si propriul raspuns', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        const before = await getDetails(bogdan, id);
        expect(before.body.myResponse).toBeNull();

        await join(bogdan, id);
        const res = await getDetails(bogdan, id);

        expect(res.status).toBe(200);
        expect(res.body.requester.username).toBe('ana');
        expect(res.body.myResponse).toBe('pending');
        expect(res.body.responses).toBeUndefined();
        expect(res.body.total).toBeUndefined();
    });

    test('cerere inexistenta: 404', async () => {
        const res = await getDetails(
            ana,
            '00000000-0000-4000-8000-000000000000'
        );

        expect(res.status).toBe(404);
    });
});

describe('POST /api/requests/:id/join (deschidere prin QR sau link)', () => {
    test('cine deschide cererea devine destinatar (pending)', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        const res = await join(bogdan, id);

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('pending');

        const incoming = await request(app)
            .get('/api/requests/incoming')
            .set('Authorization', `Bearer ${tokenFor(bogdan)}`);
        expect(incoming.body.incomingRequests.map(r => r.reason)).toEqual(['Cinema']);

        const details = await getDetails(ana, id);
        expect(details.body.pendingCount).toBe(1);
        expect(details.body.responses[0].requestee.username).toBe('bogdan');

        // cristi nu a deschis cererea: nu o vede
        const other = await request(app)
            .get('/api/requests/incoming')
            .set('Authorization', `Bearer ${tokenFor(cristi)}`);
        expect(other.body.totalIncoming).toBe(0);
    });

    test('creatorul afla live cine a deschis cererea (requestViewed)', async () => {
        const created = await createRequest(ana);
        io.clear();

        await join(bogdan, created.body.paymentRequest.id);

        expect(io.emitted).toEqual([{
            room: `user_${ana.id}`,
            event: 'requestViewed',
            payload: { requestId: created.body.paymentRequest.id, requestee: 'bogdan' }
        }]);
    });

    test('a doua deschidere nu schimba nimic (200) si pastreaza raspunsul', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        await join(bogdan, id);
        await respond(bogdan, id, 'accepted');
        io.clear();

        const again = await join(bogdan, id);

        expect(again.status).toBe(200);
        expect(again.body.status).toBe('accepted');
        expect(io.emitted).toHaveLength(0);
    });

    test('creatorul nu isi poate deschide propria cerere ca destinatar (400)', async () => {
        const created = await createRequest(ana);
        const res = await join(ana, created.body.paymentRequest.id);

        expect(res.status).toBe(400);
    });

    test('cerere inexistenta: 404', async () => {
        const res = await join(bogdan, '00000000-0000-4000-8000-000000000000');
        expect(res.status).toBe(404);
    });
});

describe('POST /api/requests/:id/respond (acceptare / refuz)', () => {
    test('acceptarea notifica creatorul (paymentResponse)', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;
        await join(bogdan, id);
        io.clear();

        const res = await respond(bogdan, id, 'accepted');

        expect(res.status).toBe(200);
        expect(res.body.response.status).toBe('accepted');

        const notification = io.emitted.find(
            e => e.event === 'paymentResponse'
        );

        expect(notification.room).toBe(`user_${ana.id}`);
        expect(notification.payload).toMatchObject({
            requestId: id,
            requestee: 'bogdan',
            status: 'accepted'
        });

        const selfUpdate = io.emitted.find(
            e => e.event === 'incomingRequestUpdated'
        );

        expect(selfUpdate.room).toBe(`user_${bogdan.id}`);
    });

    test('un utilizator nu poate raspunde de doua ori (409)', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        await respond(bogdan, id, 'accepted');
        const res = await respond(bogdan, id, 'declined');

        expect(res.status).toBe(409);

        const details = await getDetails(ana, id);
        expect(details.body.acceptedCount).toBe(1);
        expect(details.body.declinedCount).toBe(0);
    });

    test('creatorul nu poate raspunde la propria cerere (400)', async () => {
        const created = await createRequest(ana);
        const res = await respond(ana, created.body.paymentRequest.id, 'accepted');

        expect(res.status).toBe(400);
    });

    test('un utilizator nou poate raspunde scanand codul QR (201)', async () => {
        const created = await createRequest(ana);
        const id = created.body.paymentRequest.id;

        const dan = await User.create({ username: 'dan' });
        const res = await respond(dan, id, 'accepted');

        expect(res.status).toBe(201);

        const details = await getDetails(ana, id);
        expect(details.body.acceptedCount).toBe(1);
        expect(details.body.pendingCount).toBe(0);
    });

    test('status invalid: 400', async () => {
        const created = await createRequest(ana);
        const res = await respond(bogdan, created.body.paymentRequest.id, 'maybe');

        expect(res.status).toBe(400);
    });

    test('cerere inexistenta: 404', async () => {
        const res = await respond(
            bogdan,
            '00000000-0000-4000-8000-000000000000',
            'accepted'
        );

        expect(res.status).toBe(404);
    });
});

describe('Panou: GET /api/requests/me si /api/requests/incoming', () => {
    test('/me intoarce cererile mele si totalul acceptat', async () => {
        const first = await createRequest(ana, { amount: 1000, reason: 'Pizza' });
        await createRequest(ana, { amount: 500, reason: 'Cafea' });
        await createRequest(bogdan, { amount: 700, reason: 'Taxi' });

        await respond(bogdan, first.body.paymentRequest.id, 'accepted');
        await respond(cristi, first.body.paymentRequest.id, 'accepted');

        const res = await request(app)
            .get('/api/requests/me')
            .set('Authorization', `Bearer ${tokenFor(ana)}`);

        expect(res.status).toBe(200);
        expect(res.body.totalRequests).toBe(2);
        expect(res.body.totalAccepted).toBe(2000);
        expect(res.body.requests.map(r => r.reason).sort()).toEqual(
            ['Cafea', 'Pizza']
        );
    });

    test('/incoming intoarce cererile primite si statusul lor', async () => {
        const fromAna = await createRequest(ana, { amount: 1000, reason: 'Pizza' });
        const fromCristi = await createRequest(cristi, { amount: 300, reason: 'Apa' });
        await createRequest(cristi, { amount: 999, reason: 'Nedeschisa' });

        await respond(bogdan, fromAna.body.paymentRequest.id, 'declined');
        await join(bogdan, fromCristi.body.paymentRequest.id);

        const res = await request(app)
            .get('/api/requests/incoming')
            .set('Authorization', `Bearer ${tokenFor(bogdan)}`);

        expect(res.status).toBe(200);
        expect(res.body.totalIncoming).toBe(2);
        expect(res.body.pendingCount).toBe(1);
        expect(res.body.declinedCount).toBe(1);

        const pizza = res.body.incomingRequests.find(r => r.reason === 'Pizza');
        expect(pizza.requester.username).toBe('ana');
        expect(pizza.status).toBe('declined');
    });
});
