const {
    User,
    PaymentRequest,
    PaymentResponse
} = require('../models');

const QRCode = require('qrcode');
const { formatAmount, notifySafely } = require('../utils/notify');

// Limite pentru o cerere de plata
const MAX_AMOUNT = 100000000; // in bani: 1.000.000,00 RON
const MAX_REASON_LENGTH = 200;

// Crearea unei cereri de plata
const createRequest = async (req, res) => {
    try {
        const { amount, reason } = req.body || {};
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

        if (amount > MAX_AMOUNT) {
            return res.status(400).json({
                message: 'The amount can be at most 1,000,000.00 RON'
            });
        }

        if (reason.trim().length > MAX_REASON_LENGTH) {
            return res.status(400).json({
                message: `The reason can have at most ${MAX_REASON_LENGTH} characters`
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

        // Cererea nu se trimite nimanui automat: o vad doar cei care
        // scaneaza codul QR sau deschid linkul (vezi joinRequest)
        const paymentRequest = await PaymentRequest.create({
            amount,
            reason: reason.trim(),
            requesterId
        });

        const paymentUrl = `${frontendUrl}/pay/${paymentRequest.id}`;
        const qrCode = await QRCode.toDataURL(paymentUrl);

        return res.status(201).json({
            message: 'Payment request created successfully',
            paymentRequest,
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

// Deschiderea unei cereri prin codul QR sau link.
// Utilizatorul devine destinatar (status pending): cererea apare la el in
// "Incoming", iar creatorul il vede in lista de raspunsuri.
const joinRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const requesteeId = req.user.id;

        const paymentRequest = await PaymentRequest.findByPk(id);

        if (!paymentRequest) {
            return res.status(404).json({
                message: 'Payment request not found'
            });
        }

        if (paymentRequest.requesterId === requesteeId) {
            return res.status(400).json({
                message: 'You cannot join your own request'
            });
        }

        const requestee = await User.findByPk(requesteeId);

        if (!requestee) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        const [response, created] = await PaymentResponse.findOrCreate({
            where: {
                requestId: id,
                requesteeId
            },
            defaults: {
                status: 'pending'
            }
        });

        // Creatorul vede imediat cine a deschis cererea
        const io = req.app.get('io');

        if (created && io) {
            io.to(`user_${paymentRequest.requesterId}`)
                .emit('requestViewed', {
                    requestId: paymentRequest.id,
                    requestee: requestee.username
                });
        }

        return res.status(created ? 201 : 200).json({
            message: created ? 'Joined payment request' : 'Already joined',
            status: response.status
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
    joinRequest,
    respondToRequest
};