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

- autentificarea doar cu username (utilizator nou, utilizator existent, date invalide)
- înregistrarea și logarea cu email și parolă, inclusiv adăugarea unei parole la un cont vechi
- migrarea bazei de date vechi
- resetarea parolei: emailul, linkul unic cu expirare, pagina de resetare
- crearea cererilor (UUID, link, cod QR, distribuirea către utilizatori, validări)
- detaliile cererii (ce vede creatorul și ce vede destinatarul, calculul totalului)
- acceptarea și refuzul (inclusiv răspuns dublu, cerere proprie, utilizator nou venit prin QR)
- notificările în timp real trimise prin Socket.IO
- panoul (cererile mele și cererile primite)
- documentația Swagger

## Rute

| Metodă | Rută | Descriere |
|---|---|---|
| POST | `/api/auth/register` | Cont nou cu `username`, `email` și `password` |
| POST | `/api/auth/login` | Logare cu `email` + `password`, sau doar cu `username` (cont fără parolă) |
| POST | `/api/auth/credentials` | Un cont vechi, fără parolă, își adaugă email și parolă (cere token) |
| POST | `/api/auth/forgot-password` | Trimite pe email un link de resetare a parolei |
| GET | `/api/auth/reset-password/verify` | Verifică dacă un link de resetare mai e valabil |
| POST | `/api/auth/reset-password` | Setează parola nouă cu tokenul din email |
| GET | `/reset-password?token=...` | Pagina din email, unde utilizatorul își alege parola nouă |
| POST | `/api/requests` | Creare cerere: `amount` în bani (1 RON = 100), `reason` |
| GET | `/api/requests/me` | Cererile create de mine |
| GET | `/api/requests/incoming` | Cererile primite |
| GET | `/api/requests/:id` | Detaliile unei cereri |
| POST | `/api/requests/:id/respond` | Răspuns: `accepted` sau `declined` |

## Autentificare

Există două moduri de logare, ambele la `POST /api/auth/login`:

- **Email și parolă:** `{ "email": "ana@example.com", "password": "parola-sigura-123" }`. Contul se creează cu `POST /api/auth/register`.
- **Doar username:** `{ "username": "ana" }`, modul inițial, păstrat pentru frontendul actual. Funcționează doar pentru conturile fără parolă.

Reguli:

- Parola are între 8 și 128 de caractere și este salvată doar ca hash (scrypt, din Node.js), niciodată în clar.
- Emailul nu ține cont de majuscule și este unic.
- După ce un cont are parolă, nu mai poate fi accesat doar cu username.
- La email sau parolă greșite, mesajul e același, ca să nu se poată afla ce emailuri există.

La pornire, serverul adaugă automat coloanele `email` și `passwordHash` în bazele de date mai vechi. Utilizatorii existenți se păstrează.

## Resetarea parolei (Forgot password)

1. Utilizatorul trimite emailul la `POST /api/auth/forgot-password`.
2. Dacă există un cont cu acel email, primește un link: `http://localhost:3000/reset-password?token=...`.
3. Linkul deschide o pagină servită de backend, unde își alege parola nouă.

Reguli:

- Linkul e valabil 60 de minute și poate fi folosit o singură dată.
- O cerere nouă anulează linkul anterior, iar pentru același cont se trimite cel mult un email pe minut.
- În baza de date se salvează doar hash-ul tokenului, nu tokenul din email.
- Răspunsul e același și când emailul nu există, ca să nu se poată afla ce adrese au cont.

### Configurarea emailului

Completează variabilele `SMTP_*` din `.env` (vezi `.env.example`). Pentru Gmail ai nevoie de verificarea în doi pași activă și de o „parolă de aplicație” (Cont Google → Securitate → Parole pentru aplicații), pe care o pui în `SMTP_PASS`.

Fără `SMTP_HOST`, emailul nu se trimite, dar linkul de resetare apare în consola serverului, ca să poți testa local.

Dacă frontendul va avea propria pagină de resetare, setează `RESET_PASSWORD_URL` (de exemplu `http://localhost:5173/reset-password`). Pagina primește `token` în URL și trimite `{ token, password }` la `POST /api/auth/reset-password`.

## Evenimente Socket.IO

Clientul se conectează cu `auth: { token }`.

| Eveniment | Primit de | Când |
|---|---|---|
| `newPaymentRequest` | destinatari | s-a creat o cerere nouă |
| `paymentResponse` | creatorul cererii | cineva a acceptat sau a refuzat |
| `incomingRequestUpdated` | cel care a răspuns | răspunsul lui a fost salvat |
