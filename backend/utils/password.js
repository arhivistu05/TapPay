// Hash-uirea parolelor cu scrypt, inclus in Node.js (fara dependinte noi).
// Format salvat: scrypt$N$r$p$<salt base64>$<hash base64>

const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

async function hashPassword(password) {
    const salt = crypto.randomBytes(SALT_BYTES);
    const hash = await scrypt(password, salt, KEY_LENGTH, { N, r: R, p: P });

    return [
        'scrypt',
        N,
        R,
        P,
        salt.toString('base64'),
        hash.toString('base64')
    ].join('$');
}

async function verifyPassword(password, stored) {
    if (typeof stored !== 'string') {
        return false;
    }

    const parts = stored.split('$');

    if (parts.length !== 6 || parts[0] !== 'scrypt') {
        return false;
    }

    const [, n, r, p, saltB64, hashB64] = parts;
    const salt = Buffer.from(saltB64, 'base64');
    const expected = Buffer.from(hashB64, 'base64');

    const actual = await scrypt(password, salt, expected.length, {
        N: Number(n),
        r: Number(r),
        p: Number(p)
    });

    return crypto.timingSafeEqual(actual, expected);
}

// Folosit cand emailul nu exista, ca raspunsul sa dureze la fel de mult
// si sa nu dezvaluie daca un cont exista sau nu.
let dummyHash = null;

async function verifyAgainstDummy(password) {
    if (!dummyHash) {
        dummyHash = await hashPassword('dummy-password-for-timing');
    }

    await verifyPassword(password, dummyHash);
    return false;
}

module.exports = {
    hashPassword,
    verifyPassword,
    verifyAgainstDummy
};
