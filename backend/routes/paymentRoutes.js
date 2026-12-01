const express = require('express');

const authenticateToken = require('../middleware/authMiddleware');

const {
    createRequest,
    getRequestById,
    respondToRequest
} = require('../controllers/paymentController');

const {
    getMyRequests,
    getIncomingRequests
} = require('../controllers/dashboardController');

const router = express.Router();

router.use(authenticateToken);

router.post('/', createRequest);
router.get('/me', getMyRequests);
router.get('/incoming', getIncomingRequests);
router.get('/:id', getRequestById);
router.post('/:id/respond', respondToRequest);

module.exports = router;