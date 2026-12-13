// Raspunsuri de eroare in format JSON pentru API.
// Fara acestea, Express raspunde cu pagini HTML care, in dezvoltare,
// includ detalii interne (stack trace, caile fisierelor de pe server).

// Rute /api inexistente
function apiNotFound(req, res) {
    res.status(404).json({
        message: 'API route not found'
    });
}

// Orice eroare ajunsa la Express (de exemplu un JSON invalid in cerere)
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            message: 'Invalid JSON body'
        });
    }

    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            message: 'Request body is too large'
        });
    }

    console.error(err);

    return res.status(err.status && err.status < 500 ? err.status : 500).json({
        message: err.status && err.status < 500
            ? err.message
            : 'Internal server error'
    });
}

module.exports = {
    apiNotFound,
    errorHandler
};
