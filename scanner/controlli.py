"""I controlli prima di pubblicare: la rete nuova è credibile rispetto a quella pubblicata?

In automatico un solo blocco ferma la pubblicazione; con Aggiorna_Dati.bat si mostrano e decide Davide.
"""
import datetime
from collections import Counter

from .regioni import ESTERO

FONTI_RICHIESTE = ("Trenitalia", "Trenord")
CALO_MASSIMO = 10       # per cento: treni, stazioni, treni di una fonte
REGIONE_MINIMA = 20     # stazioni: sotto, bastano pochi lavori per dimezzare una regione
ETA_MASSIMA_GIORNI = 45
COLLEGAMENTI = [        # diretti che devono esserci sempre; uno solo mancante può essere un cantiere
    ("Torino Porta Nuova", "Asti"),
    ("Torino Porta Nuova", "Milano Centrale"),
    ("Milano Centrale", "Bergamo"),
    ("Milano Cadorna", "Como Lago"),
    ("Roma Termini", "Napoli Centrale"),
    ("Bari Centrale", "Lecce"),
    ("Palermo Centrale", "Messina Centrale"),
]
COLLEGAMENTI_PER_BLOCCARE = 2


def treni_per_fonte(rete):
    return Counter(t.get("operatore", "") for t in rete["treni"])


def stazioni_per_regione(rete):
    return Counter(s["regione"] for s in rete["stazioni"])


def _troppo_calo(prima, ora):
    return ora * 100 < prima * (100 - CALO_MASSIMO)


def collegamenti_mancanti(rete):
    nomi = {s["id"]: s["nome"] for s in rete["stazioni"]}
    mancanti = set(COLLEGAMENTI)
    for treno in rete["treni"]:
        fermate = [nomi[f["stazione"]] for f in treno["fermate"]]
        mancanti -= {(a, b) for a, b in mancanti if a in fermate and b in fermate[fermate.index(a) + 1:]}
    return [c for c in COLLEGAMENTI if c in mancanti]


def controlla(pubblicata, nuova):
    """Restituisce (blocchi, avvisi): elenchi di frasi con i numeri prima e dopo."""
    blocchi, avvisi = [], []
    fonti_prima, fonti_ora = treni_per_fonte(pubblicata), treni_per_fonte(nuova)
    for nome in FONTI_RICHIESTE:
        if not fonti_ora[nome]:
            blocchi.append(f"Fonte mancante: {nome} non ha nessun treno (prima {fonti_prima[nome]})")
    conteggi = [
        ("treni totali", len(pubblicata["treni"]), len(nuova["treni"])),
        ("stazioni totali", len(pubblicata["stazioni"]), len(nuova["stazioni"])),
    ] + [(f"treni {nome}", n, fonti_ora[nome]) for nome, n in sorted(fonti_prima.items()) if nome and fonti_ora[nome]]
    for cosa, prima, ora in conteggi:
        if _troppo_calo(prima, ora):
            blocchi.append(f"Calo oltre il {CALO_MASSIMO}%: {cosa} da {prima} a {ora} (-{100 * (1 - ora / prima):.1f}%)")
    regioni_ora = stazioni_per_regione(nuova)
    for regione, prima in sorted(stazioni_per_regione(pubblicata).items()):
        if regione != ESTERO and prima >= REGIONE_MINIMA and regioni_ora[regione] * 2 < prima:
            blocchi.append(f"Regione più che dimezzata: {regione} da {prima} a {regioni_ora[regione]} stazioni")
    mancanti = collegamenti_mancanti(nuova)
    if mancanti:
        frase = f"Collegamenti diretti mancanti ({len(mancanti)} su {len(COLLEGAMENTI)}): " + ", ".join(f"{a} → {b}" for a, b in mancanti)
        if len(mancanti) >= COLLEGAMENTI_PER_BLOCCARE:
            blocchi.append(frase)
        else:
            avvisi.append(f"{frase}. Uno solo può dipendere da lavori sulla linea")
    return blocchi, avvisi


def avviso_eta(nome, pubblicato, oggi):
    """Avviso se l'orario è stato preparato da troppo tempo (None = data non leggibile)."""
    if pubblicato is None:
        return f"{nome}: non riesco a leggere quando è stato preparato l'orario"
    giorni = (oggi - pubblicato).days
    if giorni > ETA_MASSIMA_GIORNI:
        return (f"ATTENZIONE {nome}: l'orario è fermo al {pubblicato:%d/%m/%Y} ({giorni} giorni fa). "
                "Chi lo converte potrebbe aver smesso: controllare github.com/deryclem/trenitalia-gtfs")
    return None
