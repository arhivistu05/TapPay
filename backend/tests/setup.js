// Rulat inaintea fiecarui fisier de test.
// Testele folosesc o baza de date SQLite in memorie, nu database.sqlite.

process.env.JWT_SECRET = 'test-secret-only-for-jest';
process.env.FRONTEND_URL = 'http://localhost:5173';

jest.mock('../config/database', () => {
    const { Sequelize } = require('sequelize');

    return new Sequelize({
        dialect: 'sqlite',
        storage: ':memory:',
        logging: false
    });
});
