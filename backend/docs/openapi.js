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
 *     Notification:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         type:
 *           type: string
 *           enum: [new_request, payment_response, test]
 *         title:
 *           type: string
 *           example: Payment request accepted
 *         message:
 *           type: string
 *           example: 'bogdan accepted your request: Pizza (25.00 RON)'
 *         url:
 *           type: string
 *           description: Pagina din aplicatie deschisa la click
 *           example: /requests/1f0c...
 *         requestId:
 *           type: string
 *           format: uuid
 *           nullable: true
 *         readAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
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
 * /api/auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Cere un link de resetare a parolei pe email
 *     description: >
 *       Daca exista un cont cu acest email, se trimite un link de resetare
 *       valabil 60 de minute. Raspunsul este acelasi si cand emailul nu exista,
 *       ca sa nu se poata afla ce adrese au cont. Pentru acelasi cont se
 *       trimite cel mult un email pe minut. Fara SMTP configurat, linkul este
 *       afisat in consola serverului (doar in dezvoltare).
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: ana@example.com
 *     responses:
 *       200:
 *         description: Cerere primita (mesaj generic)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       400:
 *         description: Email invalid
 */

/**
 * @openapi
 * /api/auth/reset-password/verify:
 *   get:
 *     tags: [Auth]
 *     summary: Verifica daca un link de resetare mai este valabil
 *     parameters:
 *       - in: query
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Rezultatul verificarii
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 valid:
 *                   type: boolean
 */

/**
 * @openapi
 * /api/auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Seteaza parola noua folosind tokenul din email
 *     description: >
 *       Tokenul poate fi folosit o singura data. Dupa resetare, toate
 *       celelalte linkuri de resetare ale contului devin invalide.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token:
 *                 type: string
 *                 description: Valoarea parametrului token din linkul primit pe email
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 maxLength: 128
 *     responses:
 *       200:
 *         description: Parola a fost schimbata
 *       400:
 *         description: Link invalid, folosit sau expirat, ori parola invalida
 */

/**
 * @openapi
 * /api/requests:
 *   post:
 *     tags: [Payment requests]
 *     summary: Creeaza o cerere de plata si genereaza codul QR
 *     description: >
 *       Cererea nu este trimisa nimanui automat. O vad doar cei care scaneaza
 *       codul QR sau deschid linkul (vezi `POST /api/requests/{id}/join`).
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
 *                 maximum: 100000000
 *                 description: Suma in bani (1 RON = 100), maximum 1.000.000,00 RON
 *                 example: 2500
 *               reason:
 *                 type: string
 *                 maxLength: 200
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
 * /api/requests/{id}/join:
 *   post:
 *     tags: [Payment requests]
 *     summary: Deschide o cerere primita prin codul QR sau link
 *     description: >
 *       Utilizatorul devine destinatar (status pending): cererea apare la el
 *       in `GET /api/requests/incoming`, iar creatorul il vede in lista de
 *       raspunsuri si primeste evenimentul Socket.IO `requestViewed`.
 *       Apelat automat de pagina de raspuns (`/pay/:id`).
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
 *         description: Cererea era deja deschisa; `status` = raspunsul curent
 *       201:
 *         description: Utilizatorul a devenit destinatar (status pending)
 *       400:
 *         description: Creatorul nu isi poate deschide propria cerere ca destinatar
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

/**
 * @openapi
 * /api/notifications:
 *   get:
 *     tags: [Notifications]
 *     summary: Ultimele notificari ale utilizatorului si numarul celor necitite
 *     description: >
 *       Notificarile noi sosesc si in timp real, prin evenimentul Socket.IO
 *       `notification`, si ca notificari de sistem prin Web Push.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *     responses:
 *       200:
 *         description: Lista notificarilor
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 notifications:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Notification'
 *                 unreadCount:
 *                   type: integer
 *       401:
 *         description: Token lipsa sau invalid
 */

/**
 * @openapi
 * /api/notifications/read-all:
 *   post:
 *     tags: [Notifications]
 *     summary: Marcheaza toate notificarile ca citite
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Numarul notificarilor marcate
 */

/**
 * @openapi
 * /api/notifications/{id}/read:
 *   post:
 *     tags: [Notifications]
 *     summary: Marcheaza o notificare ca citita
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Notificarea actualizata
 *       404:
 *         description: Notificarea nu exista sau apartine altui utilizator
 */

/**
 * @openapi
 * /api/push/public-key:
 *   get:
 *     tags: [Notifications]
 *     summary: Cheia publica VAPID, necesara browserului pentru abonarea la push
 *     responses:
 *       200:
 *         description: Cheia publica
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 publicKey:
 *                   type: string
 */

/**
 * @openapi
 * /api/push/subscribe:
 *   post:
 *     tags: [Notifications]
 *     summary: Salveaza abonamentul Web Push al browserului curent
 *     description: >
 *       Abonamentul vine din `PushManager.subscribe()` in browser. Sunt
 *       acceptate doar serviciile de push ale browserelor (Google, Mozilla,
 *       Microsoft, Apple).
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [subscription]
 *             properties:
 *               subscription:
 *                 type: object
 *                 properties:
 *                   endpoint:
 *                     type: string
 *                   keys:
 *                     type: object
 *                     properties:
 *                       p256dh:
 *                         type: string
 *                       auth:
 *                         type: string
 *     responses:
 *       200:
 *         description: Abonament existent, actualizat
 *       201:
 *         description: Abonament nou salvat
 *       400:
 *         description: Abonament invalid
 */

/**
 * @openapi
 * /api/push/unsubscribe:
 *   post:
 *     tags: [Notifications]
 *     summary: Sterge abonamentul Web Push (de exemplu la delogare)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [endpoint]
 *             properties:
 *               endpoint:
 *                 type: string
 *     responses:
 *       200:
 *         description: Numarul abonamentelor sterse
 */

/**
 * @openapi
 * /api/push/test:
 *   post:
 *     tags: [Notifications]
 *     summary: Trimite o notificare de proba catre utilizatorul curent
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Notificare trimisa; `devices` = numarul de dispozitive abonate
 */
