# Portafoglio Collezionismo — app v2 (PWA)

App da installare sull'iPhone (e da usare anche al PC) per gestire il portafoglio di
collezionismo su **4 macromondi**:

| Icona | Macromondo | `key` interna |
|---|---|---|
| 🃏 | Carte | `carte` |
| 📦 | Box Sealed | `box` |
| 📰 | Magazine | `magaz` |
| 🎮 | Videogiochi | `games` |

Nessun account, nessun server, nessun costo: **tutti i dati restano sul dispositivo**.

---

## 1. Avviarla in locale (sviluppo / prova)

```bash
cd portafoglio-app
python3 -m http.server 8848        # oppure: npx serve .
```

Poi apri <http://127.0.0.1:8848>.  
⚠️ Non aprirla con doppio click su `index.html` (`file://`): in quel modo il service
worker e l'installazione non funzionano.

## 2. È già online (GitHub Pages)

🔗 **https://darioannis93-lab.github.io/diez_card/**

Repo: `https://github.com/darioannis93-lab/diez_card` (branch `main`,
Pagine → Deploy from a branch → `main` / radice).

**Per aggiornare l'app dopo una modifica:**

```bash
cd portafoglio-app
git add -A && git commit -m "sistema" && git push
```

Dopo ~30–60 secondi la nuova versione è online. Sull'iPhone, alla prima apertura
successiva, l'app si aggiorna da sola (il service worker ricarica in background:
può servire una riapertura).

> ⚠️ Il repository è **pubblico**: chiunque conosce l'indirizzo può vedere il codice.
> Non c'è dentro **nessun tuo dato** (oggetti, vendite e foto restano solo sul telefono),
> quindi puoi condividerlo con chi vuoi. Se in futuro passi a GitHub Pro puoi rendere
> il repo privato, ma **le Pagine funzionano solo con repo pubblico sui piani free**:
> prima di renderlo privato, esporta un backup.

### Installazione su iPhone
1. Apri l'indirizzo HTTPS in **Safari** (non in Chrome/Firefox: solo Safari installa).
2. Tocca **Condividi** → **Aggiungi alla schermata Home** → **Aggiungi**.
3. Avviala dall'icona: si apre a schermo intero, senza barra del browser, e funziona
   **anche offline** (i dati sono già sul dispositivo).

Su Android/Chrome appare il pulsante **Installa** nella pagina *Dati*.

> **Nota importante:** i dati vivono nella memoria del browser di quel dispositivo e di
> quell'indirizzo. Se cambi telefono, browser o host, devi **esportare il backup** e
> reimportarlo. L'app non sincronizza nulla sul cloud (per scelta).

## 3. Come si usa

- **Dashboard** — capitale, valore, P/L non realizzato / realizzato / totale,
  allocazione per macromondo, migliori e peggiori 5, ultimi movimenti.
  Toccare un macromondo apre il Portafoglio già filtrato.
- **Portafoglio** — in cima le **4 card dei macromondi** (icona grande, nome grande, numero
  oggetti e valore, ciascuna del proprio colore; quella attiva si illumina), sotto due schede:
  - **📥 In portafoglio**: ricerca (nome, nota, gruppo), ordinamento (data, valore, P/L,
    rendimento, pezzi, nome) e **filtro per data d'acquisto** (`dal → a`).
  - **📤 Venduti**: ogni riga è un **lotto di vendita** (data, pezzi, prezzo, incasso,
    P/L realizzato) con **filtro per data di vendita**.
  - Nel solo macromondo **Carte** c'è anche la barra **🗂 Gruppi** (vedi sotto).
- **Movimenti** — registro unico di acquisti e vendite, filtrabile per testo, tipo,
  macromondo e intervallo date; esportabile in CSV.
- **Dati** — backup, import, CSV, **esporto solo vendite (Excel / PDF)**, svuota tutto,
  istruzioni di installazione.

### Campi di un acquisto
nome · data acquisto · pezzi · foto (più di una, dalla fotocamera o dalla galleria) ·
prezzo d'acquisto (€ cad.) · costo gradazione (€ cad.) · valore attuale (€ cad.) · note.

Le **foto si possono mettere già mentre registri** l'oggetto (o in **➕ Acquisto**, prima di
salvare): le anteprime compaiono sotto il campo e si collegano all'oggetto quando salvi.
Se chiudi la scheda senza salvare, le foto in sospeso vengono cancellate da sole (niente orfane).

### Calcoli
```
costo unitario      = prezzo d'acquisto + costo gradazione
capitale            = costo unitario × pezzi acquistati
P/L non realizzato  = (valore attuale × pezzi rimasti) − capitale residuo
P/L realizzato      = (prezzo vendita − costo unitario) × pezzi venduti
P/L complessivo     = non realizzato + realizzato        ← il "calcolatore"
```

### Vendite parziali
Puoi vendere anche solo una parte dei pezzi: l'oggetto resta in portafoglio con la
quantità residua (badge **vendita parziale**), il capitale si riduce in proporzione e
il lotto venduto finisce nella scheda **Venduti**. A esaurimento la riga diventa
**venduto**. Una vendita con pezzi superiori al residuo viene bloccata.

### 🗂 Gruppi carte (solo nel macromondo Carte)
Serve a raccogliere le carte per giocatore, squadra, set o come ti pare (Ronaldo,
Messi, Maradona…). I gruppi sono **liberi**: li crei tu, senza limiti di numero né nomi prefissati.

- **Creare**: *Portafoglio ▸ Carte → Gestisci gruppi → nome → Aggiungi* (max 40 caratteri).
  Ancora più rapido: apri una carta, nel campo **Gruppo** scegli **➕ Nuovo gruppo…** e scrivi
  il nome — il gruppo viene creato e assegnato subito.
- **Assegnare**: apri la carta (✏️) e scegli il **Gruppo** dal menu; dalla stessa scheda puoi
  spostarla in un altro gruppo o toglierla dal gruppo.
- **Filtrare**: nella barra sopra l'elenco tocca il **chip** del gruppo (mostra già quanti
  oggetti contiene) oppure usa la **select**; toccare di nuovo il chip attivo torna a
  "tutte le carte". Il filtro vale su **In portafoglio** e su **Venduti**, e i totali sotto
  riguardano solo il gruppo selezionato. I gruppi ancora vuoti restano visibili con `0`.
- **Cercare**: la ricerca scritta riconosce anche il nome del gruppo.
- **Rinominare / unire / eliminare**: sempre in *Gestisci gruppi*. Rinominare con un nome
  già usato **unisce** i due gruppi (con conferma); eliminare il gruppo lascia le carte
  **"senza gruppo"** (nessuna carta viene cancellata).
- **Dashboard**: la card **🗂 Gruppi carte** elenca capitale, valore e P/L di ogni gruppo;
  toccandola il Portafoglio si apre già filtrato su quel gruppo.
- Gruppi e assegnazioni sono inclusi in **backup JSON**, **copia automatica** e colonna
  **Gruppo** del CSV.

## 4. Dove sono i dati

| Cosa | Dove |
|---|---|
| Oggetti + vendite | `localStorage` → chiave `portafoglioApp_v2` |
| Foto (originali compressi + miniature) | IndexedDB → DB `portafoglioFotoDB`, store `photos` |
| Dati della vecchia app | `localStorage` → `cardPortfolio_v1`, **migrati automaticamente** al primo avvio |

Le foto vengono compresse (lato lungo 1280 px + miniatura 240 px, JPEG qualità 0.72)
prima di essere salvate: circa 10–20 KB a foto.

### Doppio archivio automatico

Ogni modifica (nuovo oggetto, vendita, valore, foto, filtro salvato sui dati) passa da
`saveState()`, che scrive **due volte**:

1. `localStorage` → chiave `portafoglioApp_v2` (archivio principale);
2. copia automatica in IndexedDB → DB `portafoglioFotoDB`, store `bkup` (record `auto`).

In più viene registrata la data dell'ultimo salvataggio (`portafoglioApp_v2:save`, mostrata
a video) e, all'avvio, `checkMirror()` confronta i due archivi: se il principale risulta
vuoto o corrotto mentre la copia automatica contiene dei dati, **propone il recupero** con
un messaggio che riporta data, numero di oggetti e vendite. Lo stesso pulsante è manuale
in *Dati → Recupera copia automatica* (`restoreMirror()`).

Sicurezza passiva aggiuntiva:

- `storageGuard()` verifica all'avvio che il dispositivo possa davvero scrivere
  (`localStorage` testabile): in **navigazione anonima** o con i dati dei siti disattivati
  compare un banner rosso in alto e, prima di chiudere, un avviso via `beforeunload`.
- `navigator.storage.persist()` viene richiesto all'avvio, per ridurre il rischio che iOS
  liber spazio cancellando i dati dell'app.
- *Dati → Sicurezza dei dati* mostra in tempo reale: stato del salvataggio, data dell'ultimo
  salvataggio, età e contenuto della copia automatica, da quanto tempo non esporti un backup
  (soglia: 14 giorni).
- *Svuota archivio* azzera anche la copia automatica, così un azzeramento voluto non viene
  "recuperato" al riavvio successivo.

> Nota: la copia automatica protegge da svuotamenti accidentali e da `localStorage`
> corrotto **nello stesso browser**. Non protegge da iPhone perso/inizializzato o da
> WebKit che elimina tutto il sito: per quello serve il backup JSON esportato.

## 5. Backup

- **Backup completo (JSON con foto)** → *Dati → Esporta*: è il file da conservare.
- **Backup leggero (senza foto)** → comodo da mandarsi via email.
- **CSV** → si apre con Excel / Numbers / Fogli Google (punto e virgola, BOM UTF-8,
  **virgola decimale** e colonna **Gruppo** per le carte).
- **Ripristino** → *Dati → Importa backup*: mostra cosa c'è oggi e cosa c'è nel file, poi
  sostituisce i dati e reimporta le foto (i gruppi inclusi).
- Dopo un esport riuscito viene registrata la data (`portafoglioApp_v2:export`), usata dalla
  card *Sicurezza dei dati* per sollecitarti se il backup diventa vecchio.

### 📤 Esportare solo le vendite (per stamparle)

In **Dati e backup → 📤 Esporta solo le vendite**: una riga per ogni vendita, di **tutti e 4
i macromondi**, con le colonne richieste

```
nome oggetto · data acquisto · data vendita · prezzo acquisto · prezzo vendita · note
```

- **Periodo**: due campi `dal → a`, oppure i pulsanti rapidi *Questo mese · Mese scorso ·
  Ultimi 3 mesi · Quest'anno · Tutte* (per novembre: *Mese scorso* aprendo l'app a dicembre).
  La riga sopra ai pulsanti dice subito quante vendite sono e l'incasso del periodo.
- **📊 Excel (.xlsx)** → foglio nativo (intestazioni, date vere, importi in €, riga di totale):
  si apre con un tap in **Numeri/Numbers**, Excel o Fogli Google.
- **🖨 PDF da stampare** → A4 già impaginato con titolo, periodo, colonne, totale e **pagine
  multiple** se le vendite sono tante: si apre e si stampa da lì.
- Sono file generati dall'app **senza librerie esterne** (l'app resta un file unico offline).
- **Stampare da iPhone**: dal menu di condivisione scegli subito **Stampa**, oppure
  **Salva su File** e apri il file dall'app File quando vuoi.
  ⚠️ Se ti serve stampare, non fermarti all'anteprima che si apre da sola: salva il file su
  File e aprilo da lì.

> Prezzi: la colonna *prezzo acquisto* è il **costo unitario** (prezzo + gradazione), così nel
> foglio tornano i conti dell'app. Entrambi i prezzi sono **per singolo pezzo**.

## 6. Come arriva un aggiornamento (self-update)

Il service worker (`sw.js`) usa tre strategie:

| Risorsa | Strategia | Perché |
|---|---|---|
| Navigazioni (`index.html`) | rete prima, cache se offline | l'HTML è sempre aggiornato quando c'è rete |
| `*.js` / `*.css` | **rete prima**, cache se offline | la nuova versione viene scaricata alla prima apertura con internet |
| icone, immagini, manifest | cache prima + riaggiornamento in background | offline veloce |

In più `index.html` contiene un micro-script anti-stallo: confronta `data-ver` con
`sessionStorage.pg_ver` e, se la pagina è più nuova del codice in esecuzione, fa **una**
ricarica automatica (nessun loop, e i dati non vengono toccati).

Il versionamento è in **tre punti allineati** (stesso numero di versione):

```
app.js       const APP_VER  = '2.3.0';
index.html   <html lang="it" data-ver="2.3.0">
sw.js        const CACHE  = 'portafoglio-v2.3.0';
```

Per pubblicare un rilascio:

```bash
V=2.2.1
sed -i "s/const APP_VER  = '[^']*'/const APP_VER  = '$V'/" app.js
sed -i "s/data-ver=\"[^\"]*\"/data-ver=\"$V\"/" index.html
sed -i "s/const CACHE  = '[^']*'/const CACHE  = 'portafoglio-v$V'/" sw.js
node --check app.js && node --check sw.js
git add -A && git commit -m "v$V" && git push      # Pages: online in ~40 s
```

Sull'iPhone dell'utente bastano **due aperture** con internet: la prima scarica la nuova
versione, la seconda la esegue (oppure una sola grazie all'auto-ricarica).

## 7. File del progetto

```
index.html      struttura delle 4 pagine, modali, lightbox
styles.css      tema dark, layout mobile-first, tabelle adattive
app.js          logica: dati, calcoli P/L, foto, filtri, export/import
sw.js           service worker (offline + aggiornamento in background)
manifest.json   nome, colori, icone per l'installazione
make-icons.js   genera le icone PNG:  node make-icons.js
icon-192.png / icon-512.png / icon-maskable-512.png / apple-touch-icon.png
```

Nessuna dipendenza esterna: tutto vanilla JS, funziona anche senza connessione.

## 8. Verifiche fatte

`node --check` su `app.js` e `sw.js`; test in Chromium su viewport iPhone 16 (393×852)
e desktop: creazione/modifica oggetti, vendita parziale e totale, filtri data su
acquisti, vendite e movimenti, calcolo P/L, caricamento/lettura/eliminazione foto
(IndexedDB + lightbox), export JSON → import (roundtrip con foto), export CSV,
migrazione `v1`.

Sul doppio archivio: scrittura in `localStorage` + copia automatica verificata dopo ogni
modifica; cancellazione accidentale del solo `localStorage` → `checkMirror()` recupera
tutto; azzeramento volontario da *Svuota archivio* → la copia non viene più proposta;
con `localStorage` non scrivibile (navigazione anonima) compare il banner e parte l'avviso
`beforeunload`.

Offline e aggiornamenti (server spento / file sostituiti a mano): reload a rete assente con
avvio completo da cache (9 file precaricati), scrittura di oggetto + foto + vendita da
offline, riapertura e rilettura di tutto, miniatura rigenerata da IndexedDB; tab bloccato
sulla 2.1.0 con SW obsoleto → semplice reload porta alla 2.1.1 mantenendo i dati, cache
vecchia rimossa, terza apertura senza nuovo reload (nessun ciclo).

Gruppi carte (v2.2.0): creazione da *Gestisci gruppi* e da **➕ Nuovo gruppo…** nel campo
Gruppo della carta (creato + assegnato al volo, con annullamento che lascia la scelta
precedente), assegnazione dal form, chip e select con conteggi (anche gruppi vuoti),
filtro gruppo su **In portafoglio** e **Venduti** con totali del gruppo, ricerca per nome
gruppo (Portafoglio e Movimenti), card **🗂 Gruppi carte** in Dashboard con P/L e clic →
Portafoglio filtrato, rinomina/unisci/elimina (le carte restano "senza gruppo"), colonna
Gruppo nel CSV, `groups` in export JSON, import e copia automatica; barra e campo gruppo
nascosti negli altri tre macromondi; chip scrollabili senza sforamento a 320/393 px.

Foto e backup: upload reale su `#photoCam`/`#photoFile` con compressione (1280 px ~11 KB +
miniatura 240 px ~2 KB) in IndexedDB, miniatura rigenerata dopo il riavvio, lightbox con
contatore, Esc e frecce; file non validi o HEIC scartati con messaggio chiaro (e istruzione
per iPhone); export JSON completo → import con foto ricaricate; `Importa backup` chiede
conferma mostrando cosa verrà sostituito. Archivio foto irrigidito: se iOS chiude la
connessione IndexedDB in background viene riaperta da sola, e ogni operazione ha un
timeout con messaggio invece di bloccare l'app.

Novità v2.3.0, verificate in Chromium: **foto in fase di registrazione** (anteprime nel form
`➕ Acquisto` e in modifica, foto sospese collegate all'oggetto al salvataggio — `Acquisto
registrato con 1 foto ✓` — e cancellate se la scheda viene chiusa senza salvare; lightbox
funzionante anche sulla foto non ancora salvata, 600×400 reali); **notifiche verdi** con
auto-sparizione a 2 s verificate (`opacity 0` + `visibility hidden`, anche dopo vendita e
salvataggio); **card macromondi** 2×2 su iPhone e 4 in fila su desktop, senza testo tagliato a
393 px e senza scroll orizzontale; click sulla card = filtro del macromondo; **esporto solo
vendite** con anteprime del periodo (4 vendite € 450 / novembre 2 vendite € 175), `.xlsx`
validato (ZIP integro, XML delle 6 parti ben formato, ContentType e relationships coerenti,
stili referenziati tutti esistenti, date come serial corretti) e **PDF** A4 ispezionato con
`pdftotext` (3 pagine con intestazione ripetuta, testo a capo con ellissi, riga di totale);
corretto il contatore **Spazio usato** della pagina Dati, che sovrascriveva il numero di oggetti.

## 9. Limiti noti

- I dati non si sincronizzano tra dispositivi: si passa dal backup JSON.
- iOS può svuotare la memoria del browser dopo molto tempo o con poca spazio libero:
  **tieni un backup esportato** (magari una volta al mese).
- Le vendite non hanno un proprio campo foto (le foto restano sull'oggetto).
