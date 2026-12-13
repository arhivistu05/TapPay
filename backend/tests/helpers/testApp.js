// Construieste aplicatia Express pentru teste, cu aceleasi rute ca server.js,
// dar fara a porni serverul HTTP. Socket.IO este inlocuit cu un obiect care
// retine evenimentele emise, ca sa putem verifica notificarile.

const express = require('express');
const jwt = require('jsonwebtoken');

const authRoutes = require('../../routes/authRoutes');
const paymentRoutes = require('../../routes/paymentRoutes');
const { notificationRouter, pushRouter } = require('../../routes/notificationRoutes');
const { apiNotFound, errorHandler } = require('../../middleware/errorHandlers');

function createFakeIo() {
    const emitted = [];

    return {
        emitted,
        disconnected: [],
        to(room) {
            return {
                emit(event, payload) {
                    emitted.push({ room, event, payload });
                }
            };
        },
        in(room) {
            const io = this;

            return {
                disconnectSockets() {
                    io.disconnected.push(room);
                }
            };
        },
        clear() {
            emitted.length = 0;
            this.disconnected.length = 0;
        }
    };
}

function createTestApp() {
    const app = express();
    const io = createFakeIo();

    app.set('io', io);
    app.disable('x-powered-by');
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/requests', paymentRoutes);
    app.use('/api/notifications', notificationRouter);
    app.use('/api/push', pushRouter);
    app.use('/api', apiNotFound);
    app.use(errorHandler);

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
