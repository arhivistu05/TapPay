const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { rateLimit } = require('../utils/rateLimit');
const {
    listNotifications,
    markAsRead,
    markAllAsRead,
    getPushPublicKey,
    subscribe,
    unsubscribe,
    sendTestNotification
} = require('../controllers/notificationController');

const MINUTE = 60 * 1000;

// /api/notifications
const notificationRouter = express.Router();

notificationRouter.use(authenticateToken);
notificationRouter.get('/', listNotifications);
notificationRouter.post('/read-all', markAllAsRead);
notificationRouter.post('/:id/read', markAsRead);

// /api/push
const pushRouter = express.Router();

pushRouter.get('/public-key', getPushPublicKey);
pushRouter.post(
    '/subscribe',
    rateLimit({ windowMs: 15 * MINUTE, max: 30 }),
    authenticateToken,
    subscribe
);
pushRouter.post('/unsubscribe', authenticateToken, unsubscribe);
pushRouter.post(
    '/test',
    rateLimit({ windowMs: MINUTE, max: 5 }),
    authenticateToken,
    sendTestNotification
);

module.exports = {
    notificationRouter,
    pushRouter
};
