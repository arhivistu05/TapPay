const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    username: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },

    // Optional: conturile create doar cu username nu au email si parola
    email: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
        validate: {
            isEmail: true
        }
    },

    passwordHash: {
        type: DataTypes.STRING,
        allowNull: true
    },

    // Momentul ultimei resetari a parolei: tokenurile emise inainte nu mai sunt valabile
    passwordChangedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: 'Users',
    timestamps: true,

    // Hash-ul parolei nu este citit decat cand il cerem explicit
    defaultScope: {
        attributes: {
            exclude: ['passwordHash']
        }
    },

    scopes: {
        withPassword: {
            attributes: {
                include: ['passwordHash']
            }
        }
    }
});

module.exports = User;
