"""Il file dati e GitHub: allineare il PC prima di iniziare, commit e push del solo file dati."""
import subprocess

CHIEDI_A_CODE = "Apri Claude Code in questa cartella e chiedi di allineare il progetto con GitHub."


def _git(radice, *argomenti):
    return subprocess.run(["git", *argomenti], cwd=radice, capture_output=True, text=True, encoding="utf-8")


def messaggio_commit(data):
    return f"data: aggiornamento rete {data:%d/%m/%Y}"


def _relativo(radice, file_dati):
    return file_dati.relative_to(radice).as_posix()


def da_pubblicare(radice, file_dati):
    """Il file dati sul disco è diverso da quello dell'ultimo commit?"""
    return bool(_git(radice, "status", "--porcelain", "--", _relativo(radice, file_dati)).stdout.strip())


def testo_pubblicato(radice, file_dati):
    """Il file dati dell'ultimo commit (quello online), None se non c'è."""
    esito = _git(radice, "show", f"HEAD:{_relativo(radice, file_dati)}")
    return esito.stdout if esito.returncode == 0 else None


def allinea(radice, file_dati):
    """L'aggiornamento automatico pubblica dati nuovi su GitHub: il PC li prende da solo, ma
    solo se è l'unica novità. Restituisce (si può proseguire, spiegazione o "")."""
    if _git(radice, "remote", "get-url", "origin").returncode != 0:
        return True, "collegamento a GitHub non configurato: si può scansionare ma non pubblicare."
    ramo = _git(radice, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip()
    if ramo != "main":
        return False, f"il progetto è sul ramo di lavoro '{ramo}' e non su 'main'. {CHIEDI_A_CODE}"
    scarico = _git(radice, "fetch", "--quiet", "origin", "main")
    if scarico.returncode != 0:
        return False, f"non riesco a leggere GitHub, controlla la connessione e riprova.\n{scarico.stderr.strip()}"
    conteggio = _git(radice, "rev-list", "--left-right", "--count", "HEAD...origin/main")
    if conteggio.returncode != 0:
        return False, f"non riesco a confrontare il PC con GitHub. {CHIEDI_A_CODE}\n{conteggio.stderr.strip()}"
    avanti, indietro = map(int, conteggio.stdout.split())
    if avanti:
        return False, f"sul PC ci sono {avanti} salvataggi (commit) mai pubblicati: pubblicare i dati manderebbe online anche quelli. {CHIEDI_A_CODE}"
    if not indietro:
        return True, ""
    relativo = _relativo(radice, file_dati)
    # -z: nomi dei file così come sono, anche con spazi o accenti
    nuovi = {f for f in _git(radice, "diff", "--name-only", "-z", "HEAD", "origin/main").stdout.split("\0") if f}
    altri = sorted(nuovi - {relativo})
    if altri:
        return False, f"su GitHub ci sono novità che non sono solo dati ({', '.join(altri[:5])}). {CHIEDI_A_CODE}"
    if _git(radice, "status", "--porcelain", "--untracked-files=no").stdout.strip():
        return False, f"su GitHub ci sono dati più nuovi, ma sul PC ci sono modifiche non pubblicate che andrebbero perse. {CHIEDI_A_CODE}"
    unione = _git(radice, "merge", "--ff-only", "--quiet", "origin/main")
    if unione.returncode != 0:
        return False, f"non riesco a prendere i dati nuovi da GitHub. {CHIEDI_A_CODE}\n{unione.stderr.strip()}"
    return True, "presi da GitHub i dati dell'ultimo aggiornamento automatico."


def pubblica(radice, file_dati, data):
    """Restituisce (riuscito, spiegazione)."""
    relativo = _relativo(radice, file_dati)
    if _git(radice, "remote", "get-url", "origin").returncode != 0:
        return False, "il collegamento a GitHub (remote 'origin') non è ancora configurato."
    for nome, argomenti in [
        ("preparazione", ("add", "--", relativo)),
        ("salvataggio (commit)", ("commit", "--only", "-m", messaggio_commit(data), "--", relativo)),
    ]:
        esito = _git(radice, *argomenti)
        if esito.returncode != 0:
            return False, f"{nome} non riuscito:\n{(esito.stderr or esito.stdout).strip()}"
    esito = _git(radice, "push")
    if esito.returncode != 0:
        # Via il commit appena fatto (il file resta): così al prossimo avvio si può riprovare.
        _git(radice, "reset", "--soft", "HEAD~1")
        return False, f"invio a GitHub (push) non riuscito:\n{(esito.stderr or esito.stdout).strip()}"
    return True, "pubblicato. Il sito si aggiorna entro qualche minuto."
