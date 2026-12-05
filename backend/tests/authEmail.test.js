const request = require('supertest');
const jwt = require('jsonwebtoken');
const { sequelize, User } = require('../models');
const { createTestApp, tokenFor } = require('./helpers/testApp');

const { app } = createTestApp();

const ANA = {
    username: 'ana',
    email: 'ana@example.com',
    password: 'parola-sigura-123'
};

function register(body = ANA) {
    return request(app).post('/api/auth/register').send(body);
}

function loginEmail(email, password) {
    return request(app).post('/api/auth/login').send({ email, password });
}

beforeEach(async () => {
    await sequelize.sync({ force: true });
});

afterAll(async () => {
    await sequelize.close();
});

describe('POST /api/auth/register', () => {
    test('creeaza contul si intoarce un token valid (201)', async () => {
        const res = await register();

        expect(res.status).toBe(201);
        expect(res.body.user).toEqual({
            id: expect.any(Number),
            username: 'ana',
            email: 'ana@example.com'
        });

        const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
        expect(decoded.username).toBe('ana');
    });

    test('nu salveaza parola in clar si nu o trimite inapoi', async () => {
        const res = await register();

        expect(JSON.stringify(res.body)).not.toContain(ANA.password);
        expect(res.body.user.passwordHash).toBeUndefined();

        const stored = await User.scope('withPassword').findOne({
            where: { username: 'ana' }
        });

        expect(stored.passwordHash).toMatch(/^scrypt\$/);
        expect(stored.passwordHash).not.toContain(ANA.password);
    });

    test('hash-ul parolei nu apare in interogarile obisnuite', async () => {
        await register();

        const user = await User.findOne({ where: { username: 'ana' } });

        expect(user.toJSON().passwordHash).toBeUndefined();
    });

    test('normalizeaza emailul (spatii si majuscule)', async () => {
        const res = await register({
            ...ANA,
            email: '  Ana@Example.COM '
        });

        expect(res.body.user.email).toBe('ana@example.com');
    });

    test.each([
        ['email invalid', { ...ANA, email: 'nu-e-email' }],
        ['email lipsa', { username: 'ana', password: ANA.password }],
        ['parola prea scurta', { ...ANA, password: 'scurta' }],
        ['parola lipsa', { username: 'ana', email: ANA.email }],
        ['parola care nu e text', { ...ANA, password: 12345678 }],
        ['username lipsa', { email: ANA.email, password: ANA.password }],
        ['username prea lung', { ...ANA, username: 'a'.repeat(51) }]
    ])('respinge datele invalide: %s (400)', async (_label, body) => {
        const res = await register(body);
        expect(res.status).toBe(400);
    });

    test('username deja folosit (409)', async () => {
        await register();

        const res = await register({ ...ANA, email: 'alt@example.com' });

        expect(res.status).toBe(409);
    });

    test('email deja folosit, indiferent de majuscule (409)', async () => {
        await register();

        const res = await register({
            ...ANA,
            username: 'ana2',
            email: 'ANA@example.com'
        });

        expect(res.status).toBe(409);
    });

    test('username luat deja de un cont fara parola (409)', async () => {
        await request(app).post('/api/auth/login').send({ username: 'ana' });

        const res = await register();

        expect(res.status).toBe(409);
    });
});

describe('POST /api/auth/login cu email si parola', () => {
    beforeEach(async () => {
        await register();
    });

    test('date corecte: 200 si token', async () => {
        const res = await loginEmail(ANA.email, ANA.password);

        expect(res.status).toBe(200);
        expect(res.body.user.username).toBe('ana');
        expect(typeof res.body.token).toBe('string');
    });

    test('emailul nu depinde de majuscule', async () => {
        const res = await loginEmail('ANA@EXAMPLE.com', ANA.password);
        expect(res.status).toBe(200);
    });

    test('parola gresita: 401', async () => {
        const res = await loginEmail(ANA.email, 'parola-gresita');

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid email or password');
    });

    test('email inexistent: acelasi mesaj 401', async () => {
        const res = await loginEmail('nimeni@example.com', ANA.password);

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid email or password');
    });

    test.each([
        ['parola lipsa', { email: ANA.email }],
        ['parola goala', { email: ANA.email, password: '' }],
        ['email invalid', { email: 'x', password: ANA.password }]
    ])('date incomplete: %s (400)', async (_label, body) => {
        const res = await request(app).post('/api/auth/login').send(body);
        expect(res.status).toBe(400);
    });

    test('tokenul primit functioneaza pe rutele protejate', async () => {
        const login = await loginEmail(ANA.email, ANA.password);

        const res = await request(app)
            .get('/api/requests/me')
            .set('Authorization', `Bearer ${login.body.token}`);

        expect(res.status).toBe(200);
    });

    test('contul cu parola nu mai poate fi accesat doar cu username (401)', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'ana' });

        expect(res.status).toBe(401);
        expect(res.body.token).toBeUndefined();
    });
});

describe('Logarea veche doar cu username ramane functionala', () => {
    test('un cont nou fara parola se poate loga cu username', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'bogdan' });

        expect(res.status).toBe(201);
    });

    test('cerere fara body: 400, nu 500', async () => {
        const res = await request(app).post('/api/auth/login');
        expect(res.status).toBe(400);
    });
});

describe('POST /api/auth/credentials (cont vechi primeste email si parola)', () => {
    test('adauga email si parola, apoi logarea cu email functioneaza', async () => {
        const legacy = await User.create({ username: 'cristi' });

        const res = await request(app)
            .post('/api/auth/credentials')
            .set('Authorization', `Bearer ${tokenFor(legacy)}`)
            .send({ email: 'cristi@example.com', password: 'parola-cristi-1' });

        expect(res.status).toBe(200);
        expect(res.body.user.email).toBe('cristi@example.com');

        const login = await loginEmail('cristi@example.com', 'parola-cristi-1');
        expect(login.status).toBe(200);
        expect(login.body.user.id).toBe(legacy.id);

        const usernameOnly = await request(app)
            .post('/api/auth/login')
            .send({ username: 'cristi' });
        expect(usernameOnly.status).toBe(401);
    });

    test('fara token: 401', async () => {
        const res = await request(app)
            .post('/api/auth/credentials')
            .send({ email: 'x@example.com', password: 'parola-123456' });

        expect(res.status).toBe(401);
    });

    test('contul are deja parola: 409', async () => {
        const created = await register();

        const res = await request(app)
            .post('/api/auth/credentials')
            .set('Authorization', `Bearer ${created.body.token}`)
            .send({ email: 'nou@example.com', password: 'alta-parola-123' });

        expect(res.status).toBe(409);
    });

    test('email folosit de alt cont: 409', async () => {
        await register();
        const legacy = await User.create({ username: 'dan' });

        const res = await request(app)
            .post('/api/auth/credentials')
            .set('Authorization', `Bearer ${tokenFor(legacy)}`)
            .send({ email: ANA.email, password: 'parola-dan-123' });

        expect(res.status).toBe(409);
    });
});
