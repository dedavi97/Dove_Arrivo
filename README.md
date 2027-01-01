# Dove_Arrivo

Mappa scura della rete dei treni regionali di tutta Italia (Trenitalia e Trenord). Scegli una stazione di partenza,
quanti cambi al massimo e quante ore al massimo: la mappa colora le mete
raggiungibili in base al tempo di viaggio del treno più veloce. Cliccando una meta vedi
il percorso con il tempo tipico e gli orari dei treni diretti, divisi per tipo di treno.

Niente prezzi: il pulsante "Verifica prezzo" apre il sito Trenitalia.

## Come si usa
- **Avvia_Locale.bat** — apre il sito sul tuo computer.
- **Aggiorna_Dati.bat** — scarica gli orari, ricostruisce la rete e,
  se confermi, pubblica il nuovo file dati. Di solito non serve: vedi sotto.

## Aggiornamento dei dati
I dati si aggiornano da soli ogni settimana, il martedì mattina, con GitHub Actions
(`.github/workflows/aggiorna_dati.yml`). Si pubblica solo se passano tutti i controlli
(`scanner/controlli.py`) e i test; altrimenti online restano i dati di prima e
l'esecuzione risulta fallita, con i motivi in cima alla sua pagina.
Per avviarlo a mano: scheda Actions → "Aggiorna i dati" → "Run workflow".

## Com'è fatto
- `scanner/` — programma Python che costruisce la rete dei treni da più fonti
  (`scanner/fonti.py`). Le stazioni che non si riescono ad abbinare da sole tra
  due aziende si aggiungono a mano in `scanner/abbinamenti_manuali.csv`.
- `docs/` — il sito (pubblicato con GitHub Pages); `docs/data/rete.json` è l'unico file dati.
- `tests/` — test automatici (vedi `tests/README.md`).

Stato attuale: vedi `STATUS_REPORT.md`. Cose da fare: `BACKLOG.md`.
