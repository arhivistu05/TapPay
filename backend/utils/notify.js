// Un singur loc prin care se trimit notificarile catre un utilizator:
// 1. se salveaza in baza de date (lista din clopotel, si dupa reconectare)
// 2. se trimit in timp real prin Socket.IO (aplicatia deschisa, orice pagina)
// 3. se trimit prin Web Push (telefon sau calculator, chiar cu aplicatia inchisa)

const { Notification, PushSubscription } = require('../models');
const push = require('./push');

function formatAmount(amount) {
    return `${(amount / 100).toFixed(2)} RON`;
}

async function sendPushToUser(userId, notification) {
    const subscriptions = await PushSubscription.findAll({ where: { userId } });

    if (subscriptions.length === 0) {
        return;
    }

    const { expired } = await push.sendPush(subscriptions, {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        body: notification.message,
        url: notification.url || '/dashboard',
        tag: notification.requestId
            ? `${notification.type}-${notification.requestId}`
            : `notification-${notification.id}`
    });

    if (expired.length > 0) {
        await PushSubscription.destroy({ where: { id: expired } });
    }
}

async function notifyUser(io, userId, { type, title, message, url, requestId }) {
    const notification = await Notification.create({
        userId,
        type,
        title,
        message,
        url: url || null,
        requestId: requestId || null
    });

    const data = notification.toJSON();

    if (io) {
        io.to(`user_${userId}`).emit('notification', data);
    }

    // Push-ul se trimite in fundal, ca raspunsul API sa nu-l astepte
    sendPushToUser(userId, data).catch((error) => {
        console.error('[push] Error while sending notification:', error.message);
    });

    return data;
}

// Varianta folosita din controllere: o eroare la notificari nu trebuie sa
// strice actiunea principala (crearea cererii, raspunsul).
async function notifySafely(io, userId, notification) {
    try {
        return await notifyUser(io, userId, notification);
    } catch (error) {
        console.error('[notify] Could not create notification:', error.message);
        return null;
    }
}

module.exports = {
    formatAmount,
    notifyUser,
    notifySafely
};
