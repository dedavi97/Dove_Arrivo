"""Download dei file sorgente, con cache su disco e nuovi tentativi."""
import datetime
import email.utils
import http.client
import json
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

CACHE = Path(__file__).resolve().parent / "cache"
ATTESE_TRA_TENTATIVI = (5, 15, 45)  # secondi
ATTESA_MASSIMA = 120  # se il sito chiede di aspettare di più si rinuncia, non si insiste prima
AGENTE = "Dove_Arrivo-scanner (https://github.com/dedavi97/Dove_Arrivo)"


class Rifiutato(ConnectionError):
    """Il sito ha risposto, ma riprovare subito non serve (accesso negato, file sbagliato...)."""


def _secondi_richiesti(errore):
    """Retry-After della risposta (secondi oppure una data), 0 se non c'è o non si capisce."""
    testo = (errore.headers.get("Retry-After") or "").strip() if errore.headers else ""
    if testo.isdigit():
        return int(testo)
    try:
        quando = email.utils.parsedate_to_datetime(testo)
        return max(0, (quando - datetime.datetime.now(datetime.timezone.utc)).total_seconds())
    except (TypeError, ValueError):
        return 0


def _con_tentativi(funzione, descrizione):
    """Riprova solo quando può servire: errori di rete, 429 (troppe richieste) e 5xx (guasto del sito)."""
    attese = list(ATTESE_TRA_TENTATIVI)
    tentativi = 0
    while True:
        tentativi += 1
        richiesta = 0
        try:
            return funzione()
        except Rifiutato as errore:
            raise Rifiutato(f"{descrizione}: {errore}") from errore
        except urllib.error.HTTPError as errore:
            if errore.code == 404:
                raise FileNotFoundError(f"{descrizione}: file non trovato (404)") from errore
            if errore.code != 429 and errore.code < 500:
                raise Rifiutato(f"{descrizione}: il sito ha rifiutato la richiesta ({errore.code}), non insisto") from errore
            richiesta = _secondi_richiesti(errore)
            ultimo = errore
        except (OSError, http.client.HTTPException) as errore:
            # OSError comprende anche il file appena scaricato bloccato per un attimo
            # dall'antivirus (WinError 5): il nuovo tentativo lo risolve.
            ultimo = errore
        print(f"    {descrizione}: non riuscito ({ultimo})")
        if richiesta > ATTESA_MASSIMA:
            raise ConnectionError(f"{descrizione}: il sito chiede di riprovare tra {richiesta:.0f} secondi, rinuncio ({ultimo})")
        if not attese:
            raise ConnectionError(f"{descrizione}: impossibile dopo {tentativi} tentativi ({ultimo})")
        attesa = max(attese.pop(0), richiesta)
        print(f"    nuovo tentativo tra {attesa:.0f} s...")
        time.sleep(attesa)


def scarica_testo(url):
    def leggi():
        richiesta = urllib.request.Request(url, headers={"User-Agent": AGENTE})
        with urllib.request.urlopen(richiesta, timeout=30) as risposta:
            return risposta.read().decode("utf-8").strip()
    return _con_tentativi(leggi, f"lettura di {url}")


def _controlla_contenuto(percorso, nome):
    """Un sito guasto può rispondere con una pagina di errore al posto del file."""
    try:
        if nome.endswith(".zip"):
            with zipfile.ZipFile(percorso) as archivio:
                rovinato = archivio.testzip()
            if rovinato:
                raise Rifiutato(f"lo zip scaricato è rovinato ({rovinato})")
        elif nome.endswith(".geojson"):
            json.loads(percorso.read_text(encoding="utf-8"))
    except (zipfile.BadZipFile, ValueError) as errore:
        raise Rifiutato(f"quello che è arrivato non è un file {nome.rsplit('.', 1)[1]} valido ({errore})") from errore


def scarica_file(url, nome, avanzamento=None):
    """Scarica url in CACHE/nome passando da un file .part: se il download si interrompe o il
    contenuto non è quello giusto, il vecchio file resta intatto."""
    CACHE.mkdir(exist_ok=True)
    destinazione = CACHE / nome
    parziale = CACHE / (nome + ".part")

    def scarica():
        richiesta = urllib.request.Request(url, headers={"User-Agent": AGENTE})
        with urllib.request.urlopen(richiesta, timeout=60) as risposta, open(parziale, "wb") as file:
            totale = int(risposta.headers.get("Content-Length") or 0)
            fatti = 0
            while blocco := risposta.read(256 * 1024):
                file.write(blocco)
                fatti += len(blocco)
                if avanzamento and totale:
                    avanzamento(fatti / totale)
        if fatti < totale:
            raise ConnectionError(f"download interrotto: {fatti} byte su {totale}")
        try:
            _controlla_contenuto(parziale, nome)
        except Rifiutato:
            parziale.unlink()
            raise
        parziale.replace(destinazione)
        return destinazione
    return _con_tentativi(scarica, f"download di {nome}")
