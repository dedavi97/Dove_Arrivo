# Backlog

## Tappe
- [x] 0.0.1 Setup repo + verifica fonti dati e link Trenitalia
- [x] 0.1.0 Scanner Piemonte → `rete.json` + `Aggiorna_Dati.bat`
- [x] 0.2.0 Sito: mappa con stazioni e linee, data aggiornamento, footer (+ `Avvia_Locale.bat`)
- [x] 0.3.0 Partenza, cursori, calcolo percorsi, pannello meta, Verifica prezzo
- [x] 0.4.0 Estensione a tutta Italia (solo Trenitalia)
- [x] 0.5.0 Filtro stazioni per abitanti del comune (cursore, le altre spariscono)
- [x] 0.6.0 Frequenza dei treni diretti nella scheda (N al giorno + orari, avviso tratte rare)
- [x] 0.7.0 Trenord (GTFS Regione Lombardia): scanner a più fonti, stazioni unite, fonte scaduta
- [x] Indagine prezzi (solo report, nessun codice nell'app) — vedi CLAUDE.md
- [ ] Pulsante "Prezzo" nella scheda: chiede a Le Frecce il prezzo vero del
  biglietto unico per partenza e meta scelte (richiesta di Davide 27/10/2026).
  Ostacolo: Le Frecce non permette chiamate dal browser di altri siti (niente
  CORS). Strade da decidere con Davide: (1) piccolo "ponte" gratuito online
  (es. Cloudflare Workers) = un pezzo di server, da creare sul suo account;
  (2) solo in locale, con Avvia_Locale.bat che fa da ponte sul suo PC.
- [x] 0.8.0 Linee che passano per le stazioni intermedie (shapes.txt)
- [x] 0.8.1 Versione nei nomi dei file del sito + server locale senza cache
- [x] 0.9.0 Cursore "Ore max" fino a 12 ore
- [x] 0.9.0 Impostazioni: scegliere quali aziende mostrare e usare nel calcolo
- [x] 0.9.1 Provenienza del treno (scheda + linea a puntini sulla mappa)
- [x] 0.10.0 Percorsi alternativi quando il diretto ha poche corse ("Negli altri orari")
- [x] 0.10.1 Durata di una tratta: arrivo in B meno partenza da A
- [x] 0.11.0 Scheda: tempo tipico e orari raggruppati per treno
- [x] 0.11.1 Preparazione all'aggiornamento automatico: avviso scaduto alla data di
  oggi, download più robusti, .bat che si allinea con GitHub, test su orari fissi
- [x] 0.12.0 Aggiornamento automatico dei dati ogni settimana (GitHub Actions)
- [x] 0.13.0 Revamp grafico nello stile di Dove_Vado (mappa di sfondo invariata)
- [ ] "Orari del giorno": soluzioni vere tra partenza e meta, con attese ai cambi
  (richiesta di Davide 31/10/2026, evoluzione della modalità "real time" del 27/10).
  Idea:
  - nella scheda della meta, pulsante "Orari del giorno" che apre la lista delle
    soluzioni della giornata, es. 09:12 → 10:05 · 1 cambio a Carmagnola (attesa
    8 min); 09:40 → 10:28 · diretto
  - selettore "Parto dopo le ___"
  - tocchi una soluzione → la mappa la disegna, con l'attesa segnata sulla
    stazione di cambio
  - la mappa generale NON cambia (resta "dove posso arrivare al meglio")
  Come: calcolo nel browser sugli orari delle corse già in rete.json (profili,
  arrivi, corse), con un algoritmo a scansione delle corse in ordine di orario
  (es. Connection Scan Algorithm). Nessun server.
  Caso di prova noto: Torino PN → Racconigi, dove con gli orari veri vince via
  Cavallermaggiore (16 min di attesa) su via Carmagnola (48).
  Deciso da Davide (01/01/2027), si fa DOPO il revamp grafico:
  - tempo minimo per cambiare treno: regolabile nelle Opzioni, 5 minuti di base
  - anche sabato e domenica (dire quanto pesa il file dati prima di pubblicare)
  - 5 soluzioni alla volta dopo l'ora scelta, con "Mostra altre" fino a fine giornata
  - limite noto da dire nell'Aiuto: solo regionali Trenitalia + Trenord, niente
    Frecce/Tper, quindi su tratte lunghe Trenitalia può trovare soluzioni migliori
- [ ] Casella "Arrivo" (richiesta di Davide 01/11/2026, insieme a "Orari del
  giorno", per coprire davvero "come arrivo da A a B"):
  - seconda casella di ricerca "Arrivo" accanto alla partenza: si può scegliere
    QUALSIASI stazione, anche spenta o nascosta dai filtri
  - in quel caso il calcolo ignora i cursori (cambi, ore, abitanti) e trova
    comunque il percorso, fino a un limite tecnico ragionevole (es. 5 cambi);
    se non esiste, la scheda lo dice chiaramente
  - toccare una meta sulla mappa continua a funzionare come oggi e riempie da
    solo la casella "Arrivo"
  - pulsante per invertire partenza e arrivo

## In attesa
- Niente al momento.

## Idee per dopo
- Filtro fascia oraria ("parto tra le 9 e le 12"): calcolo solo con i treni in
  quella fascia. Cambia la regola sugli orari: da decidere.
- Prezzi e filtro "Max €": dopo l'indagine prezzi (solo prezzo totale del
  biglietto unico; filtro/colori solo se il sistema è affidabile).
- Alleggerire l'interfaccia.
- Nomi con l'accento grave al posto dell'apostrofo nel nuovo orario Trenitalia
  ("L`Aquila", "Ca` di Boschetti"): sistemarli in `bel_nome`.
- Trenitalia Tper (Emilia-Romagna): Davide sta indagando sulle fonti.
- Altri operatori regionali: Trenitalia Tper (Emilia-Romagna, Davide sta
  indagando), poi ferrovie locali (GTT, Circumvesuviana, FSE, ARST…). Con lo
  scanner a più fonti basta aggiungere una `Fonte` in scanner/fonti.py.
- Frecce / Intercity: sono già nell'orario Trenitalia, possibile opzione futura.
- Autobus sostitutivi Trenitalia (es. Ivrea–Aosta chiusa per lavori): oggi esclusi.
- "Verifica prezzo": nessun link precompilato possibile; aprire la ricerca
  Trenitalia mostrando partenza/arrivo da copiare.
