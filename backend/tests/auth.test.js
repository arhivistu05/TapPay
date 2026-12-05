const request = require('supertest');
const { sequelize, User } = require('../models');
const { createTestApp } = require('./helpers/testApp');

const { app } = createTestApp();

beforeEach(async () => {
    await sequelize.sync({ force: true });
});

afterAll(async () => {
    await sequelize.close();
});

describe('POST /api/auth/login', () => {
    test('creeaza un utilizator nou si intoarce un token (201)', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'ana' });

        expect(res.status).toBe(201);
        expect(res.body.user.username).toBe('ana');
        expect(typeof res.body.token).toBe('string');
        expect(await User.count()).toBe(1);
    });

    test('autentifica un utilizator existent (200), fara duplicat', async () => {
        await request(app).post('/api/auth/login').send({ username: 'ana' });

        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'ana' });

        expect(res.status).toBe(200);
        expect(await User.count()).toBe(1);
    });

    test('elimina spatiile din jurul numelui', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: '  bogdan  ' });

        expect(res.body.user.username).toBe('bogdan');
    });

    test.each([
        ['lipsa', {}],
        ['gol', { username: '' }],
        ['doar spatii', { username: '   ' }],
        ['nu este text', { username: 123 }]
    ])('respinge numele %s (400)', async (_label, body) => {
        const res = await request(app)
            .post('/api/auth/login')
            .send(body);

        expect(res.status).toBe(400);
    });
});
