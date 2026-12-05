// Reguli comune pentru email si parola
// (folosite la inregistrare, logare si resetarea parolei).

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validateEmail(email) {
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
        return 'A valid email is required';
    }

    return null;
}

function validatePassword(password) {
    if (typeof password !== 'string') {
        return 'Password is required';
    }

    if (
        password.length < PASSWORD_MIN_LENGTH ||
        password.length > PASSWORD_MAX_LENGTH
    ) {
        return `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`;
    }

    return null;
}

module.exports = {
    PASSWORD_MIN_LENGTH,
    PASSWORD_MAX_LENGTH,
    normalizeEmail,
    validateEmail,
    validatePassword
};
