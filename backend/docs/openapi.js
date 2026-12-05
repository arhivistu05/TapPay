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
 *         email:
 *           type: string
 *           format: email
 *           nullable: true
 *           example: ana@example.com
 *     AuthResult:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *         user:
 *           $ref: '#/components/schemas/User'
 *         token:
 *           type: string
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
 *     summary: Autentificare cu email si parola, sau doar cu username
 *     description: >
 *       Cu `{ email, password }` se verifica parola contului.
 *       Cu `{ username }` functioneaza logarea simpla: daca utilizatorul
 *       nu exista, este creat (raspuns 201). Conturile care au parola
 *       nu mai pot fi accesate doar cu username (raspuns 401).
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - type: object
 *                 title: Email si parola
 *                 required: [email, password]
 *                 properties:
 *                   email:
 *                     type: string
 *                     format: email
 *                     example: ana@example.com
 *                   password:
 *                     type: string
 *                     format: password
 *                     example: parola-sigura-123
 *               - type: object
 *                 title: Doar username
 *                 required: [username]
 *                 properties:
 *                   username:
 *                     type: string
 *                     example: ana
 *     responses:
 *       200:
 *         description: Autentificat
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResult'
 *       201:
 *         description: Utilizator nou creat si autentificat (doar username)
 *       400:
 *         description: Date lipsa sau invalide
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Email sau parola gresite, ori contul cere parola
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Creeaza un cont cu username, email si parola
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, email, password]
 *             properties:
 *               username:
 *                 type: string
 *                 maxLength: 50
 *                 example: ana
 *               email:
 *                 type: string
 *                 format: email
 *                 example: ana@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 maxLength: 128
 *                 example: parola-sigura-123
 *     responses:
 *       201:
 *         description: Cont creat; raspunsul contine si tokenul
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResult'
 *       400:
 *         description: Date invalide (email gresit, parola prea scurta etc.)
 *       409:
 *         description: Username sau email deja folosit
 */

/**
 * @openapi
 * /api/auth/credentials:
 *   post:
 *     tags: [Auth]
 *     summary: Adauga email si parola la un cont creat doar cu username
 *     description: >
 *       Dupa acest pas, contul nu mai poate fi accesat doar cu username,
 *       ci numai cu email si parola.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 maxLength: 128
 *     responses:
 *       200:
 *         description: Email si parola salvate
 *       400:
 *         description: Date invalide
 *       401:
 *         description: Token lipsa sau invalid
 *       409:
 *         description: Contul are deja parola sau emailul este folosit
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
