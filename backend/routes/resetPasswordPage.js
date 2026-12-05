// Pagina deschisa din linkul primit pe email: /reset-password?token=...
// Este servita de backend, ca resetarea sa functioneze independent de frontend.
// Frontendul poate avea propria pagina: seteaza RESET_PASSWORD_URL in .env.

const express = require('express');
const path = require('path');

const router = express.Router();
const publicDir = path.join(__dirname, '..', 'public');

router.use('/reset-password', (req, res, next) => {
    // Tokenul este in URL: nu il trimitem mai departe si nu il pastram in cache
    res.set({
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy':
            "default-src 'none'; script-src 'self'; style-src 'self'; " +
            "connect-src 'self'; img-src 'self' data:; form-action 'self'; " +
            "base-uri 'none'; frame-ancestors 'none'"
    });

    next();
});

router.get('/reset-password', (req, res) => {
    res.sendFile(path.join(publicDir, 'reset-password.html'));
});

router.get('/reset-password/app.js', (req, res) => {
    res.sendFile(path.join(publicDir, 'reset-password.js'));
});

router.get('/reset-password/style.css', (req, res) => {
    res.sendFile(path.join(publicDir, 'reset-password.css'));
});

module.exports = router;
