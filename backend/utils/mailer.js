// Trimiterea emailurilor prin SMTP (nodemailer).
//
// Configurare in .env:
//   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM
//
// Daca SMTP_HOST lipseste, emailul nu se trimite. In dezvoltare, linkul de
// resetare este afisat in consola serverului, ca functionalitatea sa poata
// fi testata fara un server de email.

const nodemailer = require('nodemailer');

let transporter = null;

function isMailConfigured() {
    return Boolean(process.env.SMTP_HOST);
}

function getTransporter() {
    if (!transporter) {
        const port = Number(process.env.SMTP_PORT) || 587;

        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure: process.env.SMTP_SECURE
                ? process.env.SMTP_SECURE === 'true'
                : port === 465,
            auth: process.env.SMTP_USER
                ? {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                }
                : undefined
        });
    }

    return transporter;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildPasswordResetEmail({ username, resetUrl, expiresInMinutes }) {
    const subject = 'Reset your TapPay password';

    const text = [
        `Hi ${username},`,
        '',
        'We received a request to reset the password of your TapPay account.',
        'Open the link below to choose a new password:',
        '',
        resetUrl,
        '',
        `The link expires in ${expiresInMinutes} minutes and can be used only once.`,
        'If you did not ask for this, you can ignore this email: your password stays the same.',
        '',
        'TapPay'
    ].join('\n');

    const html = `
<div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1f2937;">
  <h2 style="color: #4f46e5;">TapPay</h2>
  <p>Hi ${escapeHtml(username)},</p>
  <p>We received a request to reset the password of your TapPay account.</p>
  <p style="margin: 28px 0;">
    <a href="${escapeHtml(resetUrl)}"
       style="background: #4f46e5; color: #ffffff; padding: 12px 22px; border-radius: 8px; text-decoration: none; font-weight: bold;">
      Reset password
    </a>
  </p>
  <p style="font-size: 13px; color: #6b7280;">
    Or copy this link into your browser:<br>
    <a href="${escapeHtml(resetUrl)}">${escapeHtml(resetUrl)}</a>
  </p>
  <p style="font-size: 13px; color: #6b7280;">
    The link expires in ${expiresInMinutes} minutes and can be used only once.
    If you did not ask for this, you can ignore this email: your password stays the same.
  </p>
</div>`;

    return { subject, text, html };
}

async function sendPasswordResetEmail({
    to,
    username,
    resetUrl,
    expiresInMinutes
}) {
    const message = buildPasswordResetEmail({
        username,
        resetUrl,
        expiresInMinutes
    });

    if (!isMailConfigured()) {
        if (process.env.NODE_ENV === 'production') {
            console.warn(
                '[mail] SMTP is not configured: password reset email was not sent.'
            );
        } else {
            console.log(
                `[mail] SMTP is not configured. Password reset link for ${to}:\n${resetUrl}`
            );
        }

        return { delivered: false };
    }

    await getTransporter().sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to,
        ...message
    });

    return { delivered: true };
}

module.exports = {
    isMailConfigured,
    buildPasswordResetEmail,
    sendPasswordResetEmail
};
