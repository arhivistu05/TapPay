const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const User = require('./User');

// Token de resetare a parolei. In baza de date se salveaza doar hash-ul
// tokenului (SHA-256), nu tokenul trimis pe email.
const PasswordResetToken = sequelize.define('PasswordResetToken', {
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

    tokenHash: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true
    },

    expiresAt: {
        type: DataTypes.DATE,
        allowNull: false
    }
}, {
    tableName: 'PasswordResetTokens',
    timestamps: true
});

module.exports = PasswordResetToken;
