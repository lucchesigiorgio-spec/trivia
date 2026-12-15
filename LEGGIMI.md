# Trivia a squadre con buzzer

- `lim.html`: da aprire sulla LIM (QR, domanda, timer, chi preme per primo, punteggi). `?stanza=ata` dà un link fisso.
- `gioca.html`: la apre ogni corsista dal QR (nickname, squadra, lettere A B C D e buzzer).
- `domande.js`: le domande; `giusta` è l'indice della risposta corretta (0 = A, 1 = B, 2 = C, 3 = D).
- `config.js`: indirizzo del database Firebase (Realtime Database, regione europe-west1).
- `rete.js`: collegamento al database con le sole API REST.

**Come si collegano.** Telefoni e LIM non si parlano direttamente (era il motivo per cui il 1/12 entravano in pochi):
scrivono e leggono da un database Firebase sulla normale porta HTTPS. I telefoni ricevono gli aggiornamenti in diretta
(EventSource) e, se la rete non lo permette, li chiedono ogni secondo (modalità leggera). Vince il buzz con l'orario
del server più basso.

**Telefoni vecchi.** La pagina del telefono è in JavaScript ES5, senza librerie né font da scaricare e senza CSS moderno
(niente grid, variabili o `min()`): va su iPhone 5s/6 (iOS 9+) e Android 5+.

**Dati.** Solo nickname, squadra e lettera scelta. Il tasto «Nuova partita» (o «Fine: cancella i dati») svuota la stanza.
Regole del database: `{ "rules": { "stanze": { "$s": { ".read": true, ".write": true } } } }`.

Se la LIM viene ricaricata a partita in corso, riparte dalla stessa domanda con giocatori e punti.
QR: `vendor/qrcode.js` (qrcode-generator 1.4.4, MIT).
