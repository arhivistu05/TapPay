// Construieste aplicatia Express pentru teste, cu aceleasi rute ca server.js,
// dar fara a porni serverul HTTP. Socket.IO este inlocuit cu un obiect care
// retine evenimentele emise, ca sa putem verifica notificarile.

const express = require('express');
const jwt = require('jsonwebtoken');

const authRoutes = require('../../routes/authRoutes');
const paymentRoutes = require('../../routes/paymentRoutes');

function createFakeIo() {
    const emitted = [];

    return {
        emitted,
        to(room) {
            return {
                emit(event, payload) {
                    emitted.push({ room, event, payload });
                }
            };
        },
        clear() {
            emitted.length = 0;
        }
    };
}

function createTestApp() {
    const app = express();
    const io = createFakeIo();

    app.set('io', io);
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/requests', paymentRoutes);

    return { app, io };
}

function tokenFor(user) {
    return jwt.sign(
        { id: user.id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: '1h', algorithm: 'HS256' }
    );
}

module.exports = {
    createTestApp,
    tokenFor
};
