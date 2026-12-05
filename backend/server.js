require('dotenv').config();

const express = require('express');
const cors = require('cors');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const { sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const setupSwagger = require('./docs/swagger');
const runMigrations = require('./config/migrations');
const resetPasswordPage = require('./routes/resetPasswordPage');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL,
        methods: ['GET', 'POST']
    }
});

app.set('io', io);

app.use(cors({
    origin: FRONTEND_URL
}));

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/requests', paymentRoutes);
app.use(resetPasswordPage);

setupSwagger(app);

app.get('/', (req, res) => {
    res.json({
        message: 'TapPay API is running!'
    });
});

io.use((socket, next) => {
    try {
        const token = socket.handshake.auth.token;

        socket.user = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ['HS256'] }
        );

        next();

    } catch (error) {
        next(new Error('Unauthorized'));
    }
});

io.on('connection', (socket) => {
    socket.join(`user_${socket.user.id}`);

    console.log(`User ${socket.user.id} connected`);

    socket.on('disconnect', () => {
        console.log(`User ${socket.user.id} disconnected`);
    });
});

async function startServer() {
    try {
        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing');
        }

        await sequelize.authenticate();
        console.log('Database connected successfully!');

        await sequelize.sync();
        console.log('Database tables created successfully!');

        await runMigrations(sequelize);

        server.on('error', (error) => {
            console.error('Server error:', error.message);
        });

        server.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
            console.log('Socket.IO server is ready!');
        });

    } catch (error) {
        console.error('Startup error:', error);
    }
}

startServer();