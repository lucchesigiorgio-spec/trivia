# Trivia a squadre con buzzer

- `lim.html`: da aprire sulla LIM (QR, domanda, timer, chi preme per primo, punteggi).
- `gioca.html`: la apre ogni corsista dal QR (nickname, squadra, lettere A B C D e buzzer).
- `domande.js`: le domande; `giusta` è l'indice della risposta corretta (0 = A, 1 = B, 2 = C, 3 = D).

Telefoni e LIM si collegano direttamente con PeerJS (librerie in `vendor/`, non nel repository: `npm pack peerjs@1.5.4 qrcode-generator@1.4.4`, licenza MIT; la copia completa sta nel repository pubblico `fov-trivia`): niente account, niente dati salvati.
Serve internet. Le pagine vanno pubblicate su un sito (repository pubblico `fov-trivia` con GitHub Pages).
