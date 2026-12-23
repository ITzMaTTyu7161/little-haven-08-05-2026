# Registro versioni Little Haven

## 0.2 — 2026-12-23

- Corretto il caricamento del terreno zappato 3D: le celle senza `expires` (la forma
  corrente e quella persistita dalle versioni nuove) non vengono più scartate.
- Aggiornati i test offgrid degli animali: quelli fuori dalla griglia 2D devono restare
  soltanto in `offgrid`, senza copie visibili o collisioni, e tornare alle coordinate
  originali in 3D.
- Incrementata la cache PWA per distribuire i file aggiornati ai client esistenti senza
  toccare i salvataggi.
- Funzioni coinvolte: `sanitizeState` 3D, harness X1 in `part04.js` e cache del service
  worker.
- Test: harness automatico isolato `?test&view=2d` e `?test&view=3d`; controllo sintassi
  JavaScript e `git diff --check`.
- Problemi ancora da verificare: roadmap complessiva non completata; dispositivi reali
  iOS/Android e deployment Netlify vanno verificati separatamente.
