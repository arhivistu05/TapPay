// Limitarea simpla a cererilor repetate, per adresa IP (fara dependinte).
// Protejeaza rutele de autentificare cand aplicatia este accesibila de pe
// internet: incercari repetate de parole, emailuri de resetare trimise in masa.
//
// Limitele se pastreaza in memorie si se reseteaza la repornirea serverului.
// RATE_LIMIT_DISABLED=true le dezactiveaza (folosit in teste).

// Prin tunelul Cloudflare, toate cererile ajung de la 127.0.0.1, asa ca
// adresa reala a vizitatorului vine din antetul pus de Cloudflare.
function getClientIp(req) {
    const cloudflareIp = req.headers['cf-connecting-ip'];

    if (typeof cloudflareIp === 'string' && cloudflareIp.trim()) {
        return cloudflareIp.trim();
    }

    return req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function rateLimit({ windowMs, max, message, onlyFailures = false }) {
    const hits = new Map();

    const cleanup = setInterval(() => {
        const now = Date.now();

        for (const [key, entry] of hits) {
            if (entry.resetAt <= now) {
                hits.delete(key);
            }
        }
    }, windowMs);

    cleanup.unref();

    return (req, res, next) => {
        if (process.env.RATE_LIMIT_DISABLED === 'true') {
            return next();
        }

        const key = getClientIp(req);
        const now = Date.now();
        let entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        if (entry.count >= max) {
            res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));

            return res.status(429).json({
                message: message || 'Too many requests. Please try again later.'
            });
        }

        entry.count += 1;

        // La logare se numara doar incercarile esuate
        if (onlyFailures) {
            res.on('finish', () => {
                if (res.statusCode < 400) {
                    entry.count = Math.max(0, entry.count - 1);
                }
            });
        }

        return next();
    };
}

module.exports = {
    getClientIp,
    rateLimit
};
