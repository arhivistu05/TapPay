const express = require('express');
const request = require('supertest');
const { rateLimit, getClientIp } = require('../utils/rateLimit');

beforeAll(() => {
    process.env.RATE_LIMIT_DISABLED = 'false';
});

afterAll(() => {
    process.env.RATE_LIMIT_DISABLED = 'true';
});

function appWith(limiter, status = 200) {
    const app = express();
    app.post('/x', limiter, (req, res) => res.status(status).json({ ok: true }));
    return app;
}

test('blocheaza cererile peste limita cu 429 si Retry-After', async () => {
    const app = appWith(rateLimit({ windowMs: 60000, max: 3, message: 'Prea multe' }));

    for (let i = 0; i < 3; i++) {
        expect((await request(app).post('/x')).status).toBe(200);
    }

    const blocked = await request(app).post('/x');

    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toBe('Prea multe');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
});

test('fiecare vizitator (IP Cloudflare) are limita lui', async () => {
    const app = appWith(rateLimit({ windowMs: 60000, max: 1 }));

    const ana = () => request(app).post('/x').set('CF-Connecting-IP', '203.0.113.1');
    const bogdan = () => request(app).post('/x').set('CF-Connecting-IP', '203.0.113.2');

    expect((await ana()).status).toBe(200);
    expect((await ana()).status).toBe(429);
    expect((await bogdan()).status).toBe(200);
});

test('cu onlyFailures, cererile reusite nu consuma din limita', async () => {
    const okApp = appWith(rateLimit({ windowMs: 60000, max: 2, onlyFailures: true }), 200);

    for (let i = 0; i < 5; i++) {
        expect((await request(okApp).post('/x')).status).toBe(200);
    }

    const failApp = appWith(rateLimit({ windowMs: 60000, max: 2, onlyFailures: true }), 401);

    expect((await request(failApp).post('/x')).status).toBe(401);
    expect((await request(failApp).post('/x')).status).toBe(401);
    expect((await request(failApp).post('/x')).status).toBe(429);
});

test('limita se reseteaza dupa fereastra de timp', async () => {
    const app = appWith(rateLimit({ windowMs: 100, max: 1 }));

    expect((await request(app).post('/x')).status).toBe(200);
    expect((await request(app).post('/x')).status).toBe(429);

    await new Promise((resolve) => setTimeout(resolve, 150));

    expect((await request(app).post('/x')).status).toBe(200);
});

test('getClientIp foloseste antetul Cloudflare, altfel adresa conexiunii', () => {
    expect(getClientIp({ headers: { 'cf-connecting-ip': ' 198.51.100.7 ' } })).toBe('198.51.100.7');
    expect(getClientIp({ headers: {}, ip: '127.0.0.1' })).toBe('127.0.0.1');
});

describe('rutele de autentificare sunt limitate', () => {
    const { createTestApp } = require('./helpers/testApp');
    const { sequelize } = require('../models');

    beforeAll(async () => {
        await sequelize.sync({ force: true });
    });

    afterAll(async () => {
        await sequelize.close();
    });

    test('forgot-password: dupa 10 cereri de la acelasi IP raspunde 429', async () => {
        const { app } = createTestApp();
        const send = () => request(app)
            .post('/api/auth/forgot-password')
            .set('CF-Connecting-IP', '192.0.2.50')
            .send({ email: 'nimeni@example.com' });

        for (let i = 0; i < 10; i++) {
            expect((await send()).status).toBe(200);
        }

        expect((await send()).status).toBe(429);
    });

    test('login: 20 de parole gresite, apoi 429', async () => {
        const { app } = createTestApp();
        const attempt = () => request(app)
            .post('/api/auth/login')
            .set('CF-Connecting-IP', '192.0.2.60')
            .send({ email: 'nimeni@example.com', password: 'gresita123' });

        for (let i = 0; i < 20; i++) {
            expect((await attempt()).status).toBe(401);
        }

        expect((await attempt()).status).toBe(429);
    });
});
