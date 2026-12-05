// Migrari simple, rulate la pornirea serverului.
// sequelize.sync() creeaza tabelele noi, dar nu adauga coloane in tabelele
// deja existente, asa ca le adaugam aici pentru bazele de date mai vechi.

async function addMissingUserColumns(sequelize) {
    const queryInterface = sequelize.getQueryInterface();
    const { DataTypes } = require('sequelize');

    const columns = await queryInterface.describeTable('Users');

    if (!columns.email) {
        await queryInterface.addColumn('Users', 'email', {
            type: DataTypes.STRING,
            allowNull: true
        });
        console.log('Migration: added Users.email');
    }

    if (!columns.passwordHash) {
        await queryInterface.addColumn('Users', 'passwordHash', {
            type: DataTypes.STRING,
            allowNull: true
        });
        console.log('Migration: added Users.passwordHash');
    }

    if (!columns.passwordChangedAt) {
        await queryInterface.addColumn('Users', 'passwordChangedAt', {
            type: DataTypes.DATE,
            allowNull: true
        });
        console.log('Migration: added Users.passwordChangedAt');
    }

    // SQLite nu permite UNIQUE la ADD COLUMN, asa ca folosim un index.
    // Mai multe valori NULL sunt permise (conturile fara email).
    await sequelize.query(
        'CREATE UNIQUE INDEX IF NOT EXISTS `users_email_unique` ' +
        'ON `Users` (`email`)'
    );
}

async function runMigrations(sequelize) {
    await addMissingUserColumns(sequelize);
}

module.exports = runMigrations;
