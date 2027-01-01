# Changelog

Le versioni sono in ordine dalla più recente. I soli aggiornamenti dei dati
(`data: aggiornamento rete GG/MM/AAAA`) non compaiono qui.

## 0.13.0 — 01/01/2027
- Nuova grafica, nello stile di Dove Vado: partenza, cursori e percorso stanno in
  un solo pannello, a sinistra della mappa (sotto, sul telefono), che non la copre più.
- Sul telefono, scelta una meta, il pannello mostra subito il percorso.
- Nuovi caratteri, colori e pulsanti più facili da toccare. La mappa di sfondo,
  i calcoli e le funzioni restano gli stessi.

## 0.12.0 — 01/01/2027
- I dati si aggiornano da soli ogni settimana, il martedì mattina. Prima di
  pubblicare si controlla che non manchino aziende, treni, stazioni o
  collegamenti importanti: se qualcosa non torna, online restano i dati di prima.
- "Dati al" indica l'ultimo controllo riuscito, anche se gli orari non sono cambiati.
- Anche Aggiorna_Dati.bat mostra l'esito dei controlli prima di chiedere se pubblicare.

## 0.11.1 — 01/01/2027
- L'avviso "orario scaduto" ora guarda la data di oggi: compare dal giorno
  dopo la scadenza anche se i dati non sono stati aggiornati nel frattempo.
- Aggiornamento dei dati più robusto: se un sito è guasto si riprova, se
  rifiuta la richiesta non si insiste, e una pagina di errore non può più
  prendere il posto dell'orario già scaricato.
- Quando l'orario Trenitalia finisce, il programma dice con chiarezza fino a
  quando vale e che serve quello nuovo.
- Aggiorna_Dati.bat prende da solo i dati più nuovi pubblicati su GitHub; se
  trova altre novità o lavori non pubblicati si ferma e spiega.

## 0.11.0 — 01/11/2026
- La scheda è onesta sui tempi: in grande il tempo tipico (quello "a metà" tra
  tutte le corse dirette), sotto il più veloce con il suo orario se è molto più
  rapido. Con i cambi: la somma dei tempi tipici e "al meglio X min". La mappa
  resta colorata col treno più veloce, e la scheda lo spiega quando serve.
- Orari divisi per tipo di treno, dal più frequente, ognuno con durata e numero
  di corse. Esempio, Racconigi → Fossano: SFM 23-24 min, 17 corse; RV 15-19 min,
  4 corse.
- Il treno indicato per ogni tratta è quello del gruppo più frequente, non il
  più veloce raro: provenienza, prosecuzione e linee sulla mappa seguono lui.

## 0.10.1 — 01/11/2026
- Tempi più precisi: la durata di una tratta ora va dalla partenza dal
  treno all'arrivo, senza contare la sosta nella stazione in cui si sale.
  Esempio: RV 3107 Racconigi 19:23 → Fossano 19:39 = 16 minuti (prima 18).
  In media i tempi calano di circa un minuto.

## 0.10.0 — 27/10/2026
- Percorsi alternativi: se una tratta del percorso ha pochi diretti al giorno
  (meno di 6), la scheda mostra anche "Negli altri orari": fino a 3 percorsi
  senza quei treni, che cambiano in stazioni diverse, ognuno con i suoi
  diretti al giorno. Ognuna ha il tasto "Mostra sulla mappa" per vederla in
  azzurro quando serve (all'inizio la mappa resta pulita). Esempio: Torino Porta
  Nuova → Racconigi, 5 diretti; negli altri orari via Carmagnola (28 min di
  treno) o via Cavallermaggiore (36 min). Il tempo non conta le attese: per
  scegliere si guardano gli orari dei diretti di ogni pezzo.

## 0.9.1 — 27/10/2026
- Provenienza del treno: nella scheda c'è scritto da dove arriva ogni treno
  prima della stazione in cui si sale ("arriva da Torino Porta Nuova (2
  fermate prima)" oppure "parte da qui"); sulla mappa quel pezzo è a puntini.

## 0.9.0 — 27/10/2026
- Il cursore "Ore max" arriva fino a 12 ore.
- Impostazioni: si può scegliere quali aziende usare (Trenitalia, Trenord).
  Le stazioni servite solo dalle aziende spente spariscono e i percorsi
  usano solo i treni delle aziende accese. Almeno una resta sempre accesa.

## 0.8.1 — 27/10/2026
- Dopo un aggiornamento il browser poteva mescolare file vecchi e nuovi del
  sito e mostrare una mappa vuota: ora i file portano il numero di versione
  e Avvia_Locale.bat dice al browser di ricontrollarli sempre.

## 0.8.0 — 27/10/2026
- Le linee sulla mappa seguono i binari: tra due fermate passano per le
  stazioni dove il treno non si ferma (tracciato dell'orario Trenitalia),
  invece di andare dritte. Vale per la rete, per il percorso evidenziato e
  per le prosecuzioni tratteggiate.
- I pezzi di tracciato con punti fuori posto restano dritti.
- Le linee Trenord restano dritte: il loro orario non ha il tracciato.

## 0.7.0 — 27/10/2026
- Arrivano i treni **Trenord**: Lombardia, Malpensa Express, linee ex
  Ferrovienord e linee verso la Svizzera. 343 treni e 384 stazioni nuove
  (la Lombardia passa da 43 a 393 stazioni).
- Le stazioni servite da entrambe le aziende sono un solo pallino e ci si
  può cambiare (es. Milano Centrale, Brescia, Novara e Novara Nord).
- Nella scheda di ogni treno c'è scritto chi lo gestisce; se il viaggio usa
  un treno Trenord compare anche il pulsante "Sito Trenord".
- In "Informazioni" le fonti con le date di validità dei loro orari. Se
  l'orario di un'azienda scade, i suoi treni restano con i dati vecchi e la
  scheda lo segnala.
- L'orario Trenord attuale vale fino al 12/12/2026.

## 0.6.0 — 27/10/2026
- Per ogni treno del percorso la scheda dice quanti treni diretti ci sono al
  giorno su quella tratta e a che ora partono (contando tutti i treni che
  vanno da A a B senza cambi, non solo quello più veloce). Si usa il
  mercoledì tipo con più corse, così i lavori di un giorno non falsano.
- Tratte con meno di 6 diretti al giorno: avviso ⚠ "Pochi treni: controlla
  l'orario". Esempio: Torino Porta Nuova → Racconigi, solo 5 diretti
  (06:41, 07:20, 17:55, 18:55, 19:55).
- Toccando una meta vicina la mappa si avvicina al percorso, che prima a
  scala nazionale non si distingueva.
- Il calcolo dei percorsi non cambia.

## 0.5.0 — 27/10/2026
- Nuovo cursore "Abitanti min": mostra solo le stazioni dei comuni sopra la
  soglia scelta (da tutti fino a 500.000 abitanti); le altre spariscono dalla
  mappa, dalle mete e dalla ricerca. I treni ci passano comunque e ci si può
  cambiare: in quel caso l'anello viola resta visibile.
- La scheda di una meta indica comune e abitanti.
- Dati: comune e abitanti di ogni stazione italiana (ISTAT, popolazione al
  1° gennaio 2026).

## 0.4.0 — 27/10/2026
- Tutta Italia: 2082 treni regionali Trenitalia e 1714 stazioni (prima solo
  il Piemonte). Il calcolo resta istantaneo anche con 3 cambi e 6 ore.
- La ricerca mostra la regione accanto a ogni stazione.
- Pallini più piccoli quando si guarda tutta Italia; vista iniziale
  sull'Italia senza le stazioni estere a fine linea.
- "Bologna C.Le" diventa "Bologna Centrale".
- Nell'Aiuto: quali treni mancano (Trenord, Trenitalia Tper, ferrovie locali).

## 0.3.1 — 26/10/2026
- Per ogni treno del percorso, non solo l'ultimo, la scheda dice dove
  prosegue (o se termina) e la mappa ne mostra la prosecuzione tratteggiata.
- Le stazioni di cambio sono segnate sulla mappa con un anello viola, anche
  in legenda.
- Un percorso con un cambio in più ora viene proposto solo se fa risparmiare
  almeno 15 minuti per cambio (prima 10).

## 0.3.0 — 26/10/2026
- Scegli la stazione di partenza toccandola sulla mappa o cercandola per nome.
- Cursori per i cambi massimi (0–3) e le ore massime di viaggio (da 30 min a 6 h).
- Le mete si colorano per tempo di viaggio: verde sotto 1 ora, giallo 1–2 ore,
  rosso oltre 2 ore; spente quelle non raggiungibili. Legenda sempre visibile.
- Tocca una meta: treni da prendere, dove cambiare, tempo totale, fin dove
  prosegue l'ultimo treno; percorso evidenziato sulla mappa, prosecuzione
  tratteggiata. Pulsante "Verifica prezzo" verso Trenitalia e "Parti da qui".
- Un percorso con un cambio in più viene proposto solo se fa risparmiare
  almeno 10 minuti per cambio.
- Impostazioni: ricordare partenza e limiti, mostrare o nascondere le linee.

## 0.2.1 — 26/10/2026
- I dati ora uniscono gli orari di 4 mercoledì distribuiti su due mesi e
  mezzo, invece di uno solo: una linea chiusa per lavori in un giorno non
  sparisce più dalla mappa. Tornate la Torino–Asti e la Cuneo–Limone.
- Rete: 237 treni, 328 stazioni.

## 0.2.0 — 26/10/2026
- Il sito: mappa scura con tutte le stazioni e le linee dei treni regionali.
  Tocca una stazione per leggerne il nome.
- In alto la data dei dati, in basso la versione con Aiuto e Informazioni
  (fonti dei dati ed elenco delle novità).
- Messaggi chiari se i dati mancano o non sono leggibili.
- `Avvia_Locale.bat` apre il sito sul computer.

## 0.1.0 — 26/10/2026
- Nuovo programma di aggiornamento dati (`Aggiorna_Dati.bat`): scarica
  l'orario ufficiale Trenitalia, costruisce la rete dei treni regionali del
  Piemonte (con i treni che escono dalla regione fino al capolinea), mostra
  avanzamento, riepilogo, segnalazioni e differenze con la volta precedente,
  poi chiede se pubblicare.
- Primo file dati: 214 treni regionali (REG, RV, SFM), 317 stazioni.

## 0.0.1 — 26/10/2026
- Creazione del progetto: cartelle, documentazione, costante di versione.
- Verifica delle fonti dati: ViaggiaTreno blocca i programmi automatici;
  trovata come alternativa l'orario ufficiale Trenitalia in formato aperto.
