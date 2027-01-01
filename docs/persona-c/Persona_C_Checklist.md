# NotRigged — Persona C: checklist completa

**Ruolo:** Interfaccia, prova in classe, video, immagini.
**File di tua responsabilità:** `public/index.html`, `public/style.css`, `public/app.js`
(+ `public/core.js` condiviso con B, `server.mjs` locale in attesa del server definitivo di A).

## Stato: completato in questo pacchetto

- [x] **Interfaccia completa** — home, creazione giro, scheda di voto (Voglio / OK / Non posso),
      calendario, "Perché io?", verifica sul dispositivo, pulsante "Prova a truccarlo" (demo),
      download della prova, pannello rappresentante con link privati.
- [x] **Parte 5 della Guida C** — dizionario `TR` sopra `results()` in `app.js`: le 7 etichette
      di verifica in italiano quando si apre con `?lang=it`. In `check` sostituito
      `c.label))` con `IT ? TR[c.label] : c.label))` (con fallback alla stringa originale).
- [x] **Passo facoltativo della Parte 5** — tradotte in italiano anche le frasi di "Perché io?"
      (funzione `trWhy` in `app.js`).
- [x] **Responsive** — nessun scorrimento orizzontale su telefono (layout fluido, `overflow-x: hidden`,
      pulsanti a tutta larghezza sotto i 480px).
- [x] **Tastiera** — tutti i controlli sono `<button>`/`<input>` nativi raggiungibili con Tab,
      `:focus-visible` con bordo arancione ben visibile, `aria-pressed` sui pulsanti di voto.
- [x] **Tema chiaro/scuro** — variabili CSS legate a `prefers-color-scheme`.
- [x] **Sicurezza XSS** — l'helper `h()` inserisce solo testo (`textContent`), mai HTML.
- [x] **Server locale** — `server.mjs` con la stessa API attesa da A
      (`POST /api/rounds`, `GET /api/rounds/:id`, `PUT .../ballot`, `POST .../close`):
      sigillo SHA-256 pubblicato prima del voto, segreto rivelato alla chiusura.
- [x] **Test** — `npm test`: 5 test verdi (mai date impossibili, meno turni prima,
      verifica onesta tutta verde, calendario truccato segnalato, sigillo falso segnalato).
- [x] **Cinque immagini 3:2** per la galleria — cartella `test-assets/`:
      copertina con slogan, voto, calendario, MANOMESSO, schema di funzionamento.
- [x] **Copione video** con tempi e voce in inglese — `docs/Copione_video.md`.
- [x] **Scheda prova in classe** con permesso, domande e tabella di raccolta —
      `docs/Prova_in_classe.md`.

## Da fare tu, sul tuo computer (non delegabile)

1. Account GitHub → manda il nome utente ad A e accetta l'invito al repository `notrigged`.
2. Installa GitHub Desktop, Node.js LTS, VS Code, OBS Studio. Riavvia.
3. Clona il repo, copia questi file in `public/` (e `server.mjs`, `test/` se A non ha ancora
   caricato le sue versioni), commit «Web interface» → Push. Se chiede, prima Pull.
4. Quando A e B hanno caricato: Fetch → Pull, poi `npm install`, `npm run db:local`, `npm run dev`,
   apri `http://localhost:8787`.
5. **Prove obbligatorie da annotare** (Guida C, Parte 4):
   - telefono via F12 → icona telefono: nessuno scorrimento orizzontale;
   - solo tastiera: Tab e Invio;
   - tema chiaro e scuro;
   - F12 → Lighthouse → Accessibility → Analyze: correggi e **annota il punteggio vero**;
   - link `?lang=en` e `?lang=it`.
6. **Prova in classe (7–11 gennaio)** seguendo `docs/Prova_in_classe.md`. Non inventare numeri:
   se la prova non si fa, non citarla. Correggi almeno una cosa emersa e raccontala.
7. **Video** seguendo `docs/Copione_video.md` (OBS, 1920×1080, MP4, non in elenco su YouTube),
   poi manda il link ad A. Niente volti/nomi senza permesso, niente musica protetta.
8. Pitch deck facoltativo (4 pagine Google Slides): problema, soluzione, come è costruito,
   limiti e prossimi passi. Condivisione «chiunque abbia il link».

## Avvertenze della guida (da rispettare sempre)

- Nessuno può promettere vittoria o punteggio massimo.
- Non scrivere mai «il primo al mondo»: esistono già app per interrogazioni programmate
  e sorteggi con sigillo crittografico; la combinazione con verifica sul proprio dispositivo
  e spiegazione «perché io» è ciò che le nostre ricerche non hanno trovato altrove.
- Il limite onesto da dire in video: NotRigged non può proteggere chi non controlla mai.

## Esiti delle prove automatiche eseguite in sandbox (1 gennaio 2027)

| Prova | Strumento | Esito vero |
|---|---|---|
| Telefono: nessuno scorrimento orizzontale | Chromium 390×844, `?lang=it` | `scrollWidth > clientWidth` = **falso** |
| Solo tastiera: Tab raggiunge tutto | Chromium, 12 pressioni Tab | logo → link demo → lingua → 9 pulsanti di voto, in ordine |
| Tema chiaro e scuro | CSS `prefers-color-scheme` | variabili chiaro/scuro definite; non verificato a schermo in sandbox |
| Lighthouse → Accessibility | Lighthouse CLI su `http://localhost:8787/` | **100 / 100**, nessun rilievo |
| Link `?lang=en` e `?lang=it` | Chromium | entrambe le lingue caricano; IT traduce anche «Perché io?» |
| Demo: Verifica | Chromium, clic reali | **VERIFIED: all checks pass**, 7 controlli verdi |
| Demo: Prova a truccarlo | Chromium, clic reali | **MANOMESSO** mostrato |
| Test automatici | `npm test` (node --test) | **5 / 5 verdi** |
| Giro vero via API | curl + Python | crea → 2 voti → chiusura → calendario corretto |
| Video | FFmpeg | 1920×1080, H.264 + AAC, 41,8 s, sottotitoli IT/EN bruciati |

Nota onesta: il punteggio Lighthouse è stato misurato in sandbox su Chromium headless, non sul tuo PC.
Rifallo tu con F12 → Lighthouse → Accessibility → Analyze e annota qui il valore che ottieni:
Punteggio Lighthouse sul mio PC: ______
