const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const User = require('./User');

// Abonament Web Push: un browser (telefon sau calculator) in care
// utilizatorul a permis notificarile de sistem.
const PushSubscription = sequelize.define('PushSubscription', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: User,
            key: 'id'
        }
    },

    endpoint: {
        type: DataTypes.TEXT,
        allowNull: false,
        unique: true
    },

    p256dh: {
        type: DataTypes.STRING,
        allowNull: false
    },

    auth: {
        type: DataTypes.STRING,
        allowNull: false
    }
}, {
    tableName: 'PushSubscriptions',
    timestamps: true
});

module.exports = PushSubscription;
