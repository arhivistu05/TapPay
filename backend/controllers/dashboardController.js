const {
    User,
    PaymentRequest,
    PaymentResponse
} = require('../models');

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

            return {
                ...request.toJSON(),
                acceptedCount,
                declinedCount,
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

module.exports = { getMyRequests };