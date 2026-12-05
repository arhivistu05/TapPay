const nodemailer = require('nodemailer');
const mailer = require('../utils/mailer');

const RESET = {
    to: 'ana@example.com',
    username: 'ana',
    resetUrl: 'http://localhost:3000/reset-password?token=' + 'a'.repeat(64),
    expiresInMinutes: 60
};

afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.SMTP_HOST;
});

test('emailul contine linkul si informatiile despre expirare', () => {
    const { subject, text, html } = mailer.buildPasswordResetEmail(RESET);

    expect(subject).toBe('Reset your TapPay password');
    expect(text).toContain(RESET.resetUrl);
    expect(text).toContain('60 minutes');
    expect(html).toContain(RESET.resetUrl);
});

test('numele utilizatorului este escapat in HTML', () => {
    const { html } = mailer.buildPasswordResetEmail({
        ...RESET,
        username: '<script>alert(1)</script>'
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
});

test('fara SMTP: nu trimite, dar afiseaza linkul in consola', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const createTransport = jest.spyOn(nodemailer, 'createTransport');

    const result = await mailer.sendPasswordResetEmail(RESET);

    expect(result).toEqual({ delivered: false });
    expect(createTransport).not.toHaveBeenCalled();
    expect(log.mock.calls[0][0]).toContain(RESET.resetUrl);
});

test('cu SMTP configurat: trimite emailul prin nodemailer', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';

    const sendMail = jest.fn().mockResolvedValue({});
    jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail });

    const result = await mailer.sendPasswordResetEmail(RESET);

    expect(result).toEqual({ delivered: true });
    expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
            to: 'ana@example.com',
            subject: 'Reset your TapPay password'
        })
    );
});
