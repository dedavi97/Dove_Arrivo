const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { validaRete, formattaData, segmentiUnici, ErroreRete } = require("../docs/rete.js");
const { changelogInHtml, escapeHtml, raggioStazione } = require("../docs/app.js");

const RADICE = path.join(__dirname, "..");

function rete(extra = {}) {
  return {
    meta: { tipo: "Dove_Arrivo_Rete", formato_versione: 1, data_aggiornamento: "2026-10-26", perimetro: "Piemonte" },
    stazioni: [],
    treni: [],
    ...extra,
  };
}

test("validaRete accetta una rete corretta", () => {
  const r = rete();
  assert.strictEqual(validaRete(r), r);
});

test("validaRete rifiuta tipo sconosciuto con messaggio chiaro", () => {
  assert.throws(() => validaRete({ meta: { tipo: "Altro" } }), (e) => e instanceof ErroreRete && /non riconosciuto/.test(e.titolo));
  assert.throws(() => validaRete(null), ErroreRete);
  assert.throws(() => validaRete("testo"), ErroreRete);
});

test("validaRete rifiuta un'altra versione di formato, senza convertire", () => {
  const r = rete();
  r.meta.formato_versione = 2;
  assert.throws(() => validaRete(r), (e) => /formato 2/.test(e.dettaglio) && /solo il formato 1/.test(e.dettaglio));
});

test("validaRete rifiuta file senza stazioni o treni", () => {
  assert.throws(() => validaRete({ meta: rete().meta }), /incompleto/);
});

test("formattaData", () => {
  assert.strictEqual(formattaData("2026-10-26"), "26/10/2026");
  assert.strictEqual(formattaData(undefined), "data sconosciuta");
});

test("segmentiUnici conta una sola volta A-B e B-A", () => {
  const f = (...ids) => ids.map((stazione, i) => ({ stazione, minuti_dalla_partenza: i * 10 }));
  const r = rete({
    treni: [
      { numero: "1", categoria: "REG", fermate: f("A", "B", "C") },
      { numero: "2", categoria: "REG", fermate: f("C", "B", "A") },
      { numero: "3", categoria: "RV", fermate: f("A", "C") },
    ],
  });
  assert.deepStrictEqual(segmentiUnici(r), [["A", "B"], ["B", "C"], ["A", "C"]]);
});

test("changelogInHtml: titoli, voci su più righe, codice, niente HTML iniettato", () => {
  const md = "# Changelog\n\nIntro.\n\n## 0.2.0 — 26/10/2026\n- Prima voce\n  che continua\n- Usa `rete.json` <b>\n\n## 0.1.0 — 25/10/2026\n- Altra\n";
  assert.strictEqual(
    changelogInHtml(md),
    "<h4>0.2.0 — 26/10/2026</h4><ul><li>Prima voce che continua</li><li>Usa <code>rete.json</code> &lt;b&gt;</li></ul>" +
      "<h4>0.1.0 — 25/10/2026</h4><ul><li>Altra</li></ul>"
  );
});

test("escapeHtml", () => {
  assert.strictEqual(escapeHtml(`Castello d'Annone <&>`), "Castello d&#39;Annone &lt;&amp;&gt;");
});

test("raggioStazione cresce con lo zoom", () => {
  assert.ok(raggioStazione(6) < raggioStazione(7));
  assert.ok(raggioStazione(7) < raggioStazione(8));
  assert.ok(raggioStazione(8) < raggioStazione(10));
  assert.ok(raggioStazione(10) < raggioStazione(12));
});

test("il rete.json pubblicato è valido e coerente", () => {
  const dati = JSON.parse(fs.readFileSync(path.join(RADICE, "docs", "data", "rete.json"), "utf8"));
  validaRete(dati);
  const ids = new Set(dati.stazioni.map((s) => s.id));
  assert.strictEqual(dati.meta.conteggi.stazioni, dati.stazioni.length);
  assert.strictEqual(dati.meta.conteggi.treni, dati.treni.length);
  for (const t of dati.treni) {
    for (const f of t.fermate) assert.ok(ids.has(f.stazione), `treno ${t.numero}: stazione ${f.stazione} mancante`);
  }
});

test("le novità mostrate dal sito coincidono con CHANGELOG.md", () => {
  const radice = fs.readFileSync(path.join(RADICE, "CHANGELOG.md"), "utf8");
  const sito = fs.readFileSync(path.join(RADICE, "docs", "CHANGELOG.md"), "utf8");
  assert.strictEqual(sito, radice, "copia CHANGELOG.md in docs/CHANGELOG.md");
});

test("filtro abitanti: visibilità e testo della soglia", () => {
  const { stazioneVisibile, testoSoglia, SOGLIE_ABITANTI } = require("../docs/app.js");
  assert.strictEqual(SOGLIE_ABITANTI[0], 0);
  assert.ok(SOGLIE_ABITANTI.every((v, i) => i === 0 || v > SOGLIE_ABITANTI[i - 1]));
  assert.ok(stazioneVisibile({ id: "a", abitanti: 5000 }, 5000, null));
  assert.ok(!stazioneVisibile({ id: "a", abitanti: 4999 }, 5000, null));
  assert.ok(stazioneVisibile({ id: "a", abitanti: 10 }, 5000, "a"), "la partenza resta visibile");
  assert.ok(stazioneVisibile({ id: "x" }, 500000, null), "senza dato (estero) resta visibile");
  assert.strictEqual(testoSoglia(0), "tutti");
  assert.strictEqual(testoSoglia(20000), "20.000");
});

test("cercaStazioni: accenti, punteggiatura e ordine dei risultati", () => {
  const { cercaStazioni, normalizzaNome } = require("../docs/rete.js");
  const stazioni = ["Asti", "Isola d'Asti", "Castello d'Annone", "S.Damiano d'Asti", "Pastìcceria"].map((nome, i) => ({ id: String(i), nome }));
  assert.strictEqual(normalizzaNome("S.Damiano d'Asti"), "s damiano d asti");
  assert.deepStrictEqual(cercaStazioni(stazioni, "asti").map((s) => s.nome), ["Asti", "Isola d'Asti", "S.Damiano d'Asti", "Pastìcceria"]);
  assert.deepStrictEqual(cercaStazioni(stazioni, "d asti").map((s) => s.nome), ["Isola d'Asti", "S.Damiano d'Asti"]);
  assert.deepStrictEqual(cercaStazioni(stazioni, "   "), []);
  assert.strictEqual(cercaStazioni(stazioni, "a", 2).length, 2);
});

test("nelPerimetro: Italia esclude solo l'estero, una regione solo sé stessa", () => {
  const { nelPerimetro } = require("../docs/app.js");
  assert.ok(nelPerimetro({ regione: "Sicilia" }, "Italia"));
  assert.ok(!nelPerimetro({ regione: "Estero" }, "Italia"));
  assert.ok(nelPerimetro({ regione: "Piemonte" }, "Piemonte"));
  assert.ok(!nelPerimetro({ regione: "Liguria" }, "Piemonte"));
});

function globaliScheda() {
  const P = require("../docs/percorsi.js");
  Object.assign(global, {
    formattaOrario: P.formattaOrario, formattaDurata: P.formattaDurata, testoIntervallo: P.testoIntervallo,
    SOGLIA_TRATTA_RARA: P.SOGLIA_TRATTA_RARA, SCARTO_PIU_VELOCE: P.SCARTO_PIU_VELOCE,
    formattaData: require("../docs/rete.js").formattaData,
  });
}

test("htmlDiretti: gruppi per tipo di treno, avviso se pochi, elenco lungo a scomparsa", () => {
  globaliScheda();
  const { htmlDiretti } = require("../docs/app.js");
  const giorni = ["2026-11-04", "2026-11-25"];
  const gruppo = (categoria, min, max, orari) => ({ categoria, min, max, orari });
  const orariRari = [401, 440, 1075, 1135, 1195];
  const rara = htmlDiretti({ giorno: 1, orari: orariRari, gruppi: [gruppo("RV", 27, 31, [440, 1075, 1135, 1195]), gruppo("SFM", 38, 38, [401])] }, giorni);
  assert.match(rara, /⚠/);
  assert.match(rara, /5 diretti al giorno/);
  assert.match(rara, /<strong>RV<\/strong> · 27-31 min · 4 corse: 07:20, 17:55, 18:55, 19:55/);
  assert.match(rara, /<strong>SFM<\/strong> · 38 min · 1 corsa: 06:41/);
  assert.ok(rara.indexOf(">RV<") < rara.indexOf(">SFM<"), "il gruppo più frequente in alto");
  assert.match(rara, /Pochi treni: controlla l'orario/);
  assert.match(rara, /mercoledì 25\/11/);
  const sei = [360, 420, 480, 540, 600, 660];
  const normale = htmlDiretti({ giorno: 0, orari: sei, gruppi: [gruppo("REG", 20, 20, sei)] }, giorni);
  assert.doesNotMatch(normale, /⚠|<details/);
  const venti = Array.from({ length: 20 }, (_, i) => 300 + 30 * i);
  const molti = htmlDiretti({ giorno: 0, orari: venti, gruppi: [gruppo("S5", 40, 42, venti)] }, giorni);
  assert.match(molti, /<details class="gruppo"><summary><strong>S5<\/strong> · 40-42 min · 20 corse<\/summary>/);
  assert.strictEqual(htmlDiretti(null, giorni), "");
});

test("htmlTempi: tipico in grande, più veloce solo se conviene, al meglio coi cambi", () => {
  globaliScheda();
  global.testoCambi = require("../docs/app.js").testoCambi;
  const { htmlTempi } = require("../docs/app.js");
  const diretto = (tipico, durata, partenza, meglio = durata) => ({
    tipico, meglio, tratte: [{ riassunto: { piuVeloce: { durata, partenza } } }],
  });
  const lungo = htmlTempi(diretto(23, 15, 1224));
  assert.match(lungo, /<strong>23 min<\/strong> diretto/);
  assert.match(lungo, /il più veloce 15 min alle 20:24/);
  assert.match(lungo, /La mappa usa il treno più veloce; di solito ci vogliono 23 min/);
  const vicino = htmlTempi(diretto(28, 27, 1075));   // meno di 3 minuti: niente righe in più
  assert.doesNotMatch(vicino, /più veloce/);
  const uguale = htmlTempi(diretto(35, 35, 330));
  assert.doesNotMatch(uguale, /più veloce|al meglio/);
  const conCambio = htmlTempi({ tipico: 90, meglio: 70, tratte: [{ riassunto: null }, { riassunto: null }] });
  assert.match(conCambio, /<strong>1 h 30<\/strong> 1 cambio/);
  assert.match(conCambio, /al meglio 1 h 10/);
  const cambioUguale = htmlTempi({ tipico: 70, meglio: 70, tratte: [{ riassunto: null }, { riassunto: null }] });
  assert.doesNotMatch(cambioUguale, /al meglio/);
});

test("fonti: elenco con validità, avviso se scaduta, operatore per nome", () => {
  global.formattaData = require("../docs/rete.js").formattaData;
  const { htmlFonti, fonteDi } = require("../docs/app.js");
  const meta = {
    fonte: "Orario Trenord: Regione Lombardia <CC-BY>",
    fonti: [
      { nome: "Trenitalia", treni: 2082, validita_dal: "2026-10-24", validita_al: "2027-12-11", scaduta: false },
      { nome: "Trenord", treni: 343, validita_dal: "2026-07-26", validita_al: "2026-12-12", scaduta: true },
    ],
  };
  const html = htmlFonti(meta, "2026-12-13");
  assert.match(html, /Trenitalia<\/strong>: 2082 treni, orario valido dal 24\/10\/2026 al 11\/12\/2027<\/li>/);
  assert.match(html, /Trenord<\/strong>: 343 treni.*orario scaduto/);
  assert.match(html, /&lt;CC-BY&gt;/);
  assert.strictEqual(htmlFonti({ fonte: "solo testo" }), "solo testo");
  assert.strictEqual(fonteDi({ meta }, "Trenord").scaduta, true);
  assert.strictEqual(fonteDi({ meta }, undefined), null);
});

test("orario scaduto: conta la data di oggi, non il momento della scansione", () => {
  global.formattaData = require("../docs/rete.js").formattaData;
  const { orarioScaduto, oggiIso, htmlFonti, htmlScaduta } = require("../docs/app.js");
  const fonte = { nome: "Trenord", treni: 343, validita_dal: "2026-07-26", validita_al: "2026-12-12", scaduta: false };
  assert.ok(!orarioScaduto(fonte, "2026-12-12"), "l'ultimo giorno è ancora valido");
  assert.ok(orarioScaduto(fonte, "2026-12-13"));
  assert.ok(!orarioScaduto({ ...fonte, validita_al: "2027-12-11", scaduta: true }, "2026-12-13"), "scaduta del file non conta");
  assert.ok(!orarioScaduto(null, "2026-12-13") && !orarioScaduto({ nome: "X" }, "2026-12-13"));
  assert.doesNotMatch(htmlFonti({ fonti: [fonte] }, "2026-12-12"), /scaduto/);
  assert.match(htmlFonti({ fonti: [fonte] }, "2026-12-13"), /orario scaduto/);
  assert.strictEqual(htmlScaduta(fonte, "2026-12-12"), "");
  assert.match(htmlScaduta(fonte, "2026-12-13"), /Orario Trenord scaduto il 12\/12\/2026/);
  assert.strictEqual(oggiIso(new Date(2027, 0, 5, 0, 30)), "2027-01-05", "ora locale, non UTC");
});

test("lineaFermate: segue i tracciati nei due versi, dritta dove mancano", () => {
  const { indiceTracciati, lineaFermate } = require("../docs/rete.js");
  const coord = { A: [0, 0], B: [0, 10], C: [0, 20] };
  const tracciati = indiceTracciati({ tracciati: [["A", "B", [[1, 3], [1, 6]]]] });
  const c = (id) => coord[id];
  assert.deepStrictEqual(lineaFermate(["A", "B", "C"], c, tracciati), [[0, 0], [1, 3], [1, 6], [0, 10], [0, 20]]);
  assert.deepStrictEqual(lineaFermate(["B", "A"], c, tracciati), [[0, 10], [1, 6], [1, 3], [0, 0]]);
  assert.deepStrictEqual(lineaFermate(["C"], c, tracciati), [[0, 20]]);
  assert.strictEqual(indiceTracciati({}).size, 0);
});

test("filtro aziende: treni ammessi e stazioni servite", () => {
  const { aziendaAmmessa, stazioniServite, ORE_MAX } = require("../docs/app.js");
  const f = (...ids) => ids.map((stazione) => ({ stazione, minuti_dalla_partenza: 0 }));
  const rete = {
    treni: [
      { operatore: "Trenitalia", fermate: f("A", "B") },
      { operatore: "Trenord", fermate: f("B", "C") },
      { fermate: f("D", "E") }, // dati vecchi senza operatore: sempre ammesso
    ],
  };
  assert.ok(aziendaAmmessa(rete.treni[0], ["Trenord"]));
  assert.ok(!aziendaAmmessa(rete.treni[1], ["Trenord"]));
  assert.ok(aziendaAmmessa(rete.treni[2], ["Trenord", "Trenitalia"]));
  assert.deepStrictEqual([...stazioniServite(rete, (t) => aziendaAmmessa(t, ["Trenord"]))].sort(), ["A", "B", "D", "E"]);
  assert.strictEqual(ORE_MAX, 12);
  const html = fs.readFileSync(path.join(RADICE, "docs", "index.html"), "utf8");
  assert.match(html, /id="ore" type="range" min="0.5" max="12"/, "il cursore arriva a ORE_MAX");
});
