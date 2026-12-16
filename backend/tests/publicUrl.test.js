const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { sequelize, User } = require('../models');
const { createTestApp, tokenFor } = require('./helpers/testApp');
const { getPublicUrl, isLocalUrl } = require('../utils/publicUrl');

const { app } = createTestApp();

let dir;
let urlFile;
let ana;

// Scrie adresa ca start-global.ps1 (cu CRLF la final) si schimba data
// fisierului, ca serverul sa observe noua adresa
function writeUrl(value, ageSeconds = 0) {
    fs.writeFileSync(urlFile, `${value}\r\n`);
    const time = new Date(Date.now() - ageSeconds * 1000);
    fs.utimesSync(urlFile, time, time);
}

beforeEach(async () => {
    await sequelize.sync({ force: true });
    ana = await User.create({ username: 'ana' });

    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tappay-url-'));
    urlFile = path.join(dir, 'tappay-url.txt');
});

afterEach(() => {
    delete process.env.PUBLIC_URL_FILE;
    fs.rmSync(dir, { recursive: true, force: true });
});

afterAll(async () => {
    await sequelize.close();
});

describe('getPublicUrl', () => {
    test('fara PUBLIC_URL_FILE foloseste FRONTEND_URL', () => {
        expect(getPublicUrl()).toBe('http://localhost:5173');
    });

    test('citeste adresa tunelului din fisier', () => {
        writeUrl('https://primul-tunel.trycloudflare.com');
        process.env.PUBLIC_URL_FILE = urlFile;

        expect(getPublicUrl()).toBe('https://primul-tunel.trycloudflare.com');
    });

    test('observa o adresa noua dupa repornirea tunelului', () => {
        writeUrl('https://primul-tunel.trycloudflare.com', 60);
        process.env.PUBLIC_URL_FILE = urlFile;
        expect(getPublicUrl()).toBe('https://primul-tunel.trycloudflare.com');

        writeUrl('https://al-doilea-tunel.trycloudflare.com');
        expect(getPublicUrl()).toBe('https://al-doilea-tunel.trycloudflare.com');
    });

    test('fisier lipsa sau continut invalid: revine la FRONTEND_URL', () => {
        process.env.PUBLIC_URL_FILE = path.join(dir, 'nu-exista.txt');
        expect(getPublicUrl()).toBe('http://localhost:5173');

        writeUrl('javascript:alert(1)');
        process.env.PUBLIC_URL_FILE = urlFile;
        expect(getPublicUrl()).toBe('http://localhost:5173');
    });

    test('pastreaza doar originea adresei', () => {
        writeUrl('https://tunel.trycloudflare.com/ceva/altceva?x=1');
        process.env.PUBLIC_URL_FILE = urlFile;

        expect(getPublicUrl()).toBe('https://tunel.trycloudflare.com');
    });

    test('recunoaste adresele locale', () => {
        expect(isLocalUrl('http://localhost:5173/pay/1')).toBe(true);
        expect(isLocalUrl('http://127.0.0.1:5173')).toBe(true);
        expect(isLocalUrl('https://tunel.trycloudflare.com')).toBe(false);
    });
});

describe('codul QR urmeaza adresa tunelului', () => {
    test('cererile vechi primesc linkul noului tunel', async () => {
        writeUrl('https://primul-tunel.trycloudflare.com', 60);
        process.env.PUBLIC_URL_FILE = urlFile;

        const created = await request(app)
            .post('/api/requests')
            .set('Authorization', `Bearer ${tokenFor(ana)}`)
            .send({ amount: 1500, reason: 'Pizza' });

        const { id } = created.body.paymentRequest;
        expect(created.body.paymentUrl)
            .toBe(`https://primul-tunel.trycloudflare.com/pay/${id}`);

        writeUrl('https://al-doilea-tunel.trycloudflare.com');

        const details = await request(app)
            .get(`/api/requests/${id}`)
            .set('Authorization', `Bearer ${tokenFor(ana)}`);

        expect(details.status).toBe(200);
        expect(details.body.paymentUrl)
            .toBe(`https://al-doilea-tunel.trycloudflare.com/pay/${id}`);
        expect(details.body.qrCode).toMatch(/^data:image\/png;base64,/);
    });
});
