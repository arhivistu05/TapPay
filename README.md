# TapPay

TapPay este o aplicație web pentru cereri de plată între prieteni, după modelul Tikkie. Creezi o cerere (sumă și motiv) și primești un cod QR. Prietenii care scanează codul o acceptă sau o refuză, iar tu ești anunțat imediat. Aplicația nu procesează bani reali.

## Funcționalități

**Cerințele proiectului**

- **Cerere de plată** cu identificator UUID, sumă, motiv, data creării, autor, lista celor care au acceptat sau refuzat și total.
- **Cod QR** generat de API, care duce direct la pagina de răspuns pentru cererea respectivă (`/pay/:id`).
- **Interfața de creare:** sumă, motiv, buton de trimitere și imaginea codului QR.
- **Interfața creatorului:** detaliile cererii, lista răspunsurilor cu status și totalul (suma × numărul de acceptări).
- **Interfața destinatarului:** detaliile cererii (sumă, motiv, cine a creat-o) și butoanele Accept / Decline.
- **Notificare push** către creator la fiecare răspuns (biblioteca `web-push`), plus notificări în timp real în aplicație (Socket.IO).

**În plus**

- Cererea ajunge doar la cine scanează codul QR sau deschide linkul.
- Autentificare cu email și parolă (sau doar cu username, pentru conturi rapide), resetarea parolei prin email, protejarea ulterioară a unui cont creat doar cu username.
- Clopoțel cu istoricul notificărilor și notificări de sistem pe telefon și calculator, chiar cu aplicația închisă.
- Acces de oriunde, inclusiv de pe telefon, printr-un tunel Cloudflare gratuit.
- Securitate: parole salvate doar ca hash (scrypt), limitarea încercărilor repetate, delogarea sesiunilor vechi după resetarea parolei.
- Documentație API interactivă (Swagger) și 132 de teste automate.

## Tehnologii

| Parte | Tehnologii |
|---|---|
| Frontend | React 19, Vite, React Router, Axios, Socket.IO Client, Service Worker (Web Push) |
| Backend (API) | Node.js, Express 5, Socket.IO, JWT, QRCode, web-push, Nodemailer |
| Bază de date | SQLite, prin Sequelize |
| Teste și calitate | Jest, Supertest, ESLint |
| Acces global | Cloudflare Tunnel (`cloudflared`) |

## Structura proiectului

```
backend/
  config/         baza de date și migrările automate
  controllers/    logica API (cereri, autentificare, resetare parolă, notificări)
  middleware/     verificarea sesiunii, răspunsuri de eroare
  models/         User, PaymentRequest, PaymentResponse, Notification,
                  PushSubscription, PasswordResetToken
  routes/         rutele API și pagina de resetare a parolei
  utils/          parole, email, push, limitarea încercărilor
  docs/           documentația Swagger
  tests/          testele automate
  server.js       pornirea serverului și Socket.IO
frontend/
  src/pages/          paginile aplicației
  src/notifications/  notificări (toast, clopoțel, push)
  src/components/     componente comune
  public/sw.js        service worker-ul pentru notificările push
start-global.bat      pornire cu acces de oriunde (Cloudflare Tunnel)
```

## Pornire locală

Ai nevoie de [Node.js](https://nodejs.org) (versiunea LTS) și Git.

**Backend** (într-un terminal):

```bash
cd backend
npm install
npm start
```

API-ul pornește la `http://localhost:3000`. Setările sunt în `backend/.env` (model: `backend/.env.example`).

**Frontend** (în alt terminal):

```bash
cd frontend
npm install
npm run dev
```

Aplicația se deschide la `http://localhost:5173`. Frontendul trimite cererile către backend prin serverul Vite, deci nu e nevoie de altă configurare.

Pe Windows, dacă PowerShell blochează comanda `npm`, folosește `npm.cmd` (de exemplu `npm.cmd start`).

## Configurare (`backend/.env`)

| Variabilă | Rol |
|---|---|
| `PORT` | Portul API-ului (implicit 3000) |
| `JWT_SECRET` | Cheia care semnează sesiunile. Trebuie să fie lungă și secretă (`start-global.bat` generează una automat) |
| `FRONTEND_URL` | Adresa frontendului, folosită în codurile QR |
| `PUBLIC_URL_FILE` | Opțional: fișierul din care se citește adresa publică la fiecare cod QR (`start-global.bat` folosește `tools/tappay-url.txt`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Trimiterea emailurilor de resetare. Fără ele, linkul apare în consola serverului |
| `RESET_PASSWORD_URL` | Opțional: pagina la care duce linkul din email |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Opțional: cheile pentru notificările push. Altfel se generează automat |

## Teste și calitate

```bash
cd backend
npm test          # 132 de teste automate (API, autentificare, notificări, push, securitate)

cd frontend
npm run lint      # verificarea codului cu ESLint
npm run build     # construcția de producție
```

## Documentația API

Cu backendul pornit, documentația interactivă e la `http://localhost:3000/api-docs`. Acolo poți testa direct fiecare rută, iar detaliile sunt în `backend/README.md`.

| Rută | Descriere |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Cont nou, logare (email + parolă sau doar username) |
| `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | Resetarea parolei prin email |
| `POST /api/requests` | Cerere nouă: întoarce linkul și codul QR |
| `GET /api/requests/:id` | Detaliile unei cereri |
| `POST /api/requests/:id/join` | Deschiderea cererii prin QR sau link |
| `POST /api/requests/:id/respond` | Acceptare sau refuz |
| `GET /api/requests/me`, `GET /api/requests/incoming` | Cererile mele și cererile primite |
| `GET /api/notifications`, `POST /api/push/subscribe` | Notificări și abonare la push |

## Acces de oriunde, inclusiv de pe telefon (Cloudflare Tunnel)

Dublu-clic pe `start-global.bat` din folderul principal (Windows). Scriptul:

1. descarcă la prima rulare `cloudflared`, programul oficial Cloudflare, în folderul `tools/`;
2. pornește un tunel Cloudflare gratuit, fără cont, și primește o adresă publică `https://....trycloudflare.com`. Dacă Cloudflare nu publică adresa în DNS (se întâmplă uneori la tunelurile gratuite), încearcă încă o dată, apoi folosește rezerva gratuită [localhost.run](https://localhost.run), prin SSH-ul inclus în Windows, cu o adresă `https://....lhr.life`;
3. pornește backendul și frontendul; adresa publică, folosită în codurile QR și în linkurile de resetare din email, este scrisă în `tools/tappay-url.txt`, iar serverul o citește la fiecare cerere;
4. afișează adresa și un cod QR, pe care îl scanezi cu telefonul ca să deschizi aplicația;
5. verifică tunelul la fiecare 30 de secunde și, dacă a căzut sau adresa nu mai există în DNS, pornește un tunel nou și afișează noua adresă. Dacă localhost.run schimbă adresa între timp, scriptul o preia singur. Codurile QR, inclusiv cele ale cererilor create înainte, folosesc imediat adresa nouă.

Cererile de plată create astfel au coduri QR care merg de pe orice telefon: prietenul scanează codul cu camera și ajunge direct la pagina de acceptare sau refuz.

Ca să oprești totul, apasă Enter în fereastra scriptului.

De știut:

- Aplicația e accesibilă doar cât timp fereastra scriptului este deschisă (o poți minimiza). Dacă o închizi cu X, tunelul se oprește.
- Adresa publică se schimbă la fiecare pornire. Un cod QR deja scanat sau trimis cu adresa veche nu mai funcționează, dar pagina cererii din aplicație arată mereu codul QR cu adresa actuală.
- Dacă aplicația e pornită fără `start-global.bat`, codurile QR duc la `localhost` și merg doar pe calculator; aplicația afișează atunci un avertisment sub cod.
- La prima pornire, scriptul generează o cheie secretă aleatoare pentru autentificare (`tools/jwt-secret.txt`), pentru că cea din `backend/.env` este publică în GitHub. Cheia rămâne doar pe calculatorul tău.
- Rutele de autentificare limitează încercările repetate (detalii în `backend/README.md`).
- Frontendul trimite cererile către backend prin serverul Vite (`/api`, `/socket.io`, `/reset-password`; vezi `frontend/vite.config.js`), așa că aplicația folosește o singură adresă.

## Notificări

- **În aplicație:** notificările noi apar pe orice pagină, iar clopoțelul de pe Dashboard păstrează lista lor și numărul celor necitite.
- **Pe telefon și calculator:** apasă „Turn on notifications” (pe Dashboard sau în clopoțel) și permite notificările. Vei fi anunțat când cineva îți răspunde la o cerere, chiar dacă TapPay e închis. Cu „Send a test” verifici că merg.
- **Pe iPhone:** deschide TapPay în Safari, apasă Share → Add to Home Screen, apoi deschide aplicația de pe ecranul principal și activează notificările.

Notificările de pe telefon cer o adresă `https`, deci aplicația trebuie pornită cu `start-global.bat`.
