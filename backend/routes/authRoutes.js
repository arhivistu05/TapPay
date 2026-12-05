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

const router = express.Router();

// { email, password } -> logare cu email si parola
// { username }        -> logarea existenta, doar cu username
router.post('/login', (req, res) => {
    const body = req.body || {};

    if (body.email !== undefined || body.password !== undefined) {
        return loginWithEmail(req, res);
    }

    return login(req, res);
});

router.post('/register', register);
router.post('/credentials', authenticateToken, setCredentials);

// Resetarea parolei prin email
router.post('/forgot-password', forgotPassword);
router.get('/reset-password/verify', verifyResetToken);
router.post('/reset-password', resetPassword);

module.exports = router;
