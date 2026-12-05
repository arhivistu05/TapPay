const express = require('express');
const { login } = require('../controllers/authController');
const {
    register,
    loginWithEmail,
    setCredentials
} = require('../controllers/credentialsController');
const {
    forgotPassword,
    verifyResetToken,
    resetPassword
} = require('../controllers/passwordResetController');
const authenticateToken = require('../middleware/authMiddleware');
const { rateLimit } = require('../utils/rateLimit');

const router = express.Router();

const MINUTE = 60 * 1000;

// Limite per adresa IP (generoase, ca mai multi colegi de pe acelasi
// Wi-Fi sa poata folosi aplicatia in acelasi timp)
const limits = {
    // doar incercarile esuate: protectie la ghicirea parolelor
    login: rateLimit({
        windowMs: 15 * MINUTE,
        max: 20,
        onlyFailures: true,
        message: 'Too many failed login attempts. Please try again in 15 minutes.'
    }),
    register: rateLimit({
        windowMs: 60 * MINUTE,
        max: 30,
        message: 'Too many accounts created. Please try again later.'
    }),
    forgotPassword: rateLimit({
        windowMs: 15 * MINUTE,
        max: 10,
        message: 'Too many password reset requests. Please try again in 15 minutes.'
    }),
    verifyReset: rateLimit({ windowMs: 15 * MINUTE, max: 60 }),
    resetPassword: rateLimit({ windowMs: 15 * MINUTE, max: 20 }),
    credentials: rateLimit({ windowMs: 15 * MINUTE, max: 20 })
};

// { email, password } -> logare cu email si parola
// { username }        -> logarea existenta, doar cu username
router.post('/login', limits.login, (req, res) => {
    const body = req.body || {};

    if (body.email !== undefined || body.password !== undefined) {
        return loginWithEmail(req, res);
    }

    return login(req, res);
});

router.post('/register', limits.register, register);
router.post('/credentials', limits.credentials, authenticateToken, setCredentials);

// Resetarea parolei prin email
router.post('/forgot-password', limits.forgotPassword, forgotPassword);
router.get('/reset-password/verify', limits.verifyReset, verifyResetToken);
router.post('/reset-password', limits.resetPassword, resetPassword);

module.exports = router;
