const {
    sequelize,
    User,
    PaymentRequest,
    PaymentResponse
} = require('../models');

const { Op } = require('sequelize');
const QRCode = require('qrcode');
const { formatAmount, notifySafely } = require('../utils/notify');

// Crearea unei cereri de plata
const createRequest = async (req, res) => {
    try {
        const { amount, reason } = req.body;
        const requesterId = req.user.id;

        if (
            !Number.isSafeInteger(amount) ||
            amount <= 0 ||
            typeof reason !== 'string' ||
            reason.trim() === ''
        ) {
            return res.status(400).json({
                message: 'Invalid payment request data'
            });
        }

        const requester = await User.findByPk(requesterId);

        if (!requester) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        const frontendUrl = process.env.FRONTEND_URL ||
            'http://localhost:5173';

        const result = await sequelize.transaction(async (transaction) => {

            // Crearea cererii de plata
            const paymentRequest = await PaymentRequest.create({
                amount,
                reason: reason.trim(),
                requesterId
            }, { transaction });

            // Selectarea tuturor utilizatorilor, exceptand creatorul
            const recipients = await User.findAll({
                where: {
                    id: {
                        [Op.ne]: requesterId
                    }
                },
                attributes: ['id', 'username'],
                transaction
            });

            // Distribuirea cererii catre utilizatori
            if (recipients.length > 0) {
                await PaymentResponse.bulkCreate(
                    recipients.map(user => ({
                        requestId: paymentRequest.id,
                        requesteeId: user.id,
                        status: 'pending'
                    })),
                    {
                        transaction,
                        validate: true
                    }
                );
            }

            const paymentUrl =
                `${frontendUrl}/pay/${paymentRequest.id}`;

            const qrCode = await QRCode.toDataURL(paymentUrl);

            return {
                paymentRequest,
                recipients,
                paymentUrl,
                qrCode
            };
        });

        // Notificarea utilizatorilor conectati
        const io = req.app.get('io');

        if (io) {
            result.recipients.forEach(user => {
                io.to(`user_${user.id}`).emit('newPaymentRequest', {
                    requestId: result.paymentRequest.id,
                    requester: requester.username,
                    requesterId,
                    amount,
                    reason: reason.trim(),
                    status: 'pending',
                    message: `${requester.username} sent you a payment request`
                });
            });
        }

        // Notificari salvate + push catre destinatari
        await Promise.all(result.recipients.map(user => notifySafely(io, user.id, {
            type: 'new_request',
            title: 'New payment request',
            message: `${requester.username} requests ${formatAmount(amount)}: ${reason.trim()}`,
            url: `/pay/${result.paymentRequest.id}`,
            requestId: result.paymentRequest.id
        })));

        return res.status(201).json({
            message: 'Payment request created successfully',
            paymentRequest: result.paymentRequest,
            paymentUrl: result.paymentUrl,
            qrCode: result.qrCode,
            recipientsCount: result.recipients.length
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// Afisarea detaliilor unei cereri
const getRequestById = async (req, res) => {
    try {
        const { id } = req.params;

        const paymentRequest = await PaymentRequest.findByPk(id, {
            include: [
                {
                    model: User,
                    as: 'requester',
                    attributes: ['id', 'username']
                },
                {
                    model: PaymentResponse,
                    as: 'responses',
                    include: [
                        {
                            model: User,
                            as: 'requestee',
                            attributes: ['id', 'username']
                        }
                    ]
                }
            ]
        });

        if (!paymentRequest) {
            return res.status(404).json({
                message: 'Payment request not found'
            });
        }

        const data = paymentRequest.toJSON();

        // Requestee-ul vede doar detaliile si propriul raspuns
        if (paymentRequest.requesterId !== req.user.id) {
            return res.status(200).json({
                id: data.id,
                amount: data.amount,
                reason: data.reason,
                requesterId: data.requesterId,
                requester: data.requester,
                createdAt: data.createdAt,
                myResponse: data.responses.find(
                    response => response.requesteeId === req.user.id
                )?.status || null
            });
        }

        const acceptedCount = data.responses.filter(
            response => response.status === 'accepted'
        ).length;

        const declinedCount = data.responses.filter(
            response => response.status === 'declined'
        ).length;

        const pendingCount = data.responses.filter(
            response => response.status === 'pending'
        ).length;

        const total = paymentRequest.amount * acceptedCount;

        const frontendUrl = process.env.FRONTEND_URL ||
            'http://localhost:5173';

        const paymentUrl =
            `${frontendUrl}/pay/${paymentRequest.id}`;

        const qrCode = await QRCode.toDataURL(paymentUrl);

        return res.status(200).json({
            ...data,
            acceptedCount,
            declinedCount,
            pendingCount,
            total,
            paymentUrl,
            qrCode
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// Acceptarea sau refuzarea unei cereri
const respondToRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const requesteeId = req.user.id;

        if (!['accepted', 'declined'].includes(status)) {
            return res.status(400).json({
                message: 'Invalid response data'
            });
        }

        const paymentRequest = await PaymentRequest.findByPk(id);

        if (!paymentRequest) {
            return res.status(404).json({
                message: 'Payment request not found'
            });
        }

        const requestee = await User.findByPk(requesteeId);

        if (!requestee) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        if (paymentRequest.requesterId === requesteeId) {
            return res.status(400).json({
                message: 'You cannot respond to your own request'
            });
        }

        // Pastram posibilitatea de a raspunde prin codul QR
        const [response, created] =
            await PaymentResponse.findOrCreate({
                where: {
                    requestId: id,
                    requesteeId
                },
                defaults: {
                    status
                }
            });

        // Actualizarea unui raspuns pending
        if (!created) {
            const [updatedCount] = await PaymentResponse.update(
                { status },
                {
                    where: {
                        id: response.id,
                        status: 'pending'
                    }
                }
            );

            if (updatedCount === 0) {
                return res.status(409).json({
                    message: 'You have already responded'
                });
            }

            await response.reload();
        }

        // Notificarea creatorului cererii
        const io = req.app.get('io');

        if (io) {
            io.to(`user_${paymentRequest.requesterId}`)
                .emit('paymentResponse', {
                    requestId: paymentRequest.id,
                    requestee: requestee.username,
                    reason: paymentRequest.reason,
                    amount: paymentRequest.amount,
                    status,
                    message: `${requestee.username} ${status} your payment request: ${paymentRequest.reason}`
                });

            // Actualizarea interfetei utilizatorului care a raspuns
            io.to(`user_${requesteeId}`)
                .emit('incomingRequestUpdated', {
                    requestId: paymentRequest.id,
                    status
                });
        }

        // Notificare salvata + push catre creatorul cererii
        await notifySafely(io, paymentRequest.requesterId, {
            type: 'payment_response',
            title: status === 'accepted'
                ? 'Payment request accepted'
                : 'Payment request declined',
            message: `${requestee.username} ${status} your request: ${paymentRequest.reason} (${formatAmount(paymentRequest.amount)})`,
            url: `/requests/${paymentRequest.id}`,
            requestId: paymentRequest.id
        });

        return res.status(created ? 201 : 200).json({
            message: 'Response recorded successfully',
            response
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = {
    createRequest,
    getRequestById,
    respondToRequest
};