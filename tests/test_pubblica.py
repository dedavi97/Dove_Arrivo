"""Il PC e GitHub: quando Aggiorna_Dati.bat si allinea da solo e quando si ferma. Usa repository git di prova."""
import datetime
import subprocess

import pytest

from scanner import pubblica

DATI = "docs/data/rete.json"


def _git(cartella, *a):
    return subprocess.run(["git", *a], cwd=cartella, check=True, capture_output=True, text=True).stdout.strip()


def _scrivi(cartella, nome, testo):
    percorso = cartella / nome
    percorso.parent.mkdir(parents=True, exist_ok=True)
    percorso.write_text(testo)
    return percorso


def _commit(cartella, nome, testo):
    _scrivi(cartella, nome, testo)
    _git(cartella, "add", nome)
    _git(cartella, "commit", "-q", "-m", nome)


@pytest.fixture
def due_copie(tmp_path):
    """(pc, altro): due copie dello stesso progetto su un GitHub finto. "altro" fa da automazione."""
    remoto = tmp_path / "remoto.git"
    subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(remoto)], check=True)
    copie = []
    for nome in ("pc", "altro"):
        copia = tmp_path / nome
        subprocess.run(["git", "clone", "-q", str(remoto), str(copia)], check=True, capture_output=True)
        for chiave, valore in [("user.name", "t"), ("user.email", "t@t"), ("core.autocrlf", "false")]:
            _git(copia, "config", chiave, valore)
        if nome == "pc":
            _git(copia, "checkout", "-q", "-B", "main")
            _commit(copia, DATI, "v1")
            _commit(copia, "programma.py", "v1")
            _git(copia, "push", "-q", "-u", "origin", "main")
        copie.append(copia)
    return copie


def _allinea(pc):
    return pubblica.allinea(pc, pc / DATI)


def test_niente_di_nuovo(due_copie):
    pc, _ = due_copie
    assert _allinea(pc) == (True, "")
    _scrivi(pc, DATI, "scansione non pubblicata")   # risposto "N" la volta prima: si può rifare
    assert _allinea(pc) == (True, "")


def test_solo_dati_nuovi_si_allinea(due_copie):
    pc, altro = due_copie
    _commit(altro, DATI, "v2")
    _git(altro, "push", "-q")
    riuscito, spiegazione = _allinea(pc)
    assert riuscito and "presi da GitHub" in spiegazione
    assert (pc / DATI).read_text() == "v2"


def test_altri_file_nuovi_si_ferma(due_copie):
    pc, altro = due_copie
    _commit(altro, DATI, "v2")
    _commit(altro, "programma.py", "v2")
    _git(altro, "push", "-q")
    riuscito, spiegazione = _allinea(pc)
    assert not riuscito and "programma.py" in spiegazione
    assert (pc / DATI).read_text() == "v1"


def test_commit_locali_si_ferma(due_copie):
    pc, _ = due_copie
    _commit(pc, "programma.py", "v2")
    riuscito, spiegazione = _allinea(pc)
    assert not riuscito and "mai pubblicati" in spiegazione


@pytest.mark.parametrize("nome", [DATI, "programma.py"])
def test_modifiche_non_pubblicate_si_ferma(due_copie, nome):
    pc, altro = due_copie
    _commit(altro, DATI, "v2")
    _git(altro, "push", "-q")
    _scrivi(pc, nome, "modificato qui")
    riuscito, spiegazione = _allinea(pc)
    assert not riuscito and "non pubblicate" in spiegazione
    assert (pc / nome).read_text() == "modificato qui"


def test_altro_ramo_si_ferma(due_copie):
    pc, _ = due_copie
    _git(pc, "checkout", "-q", "-b", "lavoro")
    riuscito, spiegazione = _allinea(pc)
    assert not riuscito and "lavoro" in spiegazione


def test_github_non_raggiungibile_si_ferma(due_copie, tmp_path):
    pc, _ = due_copie
    _git(pc, "remote", "set-url", "origin", str(tmp_path / "non_esiste.git"))
    assert not _allinea(pc)[0]


def test_github_andato_avanti_push_rifiutato_senza_forzare(due_copie):
    pc, altro = due_copie
    _commit(altro, "programma.py", "v2")
    _git(altro, "push", "-q")
    _scrivi(pc, DATI, "nuovi")
    prima = _git(pc, "rev-parse", "HEAD")
    riuscito, spiegazione = pubblica.pubblica(pc, pc / DATI, datetime.date(2027, 1, 5))
    assert not riuscito and "push" in spiegazione
    assert _git(pc, "rev-parse", "HEAD") == prima, "nessun commit rimasto a metà"
    assert (pc / DATI).read_text() == "nuovi" and pubblica.da_pubblicare(pc, pc / DATI)
    assert _git(altro, "ls-remote", "origin", "main").split()[0] == _git(altro, "rev-parse", "HEAD")
