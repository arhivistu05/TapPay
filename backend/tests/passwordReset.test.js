jest.mock('../utils/mailer', () => ({
    sendPasswordResetEmail: jest.fn().mockResolvedValue({ delivered: true })
}));

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const { sequelize, PasswordResetToken } = require('../models');
const mailer = require('../utils/mailer');
const resetPasswordPage = require('../routes/resetPasswordPage');
const { createTestApp } = require('./helpers/testApp');

const { app, io } = createTestApp();

const ANA = {
    username: 'ana',
    email: 'ana@example.com',
    password: 'parola-veche-1'
};

function forgot(email) {
    return request(app).post('/api/auth/forgot-password').send({ email });
}

function reset(token, password) {
    return request(app)
        .post('/api/auth/reset-password')
        .send({ token, password });
}

function loginEmail(email, password) {
    return request(app).post('/api/auth/login').send({ email, password });
}

// Tokenul din linkul trimis in ultimul email
function lastEmailToken() {
    const calls = mailer.sendPasswordResetEmail.mock.calls;
    const { resetUrl } = calls[calls.length - 1][0];

    return new URL(resetUrl).searchParams.get('token');
}

async function makeTokensOld() {
    await sequelize.query(
        "UPDATE `PasswordResetTokens` SET `createdAt` = datetime('now', '-2 minutes')"
    );
}

beforeEach(async () => {
    await sequelize.sync({ force: true });
    mailer.sendPasswordResetEmail.mockClear();

    await request(app).post('/api/auth/register').send(ANA);
});

afterAll(async () => {
    await sequelize.close();
});

describe('POST /api/auth/forgot-password', () => {
    test('trimite emailul cu linkul de resetare', async () => {
        const res = await forgot(ANA.email);

        expect(res.status).toBe(200);
        expect(mailer.sendPasswordResetEmail).toHaveBeenCalledTimes(1);

        const mail = mailer.sendPasswordResetEmail.mock.calls[0][0];

        expect(mail.to).toBe('ana@example.com');
        expect(mail.username).toBe('ana');
        expect(mail.expiresInMinutes).toBe(60);
        expect(mail.resetUrl).toMatch(
            /^http:\/\/localhost:\d+\/reset-password\?token=[a-f0-9]{64}$/
        );
    });

    test('accepta emailul cu majuscule si spatii', async () => {
        await forgot('  ANA@Example.com ');
        expect(mailer.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    });

    test('in baza de date se salveaza doar hash-ul tokenului', async () => {
        await forgot(ANA.email);
        const token = lastEmailToken();

        const record = await PasswordResetToken.findOne();

        expect(record.tokenHash).not.toBe(token);
        expect(record.tokenHash).toBe(
            crypto.createHash('sha256').update(token).digest('hex')
        );
    });

    test('email inexistent: acelasi raspuns, fara email trimis', async () => {
        const existing = await forgot(ANA.email);
        const missing = await forgot('nimeni@example.com');

        expect(missing.status).toBe(200);
        expect(missing.body).toEqual(existing.body);
        expect(mailer.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    });

    test('email invalid: 400', async () => {
        const res = await forgot('nu-e-email');
        expect(res.status).toBe(400);
    });

    test('cerere fara body: 400', async () => {
        const res = await request(app).post('/api/auth/forgot-password');
        expect(res.status).toBe(400);
    });

    test('cel mult un email pe minut pentru acelasi cont', async () => {
        await forgot(ANA.email);
        const second = await forgot(ANA.email);

        expect(second.status).toBe(200);
        expect(mailer.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    });

    test('o cerere noua anuleaza linkul anterior', async () => {
        await forgot(ANA.email);
        const firstToken = lastEmailToken();

        await makeTokensOld();
        await forgot(ANA.email);
        const secondToken = lastEmailToken();

        expect(secondToken).not.toBe(firstToken);
        expect((await reset(firstToken, 'parola-noua-123')).status).toBe(400);
        expect((await reset(secondToken, 'parola-noua-123')).status).toBe(200);
    });

    test('foloseste RESET_PASSWORD_URL daca este setat', async () => {
        process.env.RESET_PASSWORD_URL = 'http://localhost:5173/reset-password';

        try {
            await forgot(ANA.email);
            const { resetUrl } = mailer.sendPasswordResetEmail.mock.calls[0][0];

            expect(resetUrl).toMatch(
                /^http:\/\/localhost:5173\/reset-password\?token=[a-f0-9]{64}$/
            );
        } finally {
            delete process.env.RESET_PASSWORD_URL;
        }
    });
});

describe('linkul de resetare cu tunel Cloudflare', () => {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');

    test('foloseste adresa publica actuala din PUBLIC_URL_FILE', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tappay-reset-'));
        const file = path.join(dir, 'tappay-url.txt');
        fs.writeFileSync(file, 'https://tunel-nou.trycloudflare.com\r\n');
        process.env.PUBLIC_URL_FILE = file;

        try {
            await forgot(ANA.email);
            const { resetUrl } = mailer.sendPasswordResetEmail.mock.calls[0][0];

            expect(resetUrl).toMatch(
                /^https:\/\/tunel-nou\.trycloudflare\.com\/reset-password\?token=[a-f0-9]{64}$/
            );
        } finally {
            delete process.env.PUBLIC_URL_FILE;
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });
});

describe('POST /api/auth/reset-password', () => {
    let token;

    beforeEach(async () => {
        await forgot(ANA.email);
        token = lastEmailToken();
    });

    test('schimba parola: cea noua merge, cea veche nu', async () => {
        const res = await reset(token, 'parola-noua-123');

        expect(res.status).toBe(200);
        expect((await loginEmail(ANA.email, 'parola-noua-123')).status).toBe(200);
        expect((await loginEmail(ANA.email, ANA.password)).status).toBe(401);
    });

    test('linkul se poate folosi o singura data', async () => {
        await reset(token, 'parola-noua-123');
        const again = await reset(token, 'alta-parola-456');

        expect(again.status).toBe(400);
        expect((await loginEmail(ANA.email, 'parola-noua-123')).status).toBe(200);
    });

    test('linkul expirat nu mai functioneaza', async () => {
        await PasswordResetToken.update(
            { expiresAt: new Date(Date.now() - 1000) },
            { where: {} }
        );

        const res = await reset(token, 'parola-noua-123');

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/invalid or has expired/);
        expect((await loginEmail(ANA.email, ANA.password)).status).toBe(200);
    });

    test.each([
        ['token inventat', 'a'.repeat(64)],
        ['format gresit', 'abc'],
        ['token lipsa', undefined]
    ])('token invalid: %s (400)', async (_label, badToken) => {
        const res = await reset(badToken, 'parola-noua-123');
        expect(res.status).toBe(400);
    });

    test('parola prea scurta: 400, iar linkul ramane valabil', async () => {
        const weak = await reset(token, 'scurta');
        expect(weak.status).toBe(400);

        const ok = await reset(token, 'parola-noua-123');
        expect(ok.status).toBe(200);
    });

    test('cerere fara body: 400', async () => {
        const res = await request(app).post('/api/auth/reset-password');
        expect(res.status).toBe(400);
    });
});

describe('GET /api/auth/reset-password/verify', () => {
    test('link valid', async () => {
        await forgot(ANA.email);

        const res = await request(app)
            .get('/api/auth/reset-password/verify')
            .query({ token: lastEmailToken() });

        expect(res.body).toEqual({ valid: true });
    });

    test('link invalid sau lipsa', async () => {
        const invalid = await request(app)
            .get('/api/auth/reset-password/verify')
            .query({ token: 'b'.repeat(64) });
        const missing = await request(app).get('/api/auth/reset-password/verify');

        expect(invalid.body).toEqual({ valid: false });
        expect(missing.body).toEqual({ valid: false });
    });
});

describe('Pagina /reset-password', () => {
    const pageApp = express();
    pageApp.use(resetPasswordPage);

    test('serveste formularul, cu antete care protejeaza tokenul', async () => {
        const res = await request(pageApp)
            .get('/reset-password')
            .query({ token: 'c'.repeat(64) });

        expect(res.status).toBe(200);
        expect(res.type).toBe('text/html');
        expect(res.text).toContain('Choose a new password');
        expect(res.headers['referrer-policy']).toBe('no-referrer');
        expect(res.headers['cache-control']).toBe('no-store');
        expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    });

    test('serveste scriptul si stilul paginii', async () => {
        const js = await request(pageApp).get('/reset-password/app.js');
        const css = await request(pageApp).get('/reset-password/style.css');

        expect(js.status).toBe(200);
        expect(js.type).toMatch(/javascript/);
        expect(css.status).toBe(200);
        expect(css.type).toBe('text/css');
    });
});

describe('Sesiunile vechi dupa resetare', () => {
    const jwt = require('jsonwebtoken');
    const { User } = require('../models');

    // Token emis cu o secunda in urma (ca si cum utilizatorul era deja logat)
    async function oldTokenFor(email) {
        const user = await User.findOne({ where: { email } });

        return jwt.sign(
            {
                id: user.id,
                username: user.username,
                iat: Math.floor(Date.now() / 1000) - 5
            },
            process.env.JWT_SECRET,
            { algorithm: 'HS256' }
        );
    }

    function me(token) {
        return request(app)
            .get('/api/requests/me')
            .set('Authorization', `Bearer ${token}`);
    }

    test('dupa resetare, tokenurile vechi sunt respinse, iar logarea noua merge', async () => {
        const oldToken = await oldTokenFor(ANA.email);
        expect((await me(oldToken)).status).toBe(200);

        await forgot(ANA.email);
        io.clear();
        await reset(lastEmailToken(), 'parola-noua-123');

        const rejected = await me(oldToken);
        expect(rejected.status).toBe(401);
        expect(rejected.body.message).toBe('Session expired, please log in again');

        const login = await loginEmail(ANA.email, 'parola-noua-123');
        expect((await me(login.body.token)).status).toBe(200);
    });

    test('resetarea inchide notificarile live deschise ale contului', async () => {
        const user = await User.findOne({ where: { email: ANA.email } });

        await forgot(ANA.email);
        io.clear();
        await reset(lastEmailToken(), 'parola-noua-123');

        expect(io.disconnected).toEqual([`user_${user.id}`]);
    });

    test('fara resetare, tokenurile raman valabile', async () => {
        const oldToken = await oldTokenFor(ANA.email);
        expect((await me(oldToken)).status).toBe(200);
    });
});
