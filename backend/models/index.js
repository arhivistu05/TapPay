const sequelize = require('../config/database');

const User = require('./User');
const PaymentRequest = require('./PaymentRequest');
const PaymentResponse = require('./PaymentResponse');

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

module.exports = {
    sequelize,
    User,
    PaymentRequest,
    PaymentResponse
};