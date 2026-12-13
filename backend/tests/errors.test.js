const request = require('supertest');
const { sequelize, User } = require('../models');
const { createTestApp, tokenFor } = require('./helpers/testApp');

const { app } = createTestApp();

beforeAll(async () => {
    await sequelize.sync({ force: true });
});

afterAll(async () => {
    await sequelize.close();
});

describe('Raspunsuri de eroare fara detalii interne', () => {
    test('JSON invalid: 400 in format JSON, fara stack trace', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .set('Content-Type', 'application/json')
            .send('{"username":');

        expect(res.status).toBe(400);
        expect(res.type).toBe('application/json');
        expect(res.body).toEqual({ message: 'Invalid JSON body' });
        expect(res.text).not.toMatch(/SyntaxError|node_modules|at JSON\.parse/);
    });

    test('ruta API inexistenta: 404 in format JSON', async () => {
        const res = await request(app).get('/api/nu-exista');

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ message: 'API route not found' });
    });

    test('nu trimite antetul X-Powered-By', async () => {
        const res = await request(app).get('/api/nu-exista');
        expect(res.headers['x-powered-by']).toBeUndefined();
    });
});

describe('Limitele unei cereri de plata', () => {
    let token;

    beforeAll(async () => {
        const user = await User.create({ username: 'limite' });
        token = tokenFor(user);
    });

    const create = (body) => request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${token}`)
        .send(body);

    test('suma maxima (1.000.000,00 RON) este acceptata', async () => {
        expect((await create({ amount: 100000000, reason: 'Maxim' })).status).toBe(201);
    });

    test('peste suma maxima: 400', async () => {
        const res = await create({ amount: 100000001, reason: 'Prea mult' });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/at most 1,000,000\.00 RON/);
    });

    test('motiv de 200 de caractere: acceptat; de 201: 400', async () => {
        expect((await create({ amount: 100, reason: 'a'.repeat(200) })).status).toBe(201);

        const res = await create({ amount: 100, reason: 'a'.repeat(201) });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/at most 200 characters/);
    });

    test('cerere fara body: 400, nu 500', async () => {
        const res = await request(app)
            .post('/api/requests')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(400);
    });
});
