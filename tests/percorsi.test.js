const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../docs/percorsi.js");

// Rete di prova:
//   treno 0 (REG 1): A 0 → B 20 → C 50 → D 80
//   treno 1 (RV 2):  A 0 → C 30            (più veloce di REG 1 fino a C)
//   treno 2 (REG 3): C 0 → E 25 → F 60
//   treno 3 (REG 4): F 0 → G 10
//   treno 4 (REG 5): D 0 → C 30            (verso opposto: da C non si va a D)
function treno(numero, ...fermate) {
  return {
    numero,
    categoria: "REG",
    fermate: fermate.map(([stazione, minuti_dalla_partenza]) => ({ stazione, minuti_dalla_partenza })),
  };
}
const RETE = {
  stazioni: [],
  treni: [
    treno("1", ["A", 0], ["B", 20], ["C", 50], ["D", 80]),
    treno("2", ["A", 0], ["C", 30]),
    treno("3", ["C", 0], ["E", 25], ["F", 60]),
    treno("4", ["F", 0], ["G", 10]),
    treno("5", ["D", 0], ["C", 30]),
  ],
};
const indice = P.creaIndice(RETE);
const minuti = (mete) => Object.fromEntries([...mete].map(([s, e]) => [s, e.minuti]));

test("senza cambi: solo stazioni sullo stesso treno, il più veloce", () => {
  assert.deepStrictEqual(minuti(P.calcolaMete(indice, "A", 0, 600)), { B: 20, C: 30, D: 80 });
});

test("un cambio aggiunge le stazioni del secondo treno", () => {
  const mete = P.calcolaMete(indice, "A", 1, 600);
  // D: A→C col treno veloce (30) + cambio sul REG 1 fino a D (30) = 60, meglio del diretto (80)
  assert.deepStrictEqual(minuti(mete), { B: 20, C: 30, D: 60, E: 55, F: 90 });
  assert.deepStrictEqual(mete.get("F").tratte, [
    { treno: 1, da: 0, a: 1 },
    { treno: 2, da: 0, a: 2 },
  ]);
});

test("i cambi massimi limitano i giri", () => {
  assert.ok(!P.calcolaMete(indice, "A", 1, 600).has("G"));
  assert.strictEqual(P.calcolaMete(indice, "A", 2, 600).get("G").minuti, 100);
});

test("il tempo massimo esclude le mete troppo lontane", () => {
  assert.deepStrictEqual(minuti(P.calcolaMete(indice, "A", 3, 59)), { B: 20, C: 30, E: 55 });
  assert.strictEqual(P.calcolaMete(indice, "A", 3, 60).get("D").minuti, 60);
});

test("si va solo avanti lungo il treno", () => {
  assert.deepStrictEqual(minuti(P.calcolaMete(indice, "C", 0, 600)), { D: 30, E: 25, F: 60 });
  assert.ok(!P.calcolaMete(indice, "B", 0, 600).has("A"));
});

test("a parità di tempo vince il percorso con meno cambi", () => {
  const rete = { stazioni: [], treni: [treno("1", ["A", 0], ["B", 10], ["C", 20]), treno("2", ["B", 0], ["C", 10])] };
  const mete = P.calcolaMete(P.creaIndice(rete), "A", 3, 600);
  assert.strictEqual(mete.get("C").tratte.length, 1);
});

test("un percorso con cambio più veloce batte il diretto lento", () => {
  const rete = {
    stazioni: [],
    treni: [treno("1", ["A", 0], ["X", 100]), treno("2", ["A", 0], ["B", 10]), treno("3", ["B", 0], ["X", 20])],
  };
  assert.strictEqual(P.calcolaMete(P.creaIndice(rete), "A", 0, 600).get("X").minuti, 100);
  assert.strictEqual(P.calcolaMete(P.creaIndice(rete), "A", 1, 600).get("X").minuti, 30);
});

test("un cambio che fa risparmiare meno della soglia non batte il diretto", () => {
  const S = P.SOGLIA_CAMBIO_MINUTI;
  const rete = (diretto) => ({
    stazioni: [],
    treni: [treno("1", ["A", 0], ["X", diretto]), treno("2", ["A", 0], ["B", 5]), treno("3", ["B", 0], ["X", 25])],
  });
  // con cambio: 30 minuti
  const lento = P.calcolaMete(P.creaIndice(rete(30 + S - 1)), "A", 1, 600).get("X");
  assert.deepStrictEqual([lento.minuti, lento.tratte.length], [30 + S - 1, 1]);
  const moltoLento = P.calcolaMete(P.creaIndice(rete(30 + S)), "A", 1, 600).get("X");
  assert.deepStrictEqual([moltoLento.minuti, moltoLento.tratte.length], [30, 2]);
});

test("la soglia vale per ogni cambio in più", () => {
  // diretto 100; 1 cambio 95 (risparmio 5 < 15: no); 2 cambi 65 (risparmio 35 ≥ 2×15: sì)
  const rete = {
    stazioni: [],
    treni: [
      treno("1", ["A", 0], ["X", 100]),
      treno("2", ["A", 0], ["B", 45]), treno("3", ["B", 0], ["X", 50]),
      treno("4", ["A", 0], ["C", 20]), treno("5", ["C", 0], ["D", 20]), treno("6", ["D", 0], ["X", 25]),
    ],
  };
  const x = P.calcolaMete(P.creaIndice(rete), "A", 2, 600).get("X");
  assert.deepStrictEqual([x.minuti, x.tratte.length], [65, 3]);
  const conUnCambio = P.calcolaMete(P.creaIndice(rete), "A", 1, 600).get("X");
  assert.deepStrictEqual([conUnCambio.minuti, conUnCambio.tratte.length], [100, 1]);
});

test("l'origine non è tra le mete e una stazione sconosciuta non dà mete", () => {
  assert.ok(!P.calcolaMete(indice, "A", 3, 600).has("A"));
  assert.strictEqual(P.calcolaMete(indice, "ZZZ", 3, 600).size, 0);
});

test("tratte: fermate, minuti e resto della tratta", () => {
  const tratta = { treno: 0, da: 0, a: 1 };
  assert.deepStrictEqual(P.fermateTratta(RETE, tratta), ["A", "B"]);
  assert.strictEqual(P.minutiTratta(RETE, tratta), 20);
  assert.deepStrictEqual(P.restoTratta(RETE, tratta), ["C", "D"]);
  assert.deepStrictEqual(P.restoTratta(RETE, { treno: 0, da: 0, a: 3 }), []);
  assert.deepStrictEqual(P.provenienzaTratta(RETE, { treno: 0, da: 2, a: 3 }), ["A", "B"]);
  assert.deepStrictEqual(P.provenienzaTratta(RETE, tratta), []);
});

test("fasce di colore", () => {
  assert.strictEqual(P.fascia(59), "verde");
  assert.strictEqual(P.fascia(60), "giallo");
  assert.strictEqual(P.fascia(120), "giallo");
  assert.strictEqual(P.fascia(121), "rosso");
});

test("formattaDurata", () => {
  assert.strictEqual(P.formattaDurata(35), "35 min");
  assert.strictEqual(P.formattaDurata(60), "1 h");
  assert.strictEqual(P.formattaDurata(125), "2 h 05");
});

test("rete reale: Torino Porta Nuova → Asti diretto in meno di un'ora", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  for (const cambi of [0, 1, 3]) {
    const asti = P.calcolaMete(P.creaIndice(rete), id("Torino Porta Nuova"), cambi, 360).get(id("Asti"));
    assert.ok(asti && asti.minuti < 60 && asti.tratte.length === 1, `con ${cambi} cambi`);
  }
});

test("stazioni di cambio", () => {
  assert.deepStrictEqual(P.stazioniCambio(RETE, P.calcolaMete(indice, "A", 2, 600).get("G")), ["C", "F"]);
  assert.deepStrictEqual(P.stazioniCambio(RETE, P.calcolaMete(indice, "A", 2, 600).get("B")), []);
});

test("direttiTratta: tutte le sequenze, giorno con più corse, orari di partenza da A", () => {
  // giorni_tipo: 2. Treno 1 (A→B→C) e treno 2 (A→C, sequenza diversa) vanno entrambi da A a C.
  const rete = {
    meta: { giorni_tipo: ["2026-11-04", "2026-11-25"] },
    stazioni: [],
    treni: [
      { ...treno("1", ["A", 0], ["B", 10], ["C", 20]), profili: [[0, 11, 20]], corse: [[600, 0, 3], [660, 0, 2]] },
      { ...treno("2", ["A", 0], ["C", 15]), profili: [[0, 15]], corse: [[400, 0, 3]] },
      { ...treno("3", ["C", 0], ["A", 20]), profili: [[0, 20]], corse: [[500, 0, 3]] }, // verso opposto: non conta
    ],
  };
  const ind = P.creaIndice(rete);
  // giorno 0: 400, 600; giorno 1: 400, 600, 660 → vince il giorno 1
  assert.deepStrictEqual(P.direttiTratta(ind, "A", "C"), { giorno: 1, orari: [400, 600, 660] });
  // da B: partenza = inizio + 11 (profilo), solo il treno 1
  assert.deepStrictEqual(P.direttiTratta(ind, "B", "C"), { giorno: 1, orari: [611, 671] });
  assert.deepStrictEqual(P.direttiTratta(ind, "C", "B"), { giorno: 0, orari: [] });
  assert.strictEqual(P.direttiTratta(P.creaIndice({ meta: {}, stazioni: [], treni: [] }), "A", "C"), null);
});

test("formattaOrario", () => {
  assert.strictEqual(P.formattaOrario(401), "06:41");
  assert.strictEqual(P.formattaOrario(1450), "00:10");
});

test("rete reale: Torino Porta Nuova → Racconigi, 5 diretti (06:41, 07:20, 17:55, 18:55, 19:55)", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const diretti = P.direttiTratta(P.creaIndice(rete), id("Torino Porta Nuova"), id("Racconigi"));
  assert.deepStrictEqual(diretti.orari.map(P.formattaOrario), ["06:41", "07:20", "17:55", "18:55", "19:55"]);
  assert.ok(diretti.orari.length < P.SOGLIA_TRATTA_RARA);
});

test("creaIndice con filtro: i treni esclusi non si usano, gli indici restano", () => {
  const ind = P.creaIndice(RETE, (t) => t.numero !== "2"); // senza il RV veloce A→C
  const mete = P.calcolaMete(ind, "A", 0, 600);
  assert.strictEqual(mete.get("C").minuti, 50);              // solo col REG 1
  assert.strictEqual(mete.get("C").tratte[0].treno, 0);      // indice di rete.treni
});

test("percorsoAlternativo: senza i treni della tratta rara si passa dal cambio", () => {
  const rete = {
    stazioni: [],
    treni: [
      treno("D", ["A", 0], ["X", 27]),               // diretto raro
      treno("E", ["Z", 0], ["A", 10], ["X", 40]),    // altro treno che fa A→X: escluso anche lui
      treno("1", ["A", 0], ["B", 21]),
      treno("2", ["B", 0], ["X", 7]),
    ],
  };
  const tutti = () => true;
  const alt = P.percorsoAlternativo(rete, tutti, "A", "X", [["A", "X"]], 1, 600);
  assert.strictEqual(alt.minuti, 28);
  assert.deepStrictEqual(alt.tratte.map((t) => rete.treni[t.treno].numero), ["1", "2"]);
  assert.strictEqual(P.percorsoAlternativo(rete, tutti, "A", "X", [["A", "X"]], 0, 600), null); // senza cambi non c'è
  assert.strictEqual(P.percorsoAlternativo(rete, (t) => t.numero !== "2", "A", "X", [["A", "X"]], 1, 600), null);
});

test("percorsiAlternativi: cambi in stazioni diverse, entro lo scarto", () => {
  const rete = {
    stazioni: [],
    treni: [
      treno("D", ["A", 0], ["X", 27]),                  // diretto raro
      treno("1", ["A", 0], ["B", 21]), treno("2", ["B", 0], ["X", 7]),   // via B: 28
      treno("3", ["A", 0], ["C", 31]), treno("4", ["C", 0], ["X", 5]),   // via C: 36
      treno("5", ["A", 0], ["F", 60]), treno("6", ["F", 0], ["X", 10]),  // via F: 70, troppo più lunga
    ],
  };
  const alt = P.percorsiAlternativi(rete, () => true, "A", "X", [["A", "X"]], 1, 600);
  assert.deepStrictEqual(alt.map((a) => [a.minuti, P.stazioniCambio(rete, a)]), [[28, ["B"]], [36, ["C"]]]);
  assert.strictEqual(P.percorsiAlternativi(rete, () => true, "A", "X", [["A", "X"]], 1, 600, 1).length, 1);
  assert.strictEqual(P.percorsiAlternativi(rete, () => true, "A", "X", [["A", "X"]], 1, 600, 3, 60).length, 3);
});

test("calcolaMete con cambi vietati", () => {
  // senza poter cambiare in C, F (A→C→F) non si raggiunge
  assert.ok(P.calcolaMete(indice, "A", 2, 600).has("F"));
  assert.ok(!P.calcolaMete(indice, "A", 2, 600, new Set(["C"])).has("F"));
});

test("rete reale: Torino Porta Nuova → Racconigi, alternative via Carmagnola e via Cavallermaggiore", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const nomeDi = (sid) => rete.stazioni.find((s) => s.id === sid).nome;
  const alt = P.percorsiAlternativi(rete, () => true, id("Torino Porta Nuova"), id("Racconigi"),
    [[id("Torino Porta Nuova"), id("Racconigi")]], 1, 360);
  const via = alt.map((a) => P.stazioniCambio(rete, a).map(nomeDi).join(","));
  assert.ok(via.includes("Carmagnola") && via.includes("Cavallermaggiore"), via.join(" / "));
});

test("rete reale: Torino Porta Nuova → Racconigi, alternativa con cambio a Carmagnola", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const alt = P.percorsoAlternativo(rete, () => true, id("Torino Porta Nuova"), id("Racconigi"),
    [[id("Torino Porta Nuova"), id("Racconigi")]], 1, 360);
  assert.ok(alt && alt.tratte.length === 2 && alt.minuti < 45);
  const cambio = rete.treni[alt.tratte[1].treno].fermate[alt.tratte[1].da].stazione;
  assert.strictEqual(rete.stazioni.find((s) => s.id === cambio).nome, "Carmagnola");
});

test("durata di una tratta: arrivo meno partenza, senza la sosta in A", () => {
  const t = {
    numero: "1", categoria: "REG",
    fermate: [{ stazione: "A", minuti_dalla_partenza: 0 }, { stazione: "B", minuti_dalla_partenza: 28 }, { stazione: "C", minuti_dalla_partenza: 44 }],
    profili: [[0, 29, 45], [0, 30, 46]],
    arrivi: [[0, 28, 45], [0, 29, 44]],
    profilo_veloce: 1,
  };
  assert.strictEqual(P.durataCorsa(t, 0, 1, 2), 16);       // 45 − 29
  assert.strictEqual(P.durataCorsa(t, 1, 1, 2), 14);       // 44 − 30
  assert.strictEqual(P.durataVeloce(t, 1, 2), 14);        // dalla corsa più veloce del treno
  assert.strictEqual(P.durataVeloce(t, 0, 1), 29);
  assert.strictEqual(P.durataVeloce(treno("v", ["A", 0], ["B", 10]), 0, 1), 10); // dati senza arrivi
});

test("rete reale: RV 3107 Racconigi → Fossano 16 min, RV 3109 15 min", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const durata = (numero) => {
    const t = rete.treni.find((x) => x.numero === numero && x.fermate.some((f) => f.stazione === id("Racconigi")));
    const ids = t.fermate.map((f) => f.stazione);
    return P.durataVeloce(t, ids.indexOf(id("Racconigi")), ids.indexOf(id("Fossano")));
  };
  assert.strictEqual(durata("3107"), 16);
  assert.strictEqual(durata("3109"), 15);
});

test("riassuntoTratta: gruppi dal più frequente, mediana, più veloce, treno mostrato", () => {
  const conOrari = (numero, categoria, fermate, durata, partenze) => ({
    ...treno(numero, ...fermate),
    categoria,
    profili: [fermate.map(([, m]) => m)],
    arrivi: [fermate.map(([, m]) => m)],
    profilo_veloce: 0,
    corse: partenze.map((p) => [p, 0, 1]),
    durata,
  });
  const rete = {
    meta: { giorni_tipo: ["2026-11-11"] },
    stazioni: [],
    treni: [
      conOrari("10", "RV", [["A", 0], ["B", 16]], 16, [1224]),                  // raro e veloce
      conOrari("20", "SFM", [["A", 0], ["B", 23]], 23, [300, 400, 500, 600]),
      conOrari("21", "SFM", [["Z", 0], ["A", 5], ["B", 29]], 24, [700]),        // altra sequenza
    ],
  };
  const r = P.riassuntoTratta(P.creaIndice(rete), "A", "B");
  assert.deepStrictEqual(r.gruppi.map((g) => [g.categoria, g.min, g.max, g.orari.length]), [["SFM", 23, 24, 5], ["RV", 16, 16, 1]]);
  assert.strictEqual(r.tipico, 23);
  assert.deepStrictEqual(r.piuVeloce, { durata: 16, partenza: 1224 });
  assert.strictEqual(rete.treni[r.tratta.treno].numero, "20");
  assert.strictEqual(P.mediana([10, 20]), 15);
  assert.strictEqual(P.testoIntervallo(16, 19), "16-19 min");
  assert.strictEqual(P.testoIntervallo(23, 23), "23 min");

  // percorso con treno raro come unica possibilità: si mostra quello
  const soloRaro = P.percorsoTipico(P.creaIndice({ ...rete, treni: [rete.treni[0]] }), { minuti: 16, tratte: [{ treno: 0, da: 0, a: 1 }] });
  assert.deepStrictEqual([soloRaro.tipico, soloRaro.meglio, soloRaro.tratte[0].treno], [16, 16, 0]);
  // un solo tipo di treno: un gruppo solo, tipico = più veloce
  const unTipo = P.riassuntoTratta(P.creaIndice({ ...rete, treni: [rete.treni[1]] }), "A", "B");
  assert.strictEqual(unTipo.gruppi.length, 1);
  assert.strictEqual(unTipo.tipico, unTipo.piuVeloce.durata);
});

test("percorsoTipico senza orari nei dati: resta il treno del calcolo", () => {
  const e = P.calcolaMete(indice, "A", 0, 600).get("B");
  const t = P.percorsoTipico(indice, e);
  assert.deepStrictEqual([t.tipico, t.meglio, t.tratte[0].treno, t.tratte[0].riassunto], [20, 20, e.tratte[0].treno, null]);
});

test("rete reale: Racconigi → Fossano, tipico 23, più veloce 15 alle 20:24, SFM in alto", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const ind = P.creaIndice(rete);
  const r = P.riassuntoTratta(ind, id("Racconigi"), id("Fossano"));
  assert.strictEqual(r.tipico, 23);
  assert.deepStrictEqual([r.piuVeloce.durata, P.formattaOrario(r.piuVeloce.partenza)], [15, "20:24"]);
  assert.deepStrictEqual(r.gruppi.map((g) => [g.categoria, g.orari.length]), [["SFM", 17], ["RV", 4]]);
  assert.deepStrictEqual(r.gruppi[1].orari.map(P.formattaOrario), ["07:52", "18:23", "19:23", "20:24"]);
  assert.strictEqual(rete.treni[r.tratta.treno].categoria, "SFM");
  // la mappa resta sul più veloce, la scheda mostra l'SFM
  const e = P.calcolaMete(ind, id("Racconigi"), 0, 120).get(id("Fossano"));
  assert.strictEqual(e.minuti, 15);
  const t = P.percorsoTipico(ind, e);
  assert.deepStrictEqual([t.tipico, t.meglio, rete.treni[t.tratte[0].treno].categoria], [23, 15, "SFM"]);
});

test("rete reale: Torino Porta Nuova → Racconigi, stessi 5 orari, divisi in gruppi", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const r = P.riassuntoTratta(P.creaIndice(rete), id("Torino Porta Nuova"), id("Racconigi"));
  assert.deepStrictEqual(r.orari.map(P.formattaOrario), ["06:41", "07:20", "17:55", "18:55", "19:55"]);
  assert.deepStrictEqual(r.gruppi.map((g) => [g.categoria, g.orari.length]), [["RV", 4], ["SFM", 1]]);
  assert.strictEqual(rete.treni[r.tratta.treno].categoria, "RV");
  assert.ok(r.tipico - r.piuVeloce.durata < P.SCARTO_PIU_VELOCE, "nessuna riga in più");
});

test("rete reale: Torino Porta Nuova → Milano Centrale resta diretto", () => {
  const rete = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "data", "rete.json"), "utf8"));
  const id = (nome) => rete.stazioni.find((s) => s.nome === nome).id;
  const e = P.calcolaMete(P.creaIndice(rete), id("Torino Porta Nuova"), 3, 360).get(id("Milano Centrale"));
  assert.strictEqual(e.tratte.length, 1);
});

test("percorsoTipico: stesso treno più frequente in due tratte di fila diventa un diretto", () => {
  const conOrari = (numero, fermate, partenze) => ({
    ...treno(numero, ...fermate),
    profili: [fermate.map(([, m]) => m)],
    arrivi: [fermate.map(([, m]) => m)],
    profilo_veloce: 0,
    corse: partenze.map((p) => [p, 0, 1]),
  });
  const rete = {
    meta: { giorni_tipo: ["2026-11-11"] },
    stazioni: [],
    treni: [
      conOrari("7", [["A", 0], ["B", 40], ["C", 55]], [300, 400, 500]), // il frequente, fa tutto
      conOrari("8", [["A", 0], ["B", 30]], [600]),                      // più veloce fino a B
      conOrari("9", [["B", 0], ["C", 10]], [700]),                      // più veloce da B
    ],
  };
  const ind = P.creaIndice(rete);
  const e = { minuti: 40, tratte: [{ treno: 1, da: 0, a: 1 }, { treno: 2, da: 0, a: 1 }] };
  const t = P.percorsoTipico(ind, e);
  assert.strictEqual(t.tratte.length, 1);
  assert.deepStrictEqual([rete.treni[t.tratte[0].treno].numero, t.tipico, t.meglio], ["7", 55, 40]);
});
