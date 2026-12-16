// Adresa publica a aplicatiei, folosita in codurile QR si in linkurile din email.
//
// start-global.ps1 scrie adresa tunelului Cloudflare in tools/tappay-url.txt si
// ii spune serverului unde este fisierul prin PUBLIC_URL_FILE. Adresa se citeste
// la fiecare cerere, nu doar la pornire: daca tunelul este repornit si primeste
// alta adresa, codurile QR noi (si cele ale cererilor deja create) o folosesc
// imediat, fara repornirea serverului.

const fs = require('fs');

const DEFAULT_URL = 'http://localhost:5173';

let cache = { file: null, mtimeMs: 0, url: null };

// Pastreaza doar originea (protocol + domeniu + port) unei adrese http(s)
function toOrigin(value) {
    if (typeof value !== 'string' || !value.trim()) {
        return null;
    }

    try {
        const url = new URL(value.trim());

        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return null;
        }

        return url.origin;
    } catch {
        return null;
    }
}

function readUrlFile(file) {
    try {
        const { mtimeMs } = fs.statSync(file);

        if (cache.file === file && cache.mtimeMs === mtimeMs) {
            return cache.url;
        }

        const url = toOrigin(fs.readFileSync(file, 'utf8'));
        cache = { file, mtimeMs, url };

        return url;
    } catch {
        return null;
    }
}

function getPublicUrl() {
    const file = process.env.PUBLIC_URL_FILE;

    if (file) {
        const url = readUrlFile(file);

        if (url) {
            return url;
        }
    }

    return toOrigin(process.env.FRONTEND_URL) || DEFAULT_URL;
}

function isLocalUrl(value) {
    try {
        const { hostname } = new URL(value);

        return hostname === 'localhost' ||
            hostname === '127.0.0.1' ||
            hostname === '[::1]';
    } catch {
        return false;
    }
}

module.exports = { getPublicUrl, isLocalUrl, toOrigin };
