// Dispetti e impostazioni: valori di partenza, limiti e testi. Usato da TV, telefoni e visore.
// va tenuta uguale al numero ?v= in index.html: serve ad accorgersi se un dispositivo ha ancora la pagina vecchia
export const VERSIONE = 46;
// i colori della tavolozza: lo 0 è il bianco, che non si può né rubare né spegnere
export const TINTE = ["#ffffff", "#ffd23f", "#ff8c42", "#f0413e", "#ff7ec8", "#a66bff", "#3f7cff", "#4fd8ff", "#3fce6a", "#9a6238", "#ffc9a0", "#0d0a14", "#9a9fab"];
export const ORDINE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 11]; // come stanno nella tavolozza: sette sopra e sei sotto
export const acceso = (O, i) => !i || !!((O?.colori ?? 8191) >> i & 1); // quali colori sono attivi, un bit ciascuno
// il colore che resta quando si rubano gli altri: nell'aria il bianco; sul foglio, dove il bianco non si vede, il nero
export const restante = (S) => S?.foglio ? 11 : 0;
// "foglio": la descrizione quando si disegna sul foglio
export const DISPETTI = [
  { id: "colore", nome: "Colore impazzito", cosa: "Il colore cambia da solo", costo: 1, durata: 10 },
  { id: "buco", nome: "Buco nel barattolo", cosa: "Il colore cola via finché non lo tappa", costo: 1, durata: 12, voce: "Durata svuotamento" },
  { id: "furto", nome: "Furto di colori", cosa: "Sparisce metà dei colori", costo: 1 },
  { id: "piccione", nome: "Piccioni", cosa: "Arrivano in volo: uno sgancia", foglio: "Volano sul foglio: uno sgancia", costo: 2, durata: 8 },
  { id: "incendio", nome: "Incendio", cosa: "Il disegno prende fuoco", foglio: "Il foglio prende fuoco", costo: 3, durata: 10 },
  { id: "fuga", nome: "Fuga del disegno", cosa: "Gli spuntano le gambe e scappa", foglio: "Il vento si porta via il foglio", costo: 3, durata: 10 },
  { id: "furtotutto", nome: "Furto totale", cosa: "Resta solo il bianco", foglio: "Resta solo il nero", costo: 3 },
  { id: "fulmine", nome: "Fulmine", cosa: "Addio tavolozza, resta il bianco", foglio: "Addio tavolozza, resta il nero", costo: 4 }
];
const num = (k, nome, base, min, max, passo = 1, unita = "") => ({ k, nome, base, tipo: "num", min, max, passo, unita });
const si = (k, nome, base) => ({ k, nome, base, tipo: "si" });
const BRANO = [[0, "Nessuna"], [1, "Life is full of Joy"], [2, "Sweet 70s"]];
// voci in più di un singolo canchero: il nome finisce con il suo id
const PROPRIE = { incendio: [num("fuochi_incendio", "Quanti fuochi", 3, 1, 5), si("mira_incendio", "Fuochi da spegnere uno a uno, mirando", 0)], fuga: [num("corsa_fuga", "Velocità della fuga", 3, 1, 5)] };
export const SEZIONI = [
  { titolo: "Partita", voci: [
    { k: "n", nome: "Squadre", base: 2, tipo: "scelta", valori: [2, 3, 4], fisso: true },
    { k: "foglio", nome: "Come si disegna", base: 0, tipo: "scelta", valori: [[0, "In 3D"], [1, "Su foglio"], [2, "Sceglie chi disegna"]] },
    { k: "parole", nome: "Parole per turno", base: 3, tipo: "scelta", valori: [1, 2, 3, 4, 5, [0, "A tempo"]] },
    num("durata", "Secondi per parola", 60, 20, 300, 10, "s"),
    num("turni", "Turni per squadra", 2, 1, 10),
    num("allarme", "Batticuore negli ultimi", 10, 0, 30, 1, "s") ] },
  { titolo: "Punti", voci: [num("p0", "Parola facile", 1, 1, 10), num("p1", "Parola media", 2, 1, 10), num("p2", "Parola difficile", 3, 1, 10)] },
  { titolo: "Colore", voci: [num("pieno", "Metri di tratto con un pieno", 6.7, 1, 50, 1, "m"), num("immersioni", "Immersioni per il pieno", 4, 1, 10), num("fondo", "Quanto va infilato l'indice", 7, 3, 9, 1, "cm"), { ...num("colori", "Colori nella tavolozza", 8191, 1, 8191), tavola: true }] },
  { titolo: "Cancheri", voci: [
    si("dispetti", "Cancheri attivi", 1),
    num("massimo", "Lanci per squadra, a ogni parola", 1, 1, 5),
    num("attesa", "Attesa a inizio parola", 5, 0, 30, 1, "s"),
    num("monete", "Monete a inizio partita", 3, 0, 20),
    num("guadagno", "Monete per parola indovinata", 1, 0, 5),
    si("bonus", "Una moneta in più a chi è ultimo", 1),
    num("quanti", "Quanti piccioni", 3, 1, 6),
    num("svelti", "Velocità dei piccioni", 3, 1, 5),
    si("mirino", "Mirino contro i piccioni", 0) ] },
  { titolo: "I singoli cancheri", dispetti: true, voci: DISPETTI.flatMap((d) => [si("on_" + d.id, d.nome, 1), num("costo_" + d.id, "Costo", d.costo, 0, 10), ...(d.durata ? [num("dura_" + d.id, d.voce || "Durata", d.durata, 3, 60, 1, "s")] : []), ...(PROPRIE[d.id] || [])]) },
  { titolo: "Dito medio", dito: true, voci: [
    si("dito", "Vendetta con il dito medio", 1),
    { k: "ditoQuando", nome: "Quando compare il cerchio", base: 0, tipo: "scelta", valori: [[0, "Canchero respinto"], [1, "Canchero subito"], [2, "Sempre"]] },
    num("ditoCerchio", "Quanto resta il cerchio", 4, 2, 15, 1, "s"),
    num("ditoTempo", "Quanto va tenuto alzato il dito", 2.5, 0.5, 6, 0.5, "s"),
    si("ditoPicc", "Piccioni sui telefoni", 1), num("ditoQuanti", "Quanti piccioni", 4, 1, 10), num("ditoSecondi", "Secondi per schiacciare i piccioni", 6, 2, 20, 1, "s"),
    si("ditoMani", "Mani che rubano la moneta", 1), num("ditoQuante", "Quante mani", 4, 1, 8), num("ditoSecondiM", "Secondi per fermare le mani", 6, 2, 20, 1, "s") ] },
  { titolo: "Musica e suoni", voci: [
    { k: "musicaInizio", nome: "Nella schermata iniziale", base: 1, tipo: "scelta", valori: BRANO },
    { k: "musicaScelta", nome: "Nei cambi di turno, fino alla prima parola", base: 2, tipo: "scelta", valori: BRANO },
    num("musicaVolume", "Volume della musica", 5, 0, 10),
    si("musicaVisore", "Musica anche nel visore", 1),
    si("effettiVisore", "Effetti audio anche nel visore", 1) ] },
  { titolo: "Altro", voci: [si("aiuti", "Suggerimenti per chi disegna", 1), si("figura", "In TV si vede la testa di chi disegna", 0), num("pizzico", "Distanza delle dita per disegnare", 8, 5, 20, 1, "mm"), num("zonaCorpo", "Distanza minima dal corpo", 25, 0, 45, 5, "cm"), num("zonaTav", "Distanza minima dalla tavolozza", 7, 0, 20, 1, "cm"), si("cancella", "Bottone «Cancella tutto» nella tavolozza", 1), si("pollici", "Pollici su e giù per «Indovinata» e «Passa»", 1), si("tieniParola", "Tenere premuto per scegliere la parola", 1), si("oscilla", "In TV la vista gira intorno al disegno", 1), num("volume", "Volume dei suoni in TV", 5, 0, 10)] }
];
const VOCI = [...SEZIONI.flatMap((s) => s.voci), si("mezzanotte", "", 1)]; // l'ultima ha il suo posto a parte, nella sezione Capodanno
// Il batticuore degli ultimi secondi: forza della cornice rossa (0-1) e numero del battito.
// Accelera da 1 a 2,2 battiti al secondo: più veloce darebbe fastidio agli occhi.
export function batticuore(resta, allarme) {
  const s = resta / 1000; if (!allarme || s <= 0 || s > allarme) return { forza: 0, battito: -1 };
  const u = allarme - s, k = u / allarme, fase = u + 0.6 * u * u / allarme, b = fase % 1, colpo = Math.exp(-5 * b) + 0.55 * (b > 0.22 ? Math.exp(-6 * (b - 0.22)) : 0);
  return { forza: Math.min(1, (0.4 + 0.6 * k) * (0.3 + 0.7 * colpo)), battito: Math.floor(fase) };
}
// accetta solo valori validi; quello che manca prende il valore di partenza
export function ripulisci(o = {}) {
  const r = {};
  for (const v of VOCI) {
    const x = Number(o?.[v.k]); let y = v.base;
    if (o?.[v.k] != null && Number.isFinite(x)) y = v.tipo === "num" ? Math.min(v.max, Math.max(v.min, Math.round(x * 10) / 10)) : v.tipo === "si" ? (x ? 1 : 0) : v.valori.some((z) => [].concat(z)[0] === x) ? x : v.base;
    r[v.k] = y;
  }
  return r;
}

// il dito medio: una sagoma sola, tutta rosa e senza bordi. La usano sia l'icona sia il pannello nel visore
export const DITO = { colore: "#ff5cae", d: "M13.200 14V4.400a3.100 3.100 0 0 1 6.200 0V11.200Q19.800 9.700 21.600 9.700 23.900 9.700 23.900 12V13.700Q27.400 14 27.400 17.600V19Q27.400 23.600 23.600 26V31H9.200V26Q5.400 23.700 5.400 19.600V13.700a2.200 2.200 0 0 1 4.300-.700V11.600Q9.700 9.400 11.700 9.400 13.200 9.400 13.200 11z" };
const svg = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
export const ICONE = {
  musica: svg('<path d="M10.500 24V8l14-3.500v16.500" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><ellipse cx="7.800" cy="24.200" rx="4.200" ry="3.500" fill="currentColor"/><ellipse cx="21.800" cy="21.200" rx="4.200" ry="3.500" fill="currentColor"/>'),
  dito: svg(`<path d="${DITO.d}" fill="${DITO.colore}"/>`),
  moneta: svg('<circle cx="16" cy="16" r="14" fill="#e2a400"/><circle cx="16" cy="15" r="13" fill="#ffd23f"/><circle cx="16" cy="15" r="9.5" fill="none" stroke="#e2a400" stroke-width="2"/><path d="M12 20c1-8 4-4 4-1s3 1 4-8" fill="none" stroke="#b27c00" stroke-width="2.6" stroke-linecap="round"/>'),
  ingranaggio: svg('<path fill="currentColor" d="M13.5 2h5l.8 3.7 2.7 1.1 3.2-2 3.5 3.5-2 3.2 1.1 2.7 3.7.8v5l-3.7.8-1.1 2.7 2 3.2-3.5 3.5-3.2-2-2.7 1.1-.8 3.7h-5l-.8-3.7-2.7-1.1-3.2 2-3.5-3.5 2-3.2-1.1-2.7L.5 20v-5l3.7-.8 1.1-2.7-2-3.2 3.5-3.5 3.2 2 2.7-1.1z" transform="translate(.7 -.8) scale(.95)"/><circle cx="16" cy="16" r="5" fill="var(--fondo)"/>'),
  colore: svg('<path d="M16 3a13 13 0 1 0 0 26c3 0 3-2 2-4s0-4 3-4h4c3 0 4-2 4-5C29 9 23 3 16 3z" fill="#fff1dc"/><circle cx="10" cy="12" r="2.6" fill="#f0413e"/><circle cx="17" cy="8.500" r="2.6" fill="#3f7cff"/><circle cx="23.500" cy="13" r="2.6" fill="#3fce6a"/><circle cx="9.500" cy="20" r="2.6" fill="#ffd23f"/>'),
  buco: svg('<path d="M9 7h14l-2 19H11z" fill="#a66bff"/><rect x="7" y="4" width="18" height="4" rx="2" fill="#d9cff2"/><circle cx="19" cy="17" r="3" fill="#1f1733"/><path d="M20 18c5 1 6 5 6 9a2.500 2.500 0 0 1-5 0c0-4 0-6-2-7z" fill="#a66bff"/>'),
  furto: svg('<circle cx="16" cy="13" r="10" fill="#f3cfa6"/><path d="M5 11h22v6q-5 2-8-1h-6q-3 3-8 1z" fill="#1f1733"/><circle cx="11" cy="14" r="1.800" fill="#fff"/><circle cx="21" cy="14" r="1.800" fill="#fff"/><path d="M6 9q10-10 20 0z" fill="#54447f"/><path d="M12 20q4 3 8 0" fill="none" stroke="#1f1733" stroke-width="2" stroke-linecap="round"/><path d="M4 31q12-9 24 0z" fill="#fff1dc"/>'),
  furtotutto: svg('<path d="M10 8h12l-2 4q9 6 7 14-1 4-11 4T5 26q-2-8 7-14z" fill="#c8935a"/><path d="M11 11h10" stroke="#7a5228" stroke-width="3" stroke-linecap="round"/><circle cx="11" cy="21" r="2.300" fill="#f0413e"/><circle cx="16" cy="24" r="2.300" fill="#4fd8ff"/><circle cx="21" cy="21" r="2.300" fill="#ffd23f"/><circle cx="16" cy="18" r="2.300" fill="#3fce6a"/>'),
  piccione: svg('<path d="M4 22q-3 1-3 4 6 1 10-2 9 3 13-5 2-4 1-8l5-2-5-2q-2-4-6-3-4 1-4 6-1 5-11 12z" fill="#93a0bd"/><path d="M7 21q7-8 13-5-2 7-13 5z" fill="#66718f"/><path d="M16 9q4 3 9 2l-1 4q-5 1-8-2z" fill="#35d0ba"/><circle cx="21.500" cy="7.500" r="1.300" fill="#1f1733"/><path d="M14 24v5M18 23v5" stroke="#ff8c42" stroke-width="2" stroke-linecap="round"/>'),
  fuga: svg('<path d="M7 11q2-8 9-7t9 6-3 8-9 1-6-8z" fill="none" stroke="#ff7ec8" stroke-width="3.200" stroke-linecap="round"/><path d="M13 18l-4 5 3 5H8M18 18l5 3-2 6 4 1" fill="none" stroke="#fff1dc" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M1 13h3M0 18h4M1 23h3" stroke="#cfc3ea" stroke-width="2" stroke-linecap="round"/>'),
  incendio: svg('<path d="M17 2q1 6 6 10 5 5 3 11-2 7-10 7T6 23q-1-6 4-10 1 4 3 4 3-7 4-15z" fill="#ff6a1f"/><path d="M16 15q1 4 4 6 2 3 0 6-1 2-4 2t-5-3q-1-3 2-5 2-2 3-6z" fill="#ffd23f"/>'),
  fulmine: svg('<path d="M19 1L6 18h8l-3 13 15-19h-9z" fill="#ffd23f" stroke="#e2a400" stroke-width="1.200" stroke-linejoin="round"/>')
};
