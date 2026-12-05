// Documentatia OpenAPI a rutelor TapPay.
// Este citita de swagger-jsdoc (vezi docs/swagger.js), asa ca rutele
// existente raman neschimbate.

/**
 * @openapi
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *   schemas:
 *     Error:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *     User:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         username:
 *           type: string
 *           example: ana
 *     PaymentRequest:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         amount:
 *           type: integer
 *           description: Suma in bani (1 RON = 100)
 *           example: 2500
 *         reason:
 *           type: string
 *           example: Cinema
 *         requesterId:
 *           type: integer
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     PaymentResponse:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         requestId:
 *           type: string
 *           format: uuid
 *         requesteeId:
 *           type: integer
 *         status:
 *           type: string
 *           enum: [pending, accepted, declined]
 *         requestee:
 *           $ref: '#/components/schemas/User'
 */

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Autentificare doar cu numele de utilizator
 *     description: Daca utilizatorul nu exista, este creat (raspuns 201).
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username]
 *             properties:
 *               username:
 *                 type: string
 *                 example: ana
 *     responses:
 *       200:
 *         description: Utilizator existent, autentificat
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *                 token:
 *                   type: string
 *       201:
 *         description: Utilizator nou creat si autentificat
 *       400:
 *         description: Lipseste numele de utilizator
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @openapi
 * /api/requests:
 *   post:
 *     tags: [Payment requests]
 *     summary: Creeaza o cerere de plata si genereaza codul QR
 *     description: >
 *       Cererea este trimisa tuturor celorlalti utilizatori (status pending),
 *       care primesc evenimentul Socket.IO `newPaymentRequest`.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount, reason]
 *             properties:
 *               amount:
 *                 type: integer
 *                 minimum: 1
 *                 description: Suma in bani (1 RON = 100)
 *                 example: 2500
 *               reason:
 *                 type: string
 *                 example: Cinema
 *     responses:
 *       201:
 *         description: Cerere creata
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 paymentRequest:
 *                   $ref: '#/components/schemas/PaymentRequest'
 *                 paymentUrl:
 *                   type: string
 *                   example: http://localhost:5173/pay/1f0c...
 *                 qrCode:
 *                   type: string
 *                   description: Imagine PNG ca data URL
 *                 recipientsCount:
 *                   type: integer
 *       400:
 *         description: Date invalide
 *       401:
 *         description: Token lipsa sau invalid
 */

/**
 * @openapi
 * /api/requests/me:
 *   get:
 *     tags: [Payment requests]
 *     summary: Cererile create de utilizatorul autentificat
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista cererilor, cu numarul de raspunsuri si totalul
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 requests:
 *                   type: array
 *                   items:
 *                     allOf:
 *                       - $ref: '#/components/schemas/PaymentRequest'
 *                       - type: object
 *                         properties:
 *                           acceptedCount:
 *                             type: integer
 *                           declinedCount:
 *                             type: integer
 *                           pendingCount:
 *                             type: integer
 *                           total:
 *                             type: integer
 *                 totalRequests:
 *                   type: integer
 *                 totalAccepted:
 *                   type: integer
 *       401:
 *         description: Token lipsa sau invalid
 */

/**
 * @openapi
 * /api/requests/incoming:
 *   get:
 *     tags: [Payment requests]
 *     summary: Cererile primite de utilizatorul autentificat
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista cererilor primite si statusul raspunsului meu
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 incomingRequests:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       responseId:
 *                         type: integer
 *                       amount:
 *                         type: integer
 *                       reason:
 *                         type: string
 *                       requester:
 *                         $ref: '#/components/schemas/User'
 *                       status:
 *                         type: string
 *                         enum: [pending, accepted, declined]
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                 totalIncoming:
 *                   type: integer
 *                 pendingCount:
 *                   type: integer
 *                 acceptedCount:
 *                   type: integer
 *                 declinedCount:
 *                   type: integer
 *       401:
 *         description: Token lipsa sau invalid
 */

/**
 * @openapi
 * /api/requests/{id}:
 *   get:
 *     tags: [Payment requests]
 *     summary: Detaliile unei cereri
 *     description: >
 *       Creatorul cererii primeste toate raspunsurile, totalul si codul QR.
 *       Ceilalti utilizatori primesc doar detaliile si campul `myResponse`.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Detaliile cererii
 *       401:
 *         description: Token lipsa sau invalid
 *       404:
 *         description: Cererea nu exista
 */

/**
 * @openapi
 * /api/requests/{id}/respond:
 *   post:
 *     tags: [Payment requests]
 *     summary: Accepta sau refuza o cerere
 *     description: >
 *       Creatorul cererii primeste evenimentul Socket.IO `paymentResponse`.
 *       Un utilizator poate raspunde o singura data.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [accepted, declined]
 *     responses:
 *       200:
 *         description: Raspuns inregistrat (utilizatorul era deja in lista)
 *       201:
 *         description: Raspuns inregistrat (utilizator nou, ajuns prin QR)
 *       400:
 *         description: Status invalid sau cerere proprie
 *       401:
 *         description: Token lipsa sau invalid
 *       404:
 *         description: Cererea nu exista
 *       409:
 *         description: Utilizatorul a raspuns deja
 */
