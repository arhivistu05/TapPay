const sequelize = require('../config/database');

const User = require('./User');
const PaymentRequest = require('./PaymentRequest');
const PaymentResponse = require('./PaymentResponse');
const PasswordResetToken = require('./PasswordResetToken');
const Notification = require('./Notification');
const PushSubscription = require('./PushSubscription');

// User - PaymentRequest
User.hasMany(PaymentRequest, {
    foreignKey: 'requesterId',
    as: 'requests'
});

PaymentRequest.belongsTo(User, {
    foreignKey: 'requesterId',
    as: 'requester'
});

// User - PaymentResponse
User.hasMany(PaymentResponse, {
    foreignKey: 'requesteeId',
    as: 'responses'
});

PaymentResponse.belongsTo(User, {
    foreignKey: 'requesteeId',
    as: 'requestee'
});

// PaymentRequest - PaymentResponse
PaymentRequest.hasMany(PaymentResponse, {
    foreignKey: 'requestId',
    as: 'responses'
});

PaymentResponse.belongsTo(PaymentRequest, {
    foreignKey: 'requestId',
    as: 'request'
});

// User - PasswordResetToken
User.hasMany(PasswordResetToken, {
    foreignKey: 'userId',
    as: 'passwordResetTokens',
    onDelete: 'CASCADE'
});

PasswordResetToken.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user'
});

// User - Notification
User.hasMany(Notification, {
    foreignKey: 'userId',
    as: 'notifications',
    onDelete: 'CASCADE'
});

Notification.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user'
});

// User - PushSubscription
User.hasMany(PushSubscription, {
    foreignKey: 'userId',
    as: 'pushSubscriptions',
    onDelete: 'CASCADE'
});

PushSubscription.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user'
});

module.exports = {
    sequelize,
    User,
    PaymentRequest,
    PaymentResponse,
    PasswordResetToken,
    Notification,
    PushSubscription
};