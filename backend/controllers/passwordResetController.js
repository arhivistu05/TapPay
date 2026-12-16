// Resetarea parolei prin email ("Forgot password").
//
// 1. POST /api/auth/forgot-password { email }
//    -> daca exista contul, se creeaza un token si se trimite un link pe email
// 2. GET  /api/auth/reset-password/verify?token=...
//    -> pagina de resetare verifica daca linkul mai este valabil
// 3. POST /api/auth/reset-password { token, password }
//    -> se seteaza parola noua; tokenul nu mai poate fi folosit, iar
//       sesiunile deschise inainte de resetare sunt delogate

const crypto = require('crypto');
const { Op } = require('sequelize');
const { User, PasswordResetToken } = require('../models');
const { hashPassword } = require('../utils/password');
const {
    normalizeEmail,
    validateEmail,
    validatePassword
} = require('../utils/authValidation');
const mailer = require('../utils/mailer');
const { getPublicUrl } = require('../utils/publicUrl');

const RESET_TOKEN_TTL_MINUTES = 60;
const RESEND_COOLDOWN_SECONDS = 60;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

// Acelasi raspuns indiferent daca emailul exista sau nu,
// ca sa nu se poata afla ce adrese au cont.
const GENERIC_MESSAGE =
    'If an account with that email exists, a password reset link has been sent.';

const INVALID_LINK_MESSAGE =
    'This reset link is invalid or has expired. Please request a new one.';

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function buildResetUrl(token) {
    // Cu start-global.ps1, linkul foloseste adresa publica a tunelului din
    // momentul trimiterii emailului (pagina /reset-password trece prin Vite)
    const publicBase = process.env.PUBLIC_URL_FILE ?
        `${getPublicUrl()}/reset-password` : null;

    const base = process.env.RESET_PASSWORD_URL ||
        publicBase ||
        `http://localhost:${process.env.PORT || 3000}/reset-password`;

    const url = new URL(base);
    url.searchParams.set('token', token);

    return url.toString();
}

async function findValidToken(token) {
    if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) {
        return null;
    }

    const record = await PasswordResetToken.findOne({
        where: { tokenHash: hashToken(token) }
    });

    if (!record) {
        return null;
    }

    if (record.expiresAt.getTime() <= Date.now()) {
        await record.destroy();
        return null;
    }

    return record;
}

// POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
    try {
        const email = normalizeEmail((req.body || {}).email);

        if (validateEmail(email)) {
            return res.status(400).json({
                message: 'A valid email is required'
            });
        }

        const user = await User.findOne({ where: { email } });

        if (!user) {
            return res.status(200).json({ message: GENERIC_MESSAGE });
        }

        // Limita: un singur email de resetare pe minut pentru acelasi cont
        const recent = await PasswordResetToken.findOne({
            where: {
                userId: user.id,
                createdAt: {
                    [Op.gt]: new Date(Date.now() - RESEND_COOLDOWN_SECONDS * 1000)
                }
            }
        });

        if (recent) {
            return res.status(200).json({ message: GENERIC_MESSAGE });
        }

        // Un singur link activ: cererile anterioare nu mai sunt valabile
        await PasswordResetToken.destroy({ where: { userId: user.id } });

        const token = crypto.randomBytes(32).toString('hex');

        await PasswordResetToken.create({
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000)
        });

        // Emailul se trimite in fundal, ca raspunsul sa nu astepte serverul SMTP
        mailer.sendPasswordResetEmail({
            to: user.email,
            username: user.username,
            resetUrl: buildResetUrl(token),
            expiresInMinutes: RESET_TOKEN_TTL_MINUTES
        }).catch((error) => {
            console.error('[mail] Could not send password reset email:', error.message);
        });

        return res.status(200).json({ message: GENERIC_MESSAGE });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// GET /api/auth/reset-password/verify?token=...
const verifyResetToken = async (req, res) => {
    try {
        const record = await findValidToken(req.query.token);

        return res.status(200).json({ valid: Boolean(record) });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body || {};

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({ message: passwordError });
        }

        const record = await findValidToken(token);

        if (!record) {
            return res.status(400).json({ message: INVALID_LINK_MESSAGE });
        }

        // Tokenul se consuma o singura data, chiar si la doua cereri simultane
        const consumed = await PasswordResetToken.destroy({
            where: { id: record.id }
        });

        if (consumed === 0) {
            return res.status(400).json({ message: INVALID_LINK_MESSAGE });
        }

        const user = await User.scope('withPassword').findByPk(record.userId);

        if (!user) {
            return res.status(400).json({ message: INVALID_LINK_MESSAGE });
        }

        user.passwordHash = await hashPassword(password);
        user.passwordChangedAt = new Date();
        await user.save();

        await PasswordResetToken.destroy({ where: { userId: user.id } });

        // Sesiunile deschise inainte de resetare sunt inchise
        const io = req.app.get('io');

        if (io) {
            io.in(`user_${user.id}`).disconnectSockets(true);
        }

        return res.status(200).json({
            message: 'Your password has been reset. You can now log in with your new password.'
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = {
    RESET_TOKEN_TTL_MINUTES,
    RESEND_COOLDOWN_SECONDS,
    forgotPassword,
    verifyResetToken,
    resetPassword,
    hashToken,
    buildResetUrl
};
