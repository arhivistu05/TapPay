# TapPay
TapPay este o aplicație web în care un utilizator creează o cerere de plată în RON și o distribuie prin link sau cod QR. Ceilalți o acceptă sau o refuză, iar răspunsurile apar în timp real. Folosește React și Vite pentru interfață, Node.js, Express și Socket.IO pentru server și SQLite pentru date. Nu procesează bani reali.

## Acces de oriunde, inclusiv de pe telefon (Cloudflare Tunnel)

Dublu-clic pe `start-global.bat` din folderul principal (Windows). Scriptul:

1. descarcă la prima rulare `cloudflared`, programul oficial Cloudflare, în folderul `tools/`;
2. pornește un tunel Cloudflare gratuit, fără cont, și primește o adresă publică `https://....trycloudflare.com`;
3. pornește backendul și frontendul, setând adresa publică pentru codurile QR și pentru linkurile de resetare din email;
4. afișează adresa și un cod QR, pe care îl scanezi cu telefonul ca să deschizi aplicația.

Cererile de plată create astfel au coduri QR care merg de pe orice telefon: prietenul scanează codul cu camera și ajunge direct la pagina de acceptare sau refuz.

Ca să oprești totul, apasă Enter în fereastra scriptului.

De știut:

- Aplicația e accesibilă doar cât timp scriptul rulează pe calculator.
- Adresa publică se schimbă la fiecare pornire, deci codurile QR create la o pornire anterioară nu mai funcționează.
- La prima pornire, scriptul generează o cheie secretă aleatoare pentru autentificare (`tools/jwt-secret.txt`), pentru că cea din `backend/.env` este publică în GitHub. Cheia rămâne doar pe calculatorul tău.
- Rutele de autentificare limitează încercările repetate (detalii în `backend/README.md`).
- Frontendul trimite cererile către backend prin serverul Vite (`/api`, `/socket.io`, `/reset-password`; vezi `frontend/vite.config.js`), așa că aplicația folosește o singură adresă.

## Notificări

- **În aplicație:** notificările noi apar pe orice pagină, iar clopoțelul de pe Dashboard păstrează lista lor și numărul celor necitite.
- **Pe telefon și calculator:** apasă „Turn on notifications” (pe Dashboard sau în clopoțel) și permite notificările. Vei fi anunțat când cineva îți răspunde la o cerere, chiar dacă TapPay e închis. Cu „Send a test” verifici că merg.
- **Pe iPhone:** deschide TapPay în Safari, apasă Share → Add to Home Screen, apoi deschide aplicația de pe ecranul principal și activează notificările.

Notificările de pe telefon cer o adresă `https`, deci aplicația trebuie pornită cu `start-global.bat`.
