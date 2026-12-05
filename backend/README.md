# TapPay – Backend

API-ul TapPay: Node.js, Express, Sequelize (SQLite), Socket.IO pentru notificări în timp real și QRCode pentru generarea codurilor QR.

## Pornire

```bash
cd backend
npm install
```

Copiază `.env.example` în `.env` și setează un `JWT_SECRET` propriu:

```
PORT=3000
JWT_SECRET=schimba_cu_un_secret_lung_si_aleator
FRONTEND_URL=http://localhost:5173
```

```bash
npm start      # pornește serverul
npm run dev    # pornește serverul și îl repornește la fiecare modificare
```

Serverul rulează la `http://localhost:3000`.

## Documentația API

Cu serverul pornit:

- `http://localhost:3000/api-docs` – documentația interactivă (Swagger UI), din care poți testa rutele
- `http://localhost:3000/api-docs.json` – specificația OpenAPI

Pentru rutele protejate, apasă **Authorize** și lipește tokenul primit de la `POST /api/auth/login`.

## Teste

```bash
npm test
```

Testele folosesc o bază de date SQLite în memorie, deci nu modifică `database.sqlite`. Ele verifică:

- autentificarea (utilizator nou, utilizator existent, date invalide)
- crearea cererilor (UUID, link, cod QR, distribuirea către utilizatori, validări)
- detaliile cererii (ce vede creatorul și ce vede destinatarul, calculul totalului)
- acceptarea și refuzul (inclusiv răspuns dublu, cerere proprie, utilizator nou venit prin QR)
- notificările în timp real trimise prin Socket.IO
- panoul (cererile mele și cererile primite)
- documentația Swagger

## Rute

| Metodă | Rută | Descriere |
|---|---|---|
| POST | `/api/auth/login` | Autentificare doar cu numele (contul se creează automat) |
| POST | `/api/requests` | Creare cerere: `amount` în bani (1 RON = 100), `reason` |
| GET | `/api/requests/me` | Cererile create de mine |
| GET | `/api/requests/incoming` | Cererile primite |
| GET | `/api/requests/:id` | Detaliile unei cereri |
| POST | `/api/requests/:id/respond` | Răspuns: `accepted` sau `declined` |

## Evenimente Socket.IO

Clientul se conectează cu `auth: { token }`.

| Eveniment | Primit de | Când |
|---|---|---|
| `newPaymentRequest` | destinatari | s-a creat o cerere nouă |
| `paymentResponse` | creatorul cererii | cineva a acceptat sau a refuzat |
| `incomingRequestUpdated` | cel care a răspuns | răspunsul lui a fost salvat |
