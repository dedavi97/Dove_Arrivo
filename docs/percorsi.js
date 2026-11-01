// Calcolo delle mete raggiungibili, a "giri".
// Giro 1 = stazioni raggiungibili con un solo treno; giro k = da ogni stazione
// migliorata al giro k-1 si prende un altro treno. Giri massimi = cambi + 1.
// Si va solo avanti lungo le fermate di un treno; il tempo è la somma dei
// minuti passati sui treni (attese ai cambi escluse).

// ammesso(treno) permette di escludere dei treni (es. le aziende spente nelle impostazioni):
// gli esclusi non entrano nell'indice, ma gli indici t restano quelli di rete.treni.
// Durata di una corsa dalla fermata i alla j: arrivo in j - PARTENZA da i, senza la sosta in i
// (es. RV 3107 Racconigi 19:23 -> Fossano 19:39 = 16 min). profilo = indice in treno.profili.
function durataCorsa(treno, profilo, i, j) {
  return treno.arrivi[profilo][j] - treno.profili[profilo][i];
}

// Durata della tratta per il calcolo: quella della corsa più veloce del treno da capo a capo
// (profilo_veloce). NON la più breve tra tutte le corse: unire la corsa più rapida di un pezzo
// con quella di un altro inventa percorsi (RV 2011 Rho→Milano fa 10 min solo alle 06:50, e
// Torino→Milano risultava "con cambio a Rho" invece del diretto).
// File dati senza gli arrivi (prima della 0.10.1): differenza tra gli arrivi del più veloce.
function durataVeloce(treno, i, j) {
  if (!treno.arrivi) return treno.fermate[j].minuti_dalla_partenza - treno.fermate[i].minuti_dalla_partenza;
  return durataCorsa(treno, treno.profilo_veloce, i, j);
}

function creaIndice(rete, ammesso = () => true) {
  const passaggi = new Map(); // id stazione -> [{ t: indice treno, i: indice fermata }]
  rete.treni.forEach((treno, t) => {
    if (!ammesso(treno)) return;
    treno.fermate.forEach((f, i) => {
      if (!passaggi.has(f.stazione)) passaggi.set(f.stazione, []);
      passaggi.get(f.stazione).push({ t, i });
    });
  });
  return { rete, passaggi };
}

// Un percorso con un cambio in più si preferisce solo se fa risparmiare almeno
// questi minuti per ogni cambio aggiunto (es. Torino-Asti: niente cambio a
// Lingotto per guadagnare 1 minuto sul diretto). Il tempo mostrato resta quello vero.
const SOGLIA_CAMBIO_MINUTI = 15; // valore scelto da Davide il 26/10/2026

// Restituisce Map id stazione -> { minuti, tratte: [{ treno, da, a }] } (origine esclusa).
// treno = indice in rete.treni, da/a = indici delle fermate di quel treno.
// cambiVietati (facoltativo): stazioni in cui non si può cambiare treno (servono a trovare
// alternative che cambiano altrove, vedi percorsiAlternativi).
function calcolaMete(indice, origine, maxCambi, maxMinuti, cambiVietati = null) {
  const { rete, passaggi } = indice;
  // migliori: per ogni stazione il tempo minimo trovato finora (guida l'esplorazione);
  // candidati: tutte le etichette migliorate, giro per giro (una per numero di treni).
  const migliori = new Map([[origine, { minuti: 0, tratte: [] }]]);
  const candidati = new Map();
  let frontiera = [origine];

  for (let giro = 1; giro <= maxCambi + 1 && frontiera.length; giro++) {
    // Si parte dalle etichette del giro precedente: un treno in più per giro.
    const partenze = frontiera.map((s) => [s, migliori.get(s)]);
    const nuovi = new Map();
    for (const [stazione, base] of partenze) {
      if (giro > 1 && cambiVietati && cambiVietati.has(stazione)) continue;
      const ultima = base.tratte[base.tratte.length - 1];
      for (const { t, i } of passaggi.get(stazione) || []) {
        if (ultima && ultima.treno === t) continue; // restare sullo stesso treno non è un cambio
        const fermate = rete.treni[t].fermate;
        for (let j = i + 1; j < fermate.length; j++) {
          const minuti = base.minuti + durataVeloce(rete.treni[t], i, j);
          if (minuti > maxMinuti) break;
          const arrivo = fermate[j].stazione;
          const attuale = nuovi.get(arrivo) || migliori.get(arrivo);
          if (attuale && attuale.minuti <= minuti) continue;
          nuovi.set(arrivo, { minuti, tratte: [...base.tratte, { treno: t, da: i, a: j }] });
        }
      }
    }
    for (const [s, etichetta] of nuovi) {
      migliori.set(s, etichetta);
      if (!candidati.has(s)) candidati.set(s, []);
      candidati.get(s).push(etichetta);
    }
    frontiera = [...nuovi.keys()];
  }

  const mete = new Map();
  for (const [s, lista] of candidati) {
    let scelta = lista[0]; // meno treni; le successive sono via via più veloci
    for (const etichetta of lista.slice(1)) {
      const cambiInPiu = etichetta.tratte.length - scelta.tratte.length;
      if (scelta.minuti - etichetta.minuti >= SOGLIA_CAMBIO_MINUTI * cambiInPiu) scelta = etichetta;
    }
    mete.set(s, scelta);
  }
  return mete;
}

// Fermate dell'ultimo treno usato dopo la meta (id stazione), per la "prosecuzione".
function restoTratta(rete, tratta) {
  return rete.treni[tratta.treno].fermate.slice(tratta.a + 1).map((f) => f.stazione);
}

// Fermate del treno prima di quella in cui si sale (id stazione), per la "provenienza".
function provenienzaTratta(rete, tratta) {
  return rete.treni[tratta.treno].fermate.slice(0, tratta.da).map((f) => f.stazione);
}

// Fermate percorse in una tratta, meta inclusa (id stazione).
function fermateTratta(rete, tratta) {
  return rete.treni[tratta.treno].fermate.slice(tratta.da, tratta.a + 1).map((f) => f.stazione);
}

// Stazioni dove si cambia treno (id), in ordine di viaggio.
function stazioniCambio(rete, etichetta) {
  return etichetta.tratte.slice(1).map((t) => rete.treni[t.treno].fermate[t.da].stazione);
}

function minutiTratta(rete, tratta) {
  return durataVeloce(rete.treni[tratta.treno], tratta.da, tratta.a);
}

// Tra tempo tipico e più veloce: sotto questo scarto la scheda non aggiunge righe.
const SCARTO_PIU_VELOCE = 3;

// Una tratta con meno di queste corse dirette al giorno è "rara": la scheda avvisa.
const SOGLIA_TRATTA_RARA = 6;

// Tutte le corse che vanno da A a B senza cambi, qualunque sia la loro sequenza di fermate
// (es. RV + SFM). Per ogni giorno tipo si raccolgono le corse e si sceglie il giorno con più
// corse, così i lavori di un giorno non falsano. Due corse alla stessa ora contano una volta.
// Restituisce { giorno: indice in meta.giorni_tipo, corse: [{ partenza (minuti dalla
// mezzanotte), durata, t, i, j }] in ordine di orario } oppure null se il file dati non ha
// gli orari (versioni precedenti alla 0.6.0).
function corseDirette(indice, a, b) {
  const { rete, passaggi } = indice;
  const nGiorni = ((rete.meta && rete.meta.giorni_tipo) || []).length;
  if (!nGiorni) return null;
  const perGiorno = Array.from({ length: nGiorni }, () => new Map());
  let conOrari = false;
  for (const { t, i } of passaggi.get(a) || []) {
    const treno = rete.treni[t];
    if (!treno.corse) continue;
    conOrari = true;
    const j = treno.fermate.findIndex((f, k) => k > i && f.stazione === b);
    if (j < 0) continue;
    for (const [inizio, profilo, giorni] of treno.corse) {
      const partenza = inizio + treno.profili[profilo][i];
      const durata = treno.arrivi ? durataCorsa(treno, profilo, i, j) : treno.profili[profilo][j] - treno.profili[profilo][i];
      for (let g = 0; g < nGiorni; g++) {
        if (!(giorni & (1 << g))) continue;
        const gia = perGiorno[g].get(partenza);
        if (!gia || durata < gia.durata) perGiorno[g].set(partenza, { partenza, durata, t, i, j });
      }
    }
  }
  if (!conOrari) return null;
  let giorno = 0;
  perGiorno.forEach((corse, g) => {
    if (corse.size > perGiorno[giorno].size) giorno = g;
  });
  return { giorno, corse: [...perGiorno[giorno].values()].sort((x, y) => x.partenza - y.partenza) };
}

function direttiTratta(indice, a, b) {
  const diretti = corseDirette(indice, a, b);
  return diretti && { giorno: diretti.giorno, orari: diretti.corse.map((c) => c.partenza) };
}

function mediana(numeri) {
  const ordinati = [...numeri].sort((x, y) => x - y);
  const metà = Math.floor(ordinati.length / 2);
  return ordinati.length % 2 ? ordinati[metà] : Math.round((ordinati[metà - 1] + ordinati[metà]) / 2);
}

// Riassunto delle corse dirette A→B per la scheda: gruppi per tipo di servizio (categoria; per
// Trenord la linea), dal più frequente; tempo tipico (mediana delle durate); il più veloce (a
// parità il primo della giornata); la tratta del treno da mostrare, cioè quello con più corse
// nel gruppo più frequente. null se non ci sono corse o orari.
function riassuntoTratta(indice, a, b) {
  const diretti = corseDirette(indice, a, b);
  if (!diretti || !diretti.corse.length) return null;
  const { corse, giorno } = diretti;
  const perCategoria = new Map();
  for (const c of corse) {
    const categoria = indice.rete.treni[c.t].categoria;
    if (!perCategoria.has(categoria)) perCategoria.set(categoria, []);
    perCategoria.get(categoria).push(c);
  }
  const gruppi = [...perCategoria].map(([categoria, delGruppo]) => {
    const durate = delGruppo.map((c) => c.durata);
    return {
      categoria,
      min: Math.min(...durate),
      max: Math.max(...durate),
      orari: delGruppo.map((c) => c.partenza),
      corse: delGruppo,
    };
  }).sort((x, y) => y.orari.length - x.orari.length || x.min - y.min);

  // Il treno con più corse nel gruppo più frequente; a parità il più veloce, poi il primo.
  const conteggio = new Map();
  for (const c of gruppi[0].corse) conteggio.set(c.t, (conteggio.get(c.t) || 0) + 1);
  const esempio = gruppi[0].corse.reduce((m, c) => {
    const differenza = conteggio.get(c.t) - conteggio.get(m.t);
    return differenza > 0 || (differenza === 0 && c.durata < m.durata) ? c : m;
  });

  const piuVeloce = corse.reduce((m, c) => (c.durata < m.durata ? c : m));
  return {
    giorno,
    orari: corse.map((c) => c.partenza),
    gruppi,
    tipico: mediana(corse.map((c) => c.durata)),
    piuVeloce: { durata: piuVeloce.durata, partenza: piuVeloce.partenza },
    tratta: { treno: esempio.t, da: esempio.i, a: esempio.j },
  };
}

// Il percorso come lo mostra la scheda: stesse stazioni di cambio, ma per ogni tratta il treno
// più frequente e il tempo tipico. { tratte: [{ treno, da, a, minuti, riassunto }], tipico
// (somma dei tipici), meglio (tempo del più veloce, quello dei colori della mappa) }.
function percorsoTipico(indice, etichetta) {
  const { rete } = indice;
  const tratte = etichetta.tratte.map((t) => {
    const f = rete.treni[t.treno].fermate;
    const riassunto = riassuntoTratta(indice, f[t.da].stazione, f[t.a].stazione);
    return riassunto
      ? { ...riassunto.tratta, minuti: riassunto.tipico, riassunto }
      : { ...t, minuti: minutiTratta(rete, t), riassunto: null };
  });
  // Se il treno più frequente di due tratte di fila è lo stesso (es. Torino→Bussoleno→Susa con
  // lo stesso SFM) il cambio non serve: diventano una tratta sola, se il diretto esiste.
  for (let k = tratte.length - 1; k > 0; k--) {
    const prima = rete.treni[tratte[k - 1].treno];
    const dopo = rete.treni[tratte[k].treno];
    if (prima.numero !== dopo.numero) continue;
    const unita = riassuntoTratta(indice, prima.fermate[tratte[k - 1].da].stazione, dopo.fermate[tratte[k].a].stazione);
    if (unita) tratte.splice(k - 1, 2, { ...unita.tratta, minuti: unita.tipico, riassunto: unita });
  }
  return { tratte, tipico: tratte.reduce((s, t) => s + t.minuti, 0), meglio: etichetta.minuti };
}

// Percorsi alternativi per le ore in cui le tratte dirette "rare" (meno di
// SOGLIA_TRATTA_RARA corse) non ci sono: si tolgono tutti i treni che vanno direttamente
// da A a B per ogni tratta rara [A, B] e si ricalcola. ammesso(treno) = filtro aziende.
// Per avere alternative davvero diverse (es. Torino→Racconigi via Carmagnola e via
// Cavallermaggiore) dopo ognuna si vieta il cambio nelle sue stazioni di cambio e in tutte
// le fermate dove si potrebbe salire sul suo ultimo treno (altrimenti si ottiene lo stesso
// SFM preso a Trofarello, a Villastellone...).
// Si tengono al massimo `quanti` alternative, non più lunghe della prima di `scartoMinuti`.
// Il tempo non conta le attese: quale conviene dipende dagli orari dei singoli treni.
const MAX_ALTERNATIVE = 3;
const SCARTO_ALTERNATIVE_MINUTI = 30;

function percorsiAlternativi(rete, ammesso, origine, meta, rare, maxCambi, maxMinuti,
  quanti = MAX_ALTERNATIVE, scartoMinuti = SCARTO_ALTERNATIVE_MINUTI) {
  const base = creaIndice(rete, ammesso);
  const esclusi = new Set();
  for (const [a, b] of rare) {
    for (const { t, i } of base.passaggi.get(a) || []) {
      if (rete.treni[t].fermate.some((f, k) => k > i && f.stazione === b)) esclusi.add(rete.treni[t]);
    }
  }
  const indice = creaIndice(rete, (treno) => ammesso(treno) && !esclusi.has(treno));
  const vietati = new Set();
  const alternative = [];
  while (alternative.length < quanti) {
    const alternativa = calcolaMete(indice, origine, maxCambi, maxMinuti, vietati).get(meta);
    if (!alternativa) break;
    if (alternative.length && alternativa.minuti > alternative[0].minuti + scartoMinuti) break;
    const cambi = stazioniCambio(rete, alternativa);
    if (!cambi.length) break; // senza cambi (non dovrebbe succedere: i diretti sono esclusi)
    alternative.push(alternativa);
    cambi.forEach((s) => vietati.add(s));
    const ultima = alternativa.tratte[alternativa.tratte.length - 1];
    rete.treni[ultima.treno].fermate.slice(0, ultima.a).forEach((f) => vietati.add(f.stazione));
  }
  return alternative;
}

// La prima alternativa, o null (vedi percorsiAlternativi).
function percorsoAlternativo(rete, ammesso, origine, meta, rare, maxCambi, maxMinuti) {
  return percorsiAlternativi(rete, ammesso, origine, meta, rare, maxCambi, maxMinuti, 1)[0] || null;
}

// 401 -> "06:41"; le corse dopo mezzanotte (es. 1450) tornano a "00:10"
function formattaOrario(minuti) {
  const m = ((minuti % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// "23 min" oppure "16-19 min"; con le ore "1 h 05 - 1 h 20"
function testoIntervallo(min, max) {
  if (min === max) return formattaDurata(min);
  return max < 60 ? `${min}-${max} min` : `${formattaDurata(min)} - ${formattaDurata(max)}`;
}

// <1h verde, 1-2h giallo, >2h rosso
function fascia(minuti) {
  return minuti < 60 ? "verde" : minuti <= 120 ? "giallo" : "rosso";
}

function formattaDurata(minuti) {
  if (minuti < 60) return `${minuti} min`;
  const ore = Math.floor(minuti / 60);
  const resto = minuti % 60;
  return resto ? `${ore} h ${String(resto).padStart(2, "0")}` : `${ore} h`;
}

if (typeof module !== "undefined") {
  module.exports = {
    SOGLIA_CAMBIO_MINUTI, SOGLIA_TRATTA_RARA, durataCorsa, durataVeloce, creaIndice, calcolaMete, restoTratta, provenienzaTratta, fermateTratta, stazioniCambio,
    minutiTratta, corseDirette, direttiTratta, riassuntoTratta, percorsoTipico, mediana, testoIntervallo, SCARTO_PIU_VELOCE, percorsoAlternativo, percorsiAlternativi, formattaOrario, fascia, formattaDurata,
  };
}
