# Test

Due gruppi di test, da lanciare dalla cartella principale del progetto:

- **Scanner (Python):** `python -m pytest tests`
- **Sito / calcolo percorsi (JavaScript):** `node --test "tests/**/*.test.js"`

Entrambi devono essere verdi prima di ogni commit di tappa.

- `test_scanner.py` usa un piccolo orario finto (creato al volo) e prova:
  calendari ed eccezioni, minuti dopo mezzanotte, scelta del giorno tipo,
  nomi, riduzione delle corse, regioni (anche costa ed estero), lettura e
  scrittura di rete.json, confronto, pubblicazione del solo file dati su un
  repository git di prova, comuni e abitanti (riga totale ISTAT, abbinamento
  dei codici sardi per nome, stazioni sulla costa). Non usa internet.
- `sito.test.js`: lettura e controllo di rete.json (anche quello pubblicato),
  date, segmenti della mappa, novità, e che `docs/CHANGELOG.md` sia uguale a `CHANGELOG.md`.
- `test_scarica.py`: download — cosa si ritenta (rete, 429, 5xx) e cosa no (403,
  404), Retry-After, pagina di errore al posto dello zip.
- `test_pubblica.py`: Aggiorna_Dati.bat e GitHub — quando si allinea da solo e
  quando si ferma (repository git di prova).
- `test_automatico.py`: aggiornamento automatico — soglie dei controlli, fonti mancanti,
  orari scaduti, file dati intatto dopo un blocco, niente pubblicazione fuori da main.
- `percorsi.test.js`: calcolo delle mete a giri (cambi, tempo massimo, solo
  in avanti, soglia per i cambi), durata arrivo − partenza, tratte, colori, treni
  diretti, tempo tipico e gruppi di orari; più controlli su orari veri ma fermi, in `rete_di_prova.json` (Torino
  Porta Nuova → Asti e → Milano Centrale diretti, → Racconigi con i suoi 5 orari,
  Racconigi → Fossano con tipico 23 e più veloce 15).
- `test_fonti.py`: più fonti — abbinamento delle stazioni (codice solo se
  vicino, nome, tabella manuale), linee e numeri Trenord, orario senza
  calendar.txt, fonte scaduta (dati vecchi tenuti + avviso), fonte non
  scaricabile (copia vecchia o avviso), niente download se la versione è uguale.
- In `test_scanner.py` anche i tracciati: punti tra le fermate, tratti dubbi
  dritti, punte tolte, verso dei punti, scrittura e lettura.
- `test_versione.py` / `versione.test.js`: la versione è coerente col changelog.

Ambiente verificato il 26/10/2026: Python 3.12.10 + pytest 9.1.1, Node 24.14.0.
