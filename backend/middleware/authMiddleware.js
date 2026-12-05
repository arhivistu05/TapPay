const { SessionError, verifySessionToken } = require('../utils/session');

const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Authentication token is required'
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        req.user = await verifySessionToken(token);

        next();

    } catch (error) {
        if (error instanceof SessionError) {
            return res.status(401).json({
                message: error.message
            });
        }

        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = authenticateToken;
