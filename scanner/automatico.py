"""L'aggiornamento senza domande (GitHub Actions): esito e avvisi in cima alla pagina dell'esecuzione."""
import os

from . import controlli

SE_CALO = "Se è un cambio orario vero, lancia Aggiorna_Dati.bat e pubblica a mano."
SE_ERRORE = ("Spesso è un guasto passeggero: riprova più tardi da Actions → Aggiorna i dati → Run workflow. "
             "Se succede ancora, chiedi a Claude Code di guardare.")
AVVISI_IN_EVIDENZA = 9  # GitHub mostra al massimo 10 avvisi per passaggio; gli altri stanno nel riepilogo


def su_github():
    return os.environ.get("GITHUB_ACTIONS") == "true"


def evidenzia(tipo, testo):
    """tipo = "error" o "warning": su GitHub diventa un riquadro nella pagina dell'esecuzione."""
    if su_github():
        pulito = testo.replace("%", "%25").replace("\r", "").replace("\n", "%0A")
        print(f"::{tipo}::{pulito}")
    else:
        print(f"  {'BLOCCO' if tipo == 'error' else 'AVVISO'}: {testo}")


def _aggiungi(variabile, testo):
    percorso = os.environ.get(variabile)
    if percorso:
        with open(percorso, "a", encoding="utf-8") as file:
            file.write(testo + "\n")


def scrivi_riepilogo(testo):
    _aggiungi("GITHUB_STEP_SUMMARY", testo)


def scrivi_uscita(nome, valore):
    """Un valore per i passaggi successivi del workflow."""
    _aggiungi("GITHUB_OUTPUT", f"{nome}={valore}")


def _tabella(pubblicata, nuova):
    righe = [("Treni", len(pubblicata["treni"]), len(nuova["treni"])),
             ("Stazioni", len(pubblicata["stazioni"]), len(nuova["stazioni"]))]
    for prefisso, conta in (("Treni ", controlli.treni_per_fonte), ("Stazioni ", controlli.stazioni_per_regione)):
        prima, ora = conta(pubblicata), conta(nuova)
        righe += [(prefisso + k, prima[k], ora[k]) for k in sorted(set(prima) | set(ora))]
    return ["| | Online prima | Ora |", "|---|---:|---:|"] + [f"| {a} | {b} | {c} |" for a, b, c in righe]


def riepilogo(pubblicata, nuova, blocchi, avvisi, cosa_fare):
    righe = ["## " + ("❌ Dati NON aggiornati: online restano quelli di prima" if blocchi else "✅ Controlli sui dati passati"), ""]
    if blocchi:
        righe += [f"- {b}" for b in blocchi] + ["", f"**Cosa fare:** {cosa_fare}", ""]
    righe += [f"### Avvisi: {len(avvisi) or 'nessuno'}", ""] + [f"- {a}" for a in avvisi] + [""]
    if pubblicata and nuova:
        righe += _tabella(pubblicata, nuova)
    return "\n".join(righe) + "\n"


def racconta(pubblicata, nuova, blocchi, avvisi, cosa_fare):
    print("\nESITO DEI CONTROLLI")
    for b in blocchi:
        evidenzia("error", f"{b}. {cosa_fare}")
    importanti = sorted(avvisi, key=lambda a: not a.startswith("ATTENZIONE"))
    for a in importanti[:AVVISI_IN_EVIDENZA]:
        evidenzia("warning", a)
    if not blocchi:
        print("  Tutti i controlli passati.")
    scrivi_riepilogo(riepilogo(pubblicata, nuova, blocchi, importanti, cosa_fare))
