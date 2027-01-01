"""Aggiornamento automatico: controlli prima di pubblicare, fonti mancanti, file dati intatto dopo un blocco."""
import datetime
import subprocess
from pathlib import Path

import pytest

from scanner import __main__ as programma
from scanner import automatico, controlli, fonti, regioni, rete, scarica
from scanner.gtfs import Stazione
from test_fonti import _gtfs_trenord

OGGI = datetime.date(2026, 10, 27)


def _rete(per_regione=None, trenitalia=900, trenord=100):
    """Rete finta: i collegamenti richiesti ci sono tutti; il resto sono treni e stazioni di riempimento."""
    nomi = sorted({n for coppia in controlli.COLLEGAMENTI for n in coppia})
    stazioni = [{"id": n, "nome": n, "regione": "Base"} for n in nomi]
    for regione, quante in (per_regione or {"Alfa": 300, "Beta": 40, "Gamma": 10}).items():
        stazioni += [{"id": f"{regione}{k}", "nome": f"{regione} {k}", "regione": regione} for k in range(quante)]
    treni = [{"numero": str(k), "operatore": "Trenitalia", "fermate": [{"stazione": a}, {"stazione": "Alfa0"}, {"stazione": b}]}
             for k, (a, b) in enumerate(controlli.COLLEGAMENTI)]
    treni += [{"numero": "x", "operatore": "Trenitalia", "fermate": [{"stazione": "Alfa0"}]}] * (trenitalia - len(treni))
    treni += [{"numero": "y", "operatore": "Trenord", "fermate": [{"stazione": "Alfa0"}]}] * trenord
    return {"meta": {"tipo": rete.TIPO, "formato_versione": 1}, "stazioni": stazioni, "treni": treni}


# --- i controlli ---------------------------------------------------------------------

def test_rete_uguale_passa():
    assert controlli.controlla(_rete(), _rete()) == ([], [])


@pytest.mark.parametrize("trenitalia, trenord, bloccati", [
    (819, 91, 0),      # -9% ovunque
    (810, 90, 0),      # -10% esatto: "oltre il 10%" no
    (801, 89, 3),      # -11% ovunque: totale, Trenitalia, Trenord
    (900, 89, 1),      # solo Trenord, il totale quasi non si muove
])
def test_calo_dei_treni(trenitalia, trenord, bloccati):
    blocchi, _ = controlli.controlla(_rete(), _rete(trenitalia=trenitalia, trenord=trenord))
    assert len(blocchi) == bloccati, blocchi


@pytest.mark.parametrize("alfa, blocca", [(91, False), (89, True)])
def test_calo_delle_stazioni(alfa, blocca):
    base = len(_rete({"Alfa": 1})["stazioni"]) - 1
    prima, ora = _rete({"Alfa": 1000 - base}), _rete({"Alfa": 10 * alfa - base})
    blocchi, _ = controlli.controlla(prima, ora)
    assert [b for b in blocchi if "stazioni totali da 1000" in b] == (blocchi if blocca else [])
    assert bool(blocchi) is blocca


def test_regione_dimezzata_blocca_anche_se_il_totale_cala_poco():
    blocchi, _ = controlli.controlla(_rete(), _rete({"Alfa": 300, "Beta": 19, "Gamma": 10}))
    assert len(blocchi) == 1 and "Beta da 40 a 19" in blocchi[0]
    assert controlli.controlla(_rete(), _rete({"Alfa": 300, "Beta": 20, "Gamma": 10}))[0] == [], "metà esatta passa"
    assert controlli.controlla(_rete(), _rete({"Alfa": 300, "Beta": 40, "Gamma": 1}))[0] == [], "regione piccola"


@pytest.mark.parametrize("nome, dati", [("Trenord", {"trenord": 0}), ("Trenitalia", {"trenitalia": 0})])
def test_fonte_senza_treni_blocca(nome, dati):
    nuova = _rete(**dati)
    nuova["treni"] = [t for t in nuova["treni"] if t["operatore"] != nome]
    assert any(f"Fonte mancante: {nome}" in b for b in controlli.controlla(_rete(), nuova)[0])


def test_collegamenti_uno_avvisa_due_bloccano():
    nuova = _rete()
    nuova["treni"][0] = nuova["treni"][-200]
    blocchi, avvisi = controlli.controlla(_rete(), nuova)
    assert blocchi == [] and "Torino Porta Nuova → Asti" in avvisi[0]
    nuova["treni"][1]["fermate"].reverse()   # solo nel verso sbagliato: non vale
    blocchi, avvisi = controlli.controlla(_rete(), nuova)
    assert len(blocchi) == 1 and "2 su 7" in blocchi[0] and avvisi == []


def test_eta_dell_orario():
    fatto = datetime.date(2026, 12, 18)
    assert controlli.avviso_eta("T", fatto, fatto + datetime.timedelta(days=45)) is None
    assert "18/12/2026" in controlli.avviso_eta("T", fatto, fatto + datetime.timedelta(days=46))
    assert "non riesco" in controlli.avviso_eta("T", None, fatto)


# --- fonti mancanti --------------------------------------------------------------------

@pytest.mark.parametrize("fonte", fonti.FONTI, ids=lambda f: f.nome)
def test_in_automatico_una_fonte_non_scaricabile_blocca_anche_con_la_copia_vecchia(tmp_path, monkeypatch, fonte):
    monkeypatch.setattr(scarica, "CACHE", tmp_path)
    (tmp_path / fonte.file).write_bytes(b"vecchio")

    def ko(*a, **k):
        raise ConnectionError("rete giù")
    monkeypatch.setattr(scarica, "scarica_testo", ko)
    monkeypatch.setattr(scarica, "scarica_file", ko)
    with pytest.raises(ConnectionError, match=f"{fonte.nome} non scaricabile"):
        fonti.prepara(fonte, [], rigido=True)
    assert fonti.prepara(fonte, []) == tmp_path / fonte.file   # a mano: copia vecchia con avviso


PUBBLICATA = {
    "meta": {"fonte": "Abitanti: ISTAT, popolazione residente al 1° gennaio 2026, CC-BY-4.0."},
    "stazioni": [{"id": "1", "nome": "Asti", "regione": "Piemonte", "comune": "Asti", "abitanti": 73000}],
}


@pytest.fixture
def senza_internet(tmp_path, monkeypatch):
    def ko(*a, **k):
        raise ConnectionError("rete giù")
    monkeypatch.setattr(scarica, "CACHE", tmp_path)
    monkeypatch.setattr(scarica, "scarica_file", ko)


def test_istat_mancante_tiene_gli_abitanti_di_prima(senza_internet):
    avvisi = []
    comune_di, anno = programma.prepara_comuni(OGGI, PUBBLICATA, avvisi)
    assert comune_di(Stazione("1", "ASTI", 0, 0)) == ("Asti", 73000) and anno == "2026"
    assert comune_di(Stazione("2", "NUOVA", 0, 0)) is None
    assert len(avvisi) == 1 and "abitanti" in avvisi[0]


def test_confini_delle_regioni_mancanti(senza_internet):
    avvisi = []
    regione_di, nuove = programma.prepara_regioni(PUBBLICATA, avvisi)
    assert regione_di(Stazione("1", "ASTI", 0, 0)) == "Piemonte" and nuove == [] and len(avvisi) == 1
    regione_di(Stazione("2", "NUOVA", 0, 0))
    assert nuove == ["NUOVA"]


# --- il giro completo ------------------------------------------------------------------

@pytest.fixture
def progetto(tmp_path, monkeypatch):
    """Progetto git con un file dati pubblicato e due orari finti (Trenord: 04/11, 25/11, 09/12/2026)."""
    radice = tmp_path / "progetto"
    file_dati = radice / "docs" / "data" / "rete.json"
    percorso = _gtfs_trenord(tmp_path, ["20261104", "20261125", "20261209"])
    monkeypatch.setattr(programma, "RADICE", radice)
    monkeypatch.setattr(programma, "FILE_DATI", file_dati)
    monkeypatch.setattr(programma, "prepara_orari", lambda avvisi, rigido: [(f, percorso) for f in fonti.FONTI])
    monkeypatch.setattr(programma, "prepara_regioni", lambda *a: ((lambda s: "Lombardia"), []))
    monkeypatch.setattr(programma, "prepara_comuni", lambda *a: ((lambda s: ("X", 1)), 2026))
    monkeypatch.setattr(fonti.TRENITALIA, "categoria", lambda route: "REG")
    monkeypatch.setattr(controlli, "COLLEGAMENTI", [])
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(tmp_path / "riepilogo.md"))
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    iniziale, _ = programma.scansiona(OGGI, None, [])
    iniziale["meta"]["data_aggiornamento"] = "2026-10-01"
    rete.scrivi_rete(file_dati, iniziale)
    for a in (["init", "-q", "-b", "main"], ["config", "user.name", "t"], ["config", "user.email", "t@t"],
              ["config", "core.autocrlf", "false"], ["add", "."], ["commit", "-q", "-m", "x"]):
        subprocess.run(["git", *a], cwd=radice, check=True)
    return file_dati, tmp_path / "riepilogo.md"


def test_automatico_passa_e_salva_la_data_anche_se_la_rete_e_identica(progetto):
    file_dati, riepilogo = progetto
    assert programma.esegui_automatico(OGGI) == 0
    assert rete.leggi_rete(file_dati)["meta"]["data_aggiornamento"] == "2026-10-27"
    assert "Controlli sui dati passati" in riepilogo.read_text(encoding="utf-8")


def test_automatico_bloccato_lascia_il_file_intatto(progetto, monkeypatch, capsys):
    file_dati, riepilogo = progetto
    prima = file_dati.read_bytes()
    monkeypatch.setattr(controlli, "controlla", lambda a, b: (["Calo del 50%"], []))
    assert programma.esegui_automatico(OGGI) == 1
    assert file_dati.read_bytes() == prima
    assert "::error::Calo del 50%25" in capsys.readouterr().out
    testo = riepilogo.read_text(encoding="utf-8")
    assert "NON aggiornati" in testo and automatico.SE_CALO in testo


def test_automatico_guasto_imprevisto_finisce_nel_riepilogo(progetto, monkeypatch):
    file_dati, riepilogo = progetto
    prima = file_dati.read_bytes()

    def rotto(*a, **k):
        raise KeyError("colonna sparita")
    monkeypatch.setattr(programma, "scansiona", rotto)
    assert programma.esegui_automatico(OGGI) == 1
    assert file_dati.read_bytes() == prima and "colonna sparita" in riepilogo.read_text(encoding="utf-8")


def test_trenord_scaduta_passa_con_avviso(progetto, tmp_path, monkeypatch, capsys):
    file_dati, _ = progetto
    nuovo = tmp_path / "trenitalia"
    nuovo.mkdir()
    attuale = _gtfs_trenord(nuovo, ["20270113", "20270203"])
    vecchio = tmp_path / "trenord.zip"
    monkeypatch.setattr(programma, "prepara_orari", lambda avvisi, rigido: [(fonti.TRENITALIA, attuale), (fonti.TRENORD, vecchio)])
    assert programma.esegui_automatico(datetime.date(2027, 1, 5)) == 0
    assert "::warning::ATTENZIONE Trenord: orario SCADUTO" in capsys.readouterr().out
    assert [f["scaduta"] for f in rete.leggi_rete(file_dati)["meta"]["fonti"]] == [False, True]


def test_orario_trenitalia_finito_blocca(progetto):
    file_dati, riepilogo = progetto
    prima = file_dati.read_bytes()
    assert programma.esegui_automatico(datetime.date(2027, 1, 5)) == 1
    assert file_dati.read_bytes() == prima
    assert "l'orario Trenitalia è scaduto il 09/12/2026" in riepilogo.read_text(encoding="utf-8")


@pytest.mark.parametrize("ambiente", [{"GITHUB_ACTIONS": "true", "GITHUB_REF": "refs/heads/prova-aggiornamento"}, {"GITHUB_ACTIONS": "", "GITHUB_REF": "refs/heads/main"}])
def test_pubblica_solo_da_main_su_github(progetto, monkeypatch, ambiente):
    for chiave, valore in ambiente.items():
        monkeypatch.setenv(chiave, valore)
    monkeypatch.setattr(programma.pubblica, "pubblica", lambda *a: pytest.fail("non doveva pubblicare"))
    assert programma.esegui_pubblicazione() == 1


def test_pubblica_senza_differenze_non_chiede_di_rifare_il_sito(progetto, tmp_path, monkeypatch):
    monkeypatch.setenv("GITHUB_REF", "refs/heads/main")
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "uscite"))
    assert programma.esegui_pubblicazione() == 0
    assert not (tmp_path / "uscite").exists()


def test_workflow_un_passaggio_saltato_non_vale_come_riuscito():
    """Nelle condizioni di GitHub un valore vuoto == '0' è vero: gli esiti devono essere parole."""
    testo = (Path(__file__).parent.parent / ".github" / "workflows" / "aggiorna_dati.yml").read_text(encoding="utf-8")
    condizioni = [r for r in testo.splitlines() if r.strip().startswith("if:")]
    assert len([c for c in condizioni if "esito == 'ok'" in c]) == 3
    assert not any("'0'" in c or "''" in c for c in condizioni)
