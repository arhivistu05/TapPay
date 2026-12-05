const { Notification, PushSubscription } = require('../models');
const push = require('../utils/push');
const { notifyUser } = require('../utils/notify');

const MAX_LIMIT = 50;

// GET /api/notifications?limit=20
const listNotifications = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 20, 1),
            MAX_LIMIT
        );

        const [notifications, unreadCount] = await Promise.all([
            Notification.findAll({
                where: { userId: req.user.id },
                order: [['createdAt', 'DESC'], ['id', 'DESC']],
                limit
            }),
            Notification.count({
                where: { userId: req.user.id, readAt: null }
            })
        ]);

        return res.status(200).json({ notifications, unreadCount });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/notifications/:id/read
const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findOne({
            where: { id: req.params.id, userId: req.user.id }
        });

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        if (!notification.readAt) {
            notification.readAt = new Date();
            await notification.save();
        }

        return res.status(200).json({ notification });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/notifications/read-all
const markAllAsRead = async (req, res) => {
    try {
        const [updated] = await Notification.update(
            { readAt: new Date() },
            { where: { userId: req.user.id, readAt: null } }
        );

        return res.status(200).json({ updated });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

// GET /api/push/public-key
const getPushPublicKey = (req, res) => {
    try {
        return res.status(200).json({ publicKey: push.getPublicKey() });
    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/push/subscribe { subscription: { endpoint, keys: { p256dh, auth } } }
const subscribe = async (req, res) => {
    try {
        const subscription = (req.body || {}).subscription || {};
        const { endpoint } = subscription;
        const keys = subscription.keys || {};

        if (
            !push.isAllowedEndpoint(endpoint) ||
            typeof keys.p256dh !== 'string' || keys.p256dh.length > 200 ||
            typeof keys.auth !== 'string' || keys.auth.length > 100
        ) {
            return res.status(400).json({ message: 'Invalid push subscription' });
        }

        // Acelasi browser poate trece de la un cont la altul
        const existing = await PushSubscription.findOne({ where: { endpoint } });

        if (existing) {
            existing.userId = req.user.id;
            existing.p256dh = keys.p256dh;
            existing.auth = keys.auth;
            await existing.save();

            return res.status(200).json({ message: 'Push subscription updated' });
        }

        await PushSubscription.create({
            userId: req.user.id,
            endpoint,
            p256dh: keys.p256dh,
            auth: keys.auth
        });

        return res.status(201).json({ message: 'Push subscription saved' });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/push/unsubscribe { endpoint }
const unsubscribe = async (req, res) => {
    try {
        const { endpoint } = req.body || {};

        if (typeof endpoint !== 'string') {
            return res.status(400).json({ message: 'Endpoint is required' });
        }

        const removed = await PushSubscription.destroy({
            where: { endpoint, userId: req.user.id }
        });

        return res.status(200).json({ removed });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/push/test: notificare de proba catre utilizatorul curent
const sendTestNotification = async (req, res) => {
    try {
        const notification = await notifyUser(req.app.get('io'), req.user.id, {
            type: 'test',
            title: 'TapPay notifications are on',
            message: 'You will be notified when someone answers your payment requests.',
            url: '/dashboard'
        });

        const devices = await PushSubscription.count({
            where: { userId: req.user.id }
        });

        return res.status(201).json({ notification, devices });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = {
    listNotifications,
    markAsRead,
    markAllAsRead,
    getPushPublicKey,
    subscribe,
    unsubscribe,
    sendTestNotification
};
