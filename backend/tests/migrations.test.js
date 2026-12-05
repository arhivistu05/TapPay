// Verifica migrarea pe o baza de date veche, in care tabelul Users
// nu are coloanele email si passwordHash.

const { Sequelize } = require('sequelize');
const runMigrations = require('../config/migrations');

let db;

beforeEach(async () => {
    db = new Sequelize({
        dialect: 'sqlite',
        storage: ':memory:',
        logging: false
    });

    await db.query(
        'CREATE TABLE `Users` (' +
        '`id` INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        '`username` VARCHAR(255) NOT NULL UNIQUE, ' +
        '`createdAt` DATETIME NOT NULL, ' +
        '`updatedAt` DATETIME NOT NULL)'
    );

    await db.query(
        "INSERT INTO `Users` (username, createdAt, updatedAt) " +
        "VALUES ('vechi', datetime('now'), datetime('now'))"
    );
});

afterEach(async () => {
    await db.close();
});

test('adauga coloanele lipsa si pastreaza utilizatorii existenti', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});

    await runMigrations(db);

    const columns = await db.getQueryInterface().describeTable('Users');
    expect(columns.email).toBeDefined();
    expect(columns.passwordHash).toBeDefined();
    expect(columns.passwordChangedAt).toBeDefined();

    const [rows] = await db.query('SELECT username, email FROM `Users`');
    expect(rows).toEqual([{ username: 'vechi', email: null }]);

    console.log.mockRestore();
});

test('poate rula de mai multe ori fara erori', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});

    await runMigrations(db);
    await expect(runMigrations(db)).resolves.toBeUndefined();

    console.log.mockRestore();
});

test('emailul devine unic, dar mai multe conturi pot ramane fara email', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    await runMigrations(db);
    console.log.mockRestore();

    const insert = (username, email) => db.query(
        'INSERT INTO `Users` (username, email, createdAt, updatedAt) ' +
        "VALUES (?, ?, datetime('now'), datetime('now'))",
        { replacements: [username, email] }
    );

    await insert('fara1', null);
    await insert('fara2', null);
    await insert('ana', 'ana@example.com');

    await expect(insert('ana2', 'ana@example.com')).rejects.toThrow();
});
