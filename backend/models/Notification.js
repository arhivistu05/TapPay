const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const User = require('./User');

// Notificare salvata pentru un utilizator, ca sa poata fi vazuta si mai
// tarziu (de exemplu daca nu era conectat cand a sosit).
const Notification = sequelize.define('Notification', {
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

    type: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
            isIn: [['new_request', 'payment_response', 'test']]
        }
    },

    title: {
        type: DataTypes.STRING,
        allowNull: false
    },

    message: {
        type: DataTypes.STRING,
        allowNull: false
    },

    // Pagina din aplicatie deschisa la click (de exemplu /requests/<id>)
    url: {
        type: DataTypes.STRING,
        allowNull: true
    },

    requestId: {
        type: DataTypes.UUID,
        allowNull: true
    },

    readAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: 'Notifications',
    timestamps: true,
    indexes: [
        { fields: ['userId', 'createdAt'] }
    ]
});

module.exports = Notification;
