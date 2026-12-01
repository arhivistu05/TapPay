const {
    User,
    PaymentRequest,
    PaymentResponse
} = require('../models');

// Afisarea cererilor create de utilizator
const getMyRequests = async (req, res) => {
    try {
        const requesterId = req.user.id;

        const user = await User.findByPk(requesterId);

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        const requests = await PaymentRequest.findAll({
            where: {
                requesterId
            },
            include: [
                {
                    model: PaymentResponse,
                    as: 'responses'
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        const result = requests.map(request => {
            const acceptedCount = request.responses.filter(
                response => response.status === 'accepted'
            ).length;

            const declinedCount = request.responses.filter(
                response => response.status === 'declined'
            ).length;

            const pendingCount = request.responses.filter(
                response => response.status === 'pending'
            ).length;

            return {
                ...request.toJSON(),
                acceptedCount,
                declinedCount,
                pendingCount,
                total: request.amount * acceptedCount
            };
        });

        const totalAccepted = result.reduce(
            (sum, request) => sum + request.total,
            0
        );

        return res.status(200).json({
            requests: result,
            totalRequests: result.length,
            totalAccepted
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// Afisarea cererilor primite de utilizator
const getIncomingRequests = async (req, res) => {
    try {
        const requesteeId = req.user.id;

        const responses = await PaymentResponse.findAll({
            where: {
                requesteeId
            },
            include: [
                {
                    model: PaymentRequest,
                    as: 'request',
                    required: true,
                    include: [
                        {
                            model: User,
                            as: 'requester',
                            attributes: ['id', 'username']
                        }
                    ]
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        const incomingRequests = responses.map(response => ({
            id: response.request.id,
            responseId: response.id,
            amount: response.request.amount,
            reason: response.request.reason,
            requester: response.request.requester,
            status: response.status,
            createdAt: response.request.createdAt
        }));

        const pendingCount = incomingRequests.filter(
            request => request.status === 'pending'
        ).length;

        const acceptedCount = incomingRequests.filter(
            request => request.status === 'accepted'
        ).length;

        const declinedCount = incomingRequests.filter(
            request => request.status === 'declined'
        ).length;

        return res.status(200).json({
            incomingRequests,
            totalIncoming: incomingRequests.length,
            pendingCount,
            acceptedCount,
            declinedCount
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = {
    getMyRequests,
    getIncomingRequests
};