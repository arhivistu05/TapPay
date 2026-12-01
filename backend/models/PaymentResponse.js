const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const User = require('./User');
const PaymentRequest = require('./PaymentRequest');

const PaymentResponse = sequelize.define('PaymentResponse', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    requestId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
            model: PaymentRequest,
            key: 'id'
        }
    },

    requesteeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: User,
            key: 'id'
        }
    },

    status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'pending',
        validate: {
            isIn: [['pending', 'accepted', 'declined']]
        }
    }
}, {
    tableName: 'PaymentResponses',
    timestamps: true,
    indexes: [
        {
            unique: true,
            fields: ['requestId', 'requesteeId']
        }
    ]
});

module.exports = PaymentResponse;