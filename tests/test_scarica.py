"""Download: quando si riprova, quando no, e la copia vecchia che resta intatta. Non usa internet."""
import email.message
import io
import urllib.error
import zipfile

import pytest

from scanner import scarica


class Risposta(io.BytesIO):
    def __init__(self, contenuto, lunghezza=None):
        super().__init__(contenuto)
        self.headers = {"Content-Length": str(len(contenuto) if lunghezza is None else lunghezza)}


def _errore(codice, retry_after=None):
    intestazioni = email.message.Message()
    if retry_after is not None:
        intestazioni["Retry-After"] = retry_after
    return urllib.error.HTTPError("http://x", codice, "prova", intestazioni, None)


def _zip(testo="ciao"):
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w") as z:
        z.writestr("a.txt", testo)
    return memoria.getvalue()


@pytest.fixture
def sito(tmp_path, monkeypatch):
    """sito(risposta1, risposta2...) -> (richieste fatte, attese fatte)."""
    monkeypatch.setattr(scarica, "CACHE", tmp_path)

    def prepara(*risposte):
        coda, richieste, attese = list(risposte), [], []

        def urlopen(richiesta, timeout):
            richieste.append(richiesta.full_url)
            r = coda.pop(0)
            if isinstance(r, Exception):
                raise r
            return r
        monkeypatch.setattr(scarica.urllib.request, "urlopen", urlopen)
        monkeypatch.setattr(scarica.time, "sleep", attese.append)
        return richieste, attese
    return prepara


@pytest.mark.parametrize("codice", [400, 401, 403, 410])
def test_un_rifiuto_non_si_ritenta(sito, codice):
    richieste, attese = sito(_errore(codice))
    with pytest.raises(ConnectionError, match=str(codice)):
        scarica.scarica_testo("http://x")
    assert len(richieste) == 1 and attese == []


def test_404_non_si_ritenta(sito):
    richieste, _ = sito(_errore(404))
    with pytest.raises(FileNotFoundError):
        scarica.scarica_testo("http://x")
    assert len(richieste) == 1


@pytest.mark.parametrize("guasto", [_errore(503), _errore(500), _errore(429), urllib.error.URLError("rete giù"), TimeoutError()])
def test_guasti_passeggeri_si_ritentano(sito, guasto):
    richieste, attese = sito(guasto, Risposta(b"bene"))
    assert scarica.scarica_testo("http://x") == "bene"
    assert len(richieste) == 2 and attese == [5]


def test_dopo_quattro_tentativi_rinuncia(sito):
    richieste, attese = sito(*[_errore(503) for _ in range(4)])
    with pytest.raises(ConnectionError, match="4 tentativi"):
        scarica.scarica_testo("http://x")
    assert len(richieste) == 4 and attese == [5, 15, 45]


def test_retry_after_rispettato(sito):
    _, attese = sito(_errore(429, "30"), _errore(503, "1"), Risposta(b"bene"))
    scarica.scarica_testo("http://x")
    assert attese == [30, 15], "mai prima di quanto chiede il sito"


def test_retry_after_con_data_o_illeggibile():
    assert scarica._secondi_richiesti(_errore(503, "Fri, 01 Jan 2100 00:00:00 GMT")) > 1000
    assert scarica._secondi_richiesti(_errore(503, "Fri, 01 Jan 2010 00:00:00 GMT")) == 0
    assert scarica._secondi_richiesti(_errore(503, "boh")) == 0


def test_retry_after_troppo_lungo_rinuncia(sito):
    richieste, attese = sito(_errore(503, "3600"))
    with pytest.raises(ConnectionError, match="3600"):
        scarica.scarica_testo("http://x")
    assert len(richieste) == 1 and attese == []


def test_zip_valido_sostituisce_la_copia(sito, tmp_path):
    sito(Risposta(_zip()))
    (tmp_path / "orario.zip").write_bytes(b"vecchio")
    scarica.scarica_file("http://x", "orario.zip")
    assert zipfile.is_zipfile(tmp_path / "orario.zip")


@pytest.mark.parametrize("nome", ["orario.zip", "confini.geojson"])
def test_pagina_di_errore_al_posto_del_file(sito, tmp_path, nome):
    richieste, _ = sito(Risposta(b"<html>Errore</html>"))
    (tmp_path / nome).write_bytes(b"vecchio")
    with pytest.raises(ConnectionError, match="non è un file"):
        scarica.scarica_file("http://x", nome)
    assert (tmp_path / nome).read_bytes() == b"vecchio"
    assert not (tmp_path / (nome + ".part")).exists() and len(richieste) == 1


def test_download_troncato_si_ritenta(sito, tmp_path):
    intero = _zip()
    richieste, _ = sito(Risposta(intero[:20], len(intero)), Risposta(intero))
    scarica.scarica_file("http://x", "orario.zip")
    assert (tmp_path / "orario.zip").read_bytes() == intero and len(richieste) == 2
