// Verificarea sesiunilor (tokenurilor JWT).
// Dupa resetarea parolei, tokenurile emise inainte de resetare nu mai sunt
// acceptate, ca cineva care avea deja acces la cont sa fie delogat.

const jwt = require('jsonwebtoken');
const { User } = require('../models');

class SessionError extends Error {}

async function verifySessionToken(token) {
    let decoded;

    try {
        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ['HS256'] }
        );
    } catch (error) {
        throw new SessionError('Invalid or expired token');
    }

    const user = await User.findByPk(decoded.id, {
        attributes: ['id', 'passwordChangedAt']
    });

    if (user && user.passwordChangedAt) {
        // iat este in secunde; tokenurile din aceeasi secunda raman valabile
        const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);

        if (decoded.iat < changedAtSeconds) {
            throw new SessionError('Session expired, please log in again');
        }
    }

    return decoded;
}

module.exports = {
    SessionError,
    verifySessionToken
};
