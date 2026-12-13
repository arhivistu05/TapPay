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
- resetarea parolei: emailul, linkul unic cu expirare, pagina de resetare, delogarea sesiunilor vechi
- limitarea încercărilor repetate pe rutele de autentificare
- răspunsurile de eroare (JSON invalid, rute inexistente) și limitele unei cereri
- notificările: salvarea, livrarea live, Web Push, abonamentele și curățarea celor expirate
- crearea cererilor (UUID, link, cod QR, validări) și faptul că nu ajung la nimeni automat
- deschiderea cererii prin QR sau link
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
| GET | `/api/notifications` | Ultimele notificări și numărul celor necitite |
| POST | `/api/notifications/:id/read` | Marchează o notificare ca citită |
| POST | `/api/notifications/read-all` | Marchează toate notificările ca citite |
| GET | `/api/push/public-key` | Cheia publică VAPID, pentru abonarea browserului la push |
| POST | `/api/push/subscribe` | Salvează abonamentul push al browserului curent |
| POST | `/api/push/unsubscribe` | Șterge abonamentul push (de exemplu la delogare) |
| POST | `/api/push/test` | Trimite o notificare de probă pe toate dispozitivele contului |
| POST | `/api/requests` | Creare cerere: `amount` în bani (1 RON = 100, maximum 1.000.000 RON), `reason` (maximum 200 de caractere). Nu se trimite nimănui automat |
| GET | `/api/requests/me` | Cererile create de mine |
| GET | `/api/requests/incoming` | Cererile primite |
| GET | `/api/requests/:id` | Detaliile unei cereri |
| POST | `/api/requests/:id/join` | Deschiderea cererii prin QR sau link: utilizatorul devine destinatar |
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

## Securitate (aplicația accesibilă de pe internet)

- **Sesiuni după resetare:** după resetarea parolei, tokenurile emise înainte nu mai sunt acceptate, nici de API, nici de Socket.IO, iar conexiunile live ale contului sunt închise. Cine era logat (inclusiv cineva care a furat sesiunea) trebuie să se logheze din nou.
- **Limitarea încercărilor**, per adresă IP (prin tunelul Cloudflare se folosește antetul `CF-Connecting-IP`):

  | Rută | Limită |
  |---|---|
  | `POST /api/auth/login` | 20 de încercări eșuate / 15 min (cele reușite nu se numără) |
  | `POST /api/auth/register` | 30 / oră |
  | `POST /api/auth/forgot-password` | 10 / 15 min (plus maximum un email pe minut pentru același cont) |
  | `POST /api/auth/reset-password` | 20 / 15 min |
  | `GET /api/auth/reset-password/verify` | 60 / 15 min |
  | `POST /api/auth/credentials` | 20 / 15 min |

  Peste limită, răspunsul este `429` cu antetul `Retry-After`. Limitele sunt păstrate în memorie și se resetează la repornirea serverului.
- **Cheia `JWT_SECRET`** trebuie să fie lungă și secretă: cine o cunoaște se poate loga ca orice utilizator. Serverul afișează un avertisment dacă are sub 32 de caractere. `start-global.bat` generează automat o cheie aleatoare în `tools/jwt-secret.txt` (care nu se urcă în GitHub) și o folosește în locul celei din `.env`.

## Cine vede o cerere

O cerere nouă nu ajunge automat la nimeni. Pagina deschisă din codul QR sau din link (`/pay/:id`) apelează `POST /api/requests/:id/join`, iar utilizatorul devine destinatar (status `pending`):

- cererea apare la el în „Incoming”, ca să poată răspunde și mai târziu;
- creatorul îl vede imediat în lista de răspunsuri a cererii (evenimentul `requestViewed`).

Răspunsul (`accepted` sau `declined`) poate fi dat o singură dată.

## Notificări

Când cineva acceptă sau refuză o cerere, serverul trimite o notificare pe trei căi (`utils/notify.js`):

1. **Salvată în baza de date** (tabelul `Notifications`): apare în clopoțelul din aplicație, inclusiv dacă utilizatorul nu era conectat atunci.
2. **În timp real, prin Socket.IO** (evenimentul `notification`): apare pe orice pagină a aplicației deschise.
3. **Notificare de sistem prin Web Push** (biblioteca `web-push`): apare pe telefon sau calculator chiar dacă aplicația e închisă, după ce utilizatorul apasă „Turn on notifications” și permite notificările.

Detalii despre Web Push:

- Cheile VAPID se generează automat la prima pornire în `backend/.vapid-keys.json`, care nu se urcă în GitHub. Opțional, le poți seta în `.env` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- Serverul trimite notificări doar către serviciile de push ale browserelor (Google, Mozilla, Microsoft, Apple), ca să nu poată fi folosit pentru a apela alte adrese.
- Abonamentele expirate (permisiune retrasă, browser dezinstalat) se șterg automat.
- Web Push cere o adresă `https` sau `localhost`. De pe telefon, pornește aplicația cu `start-global.bat`.
- Pe iPhone (iOS 16.4 sau mai nou), notificările merg doar după ce TapPay e adăugat pe ecranul principal (Share → Add to Home Screen) și deschis de acolo.

## Evenimente Socket.IO

Clientul se conectează cu `auth: { token }`.

| Eveniment | Primit de | Când |
|---|---|---|
| `requestViewed` | creatorul cererii | cineva a deschis cererea (QR sau link) |
| `paymentResponse` | creatorul cererii | cineva a acceptat sau a refuzat |
| `incomingRequestUpdated` | cel care a răspuns | răspunsul lui a fost salvat |
| `notification` | destinatarul notificării | orice notificare nouă (de exemplu, răspuns la cererea ta) |
