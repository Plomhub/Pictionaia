// La pagina del visore: qui si disegna.
import * as THREE from "./three.min.js";
import { Filo, leggi, salva } from "./rete.js";
import { Disegno, creaTratto, MAX_PUNTI, mm, stanza } from "./tratti.js";
import { Fave, girato } from "./foglio.js";
import { COLORI, conA } from "./squadre.js";
import { chiediCodice } from "./gioco.js";
import { VERSIONE, batticuore, DITO, TINTE, ORDINE, acceso, restante } from "./opzioni.js";
import { Musica } from "./musica.js";
import { Effetti, spari, saetta, soffio, thwip, insegui, spruzzo, slurp, intingi, ladro, tuba, pernacchia, frulla, impazzisci, sporca } from "./effetti.js";

const NERO = 11; // ha un filo chiaro attorno, altrimenti sullo sfondo scuro non si vede
const BORDO = 0.082; // altezza del bordo del barattolo; il pugno comincia circa 4,5 cm più sotto
const GOMMA = 0.016, PIENO = 0.8;
const SPESSORI = [0.004, 0.009, 0.02];
const LIVELLI = ["facili", "medie", "difficili"];

// le parole stanno in parole.txt: una per riga, sotto [FACILI], [MEDIE], [DIFFICILI]
const PAROLE = { facili: [], medie: [], difficili: [] };
async function caricaParole() {
  try {
    const r = await fetch("parole.txt", { cache: "no-store" }); if (!r.ok) throw 0; let l = "facili";
    for (let riga of (await r.text()).replace(/^\uFEFF/, "").split(/\r?\n/)) {
      riga = riga.trim(); if (!riga || riga[0] === "#") continue;
      const t = /^\[\s*(facili|medie|difficili)\s*\]$/i.exec(riga); if (t) l = t[1].toLowerCase(); else if (!PAROLE[l].includes(riga)) PAROLE[l].push(riga);
    }
  } catch {}
  const scorta = { facili: ["sole", "casa", "albero"], medie: ["robot", "castello", "polpo"], difficili: ["eclissi", "sogno", "labirinto"] };
  for (const l of LIVELLI) if (!PAROLE[l].length) PAROLE[l] = scorta[l];
}

// mazzo di parole: quelle già uscite non tornano finché non finiscono
function pesca() {
  const usate = new Set(leggi("usate") || []);
  return LIVELLI.map((l) => {
    let m = PAROLE[l].filter((p) => !usate.has(p));
    if (!m.length) { PAROLE[l].forEach((p) => usate.delete(p)); salva("usate", [...usate]); m = PAROLE[l]; }
    return m[Math.floor(Math.random() * m.length)];
  });
}

// un pannello 2D dentro la scena 3D, con pulsanti puntabili
class Pannello {
  constructor(largo, alto, px, py) {
    this.tela = Object.assign(document.createElement("canvas"), { width: px, height: py }); this.x = this.tela.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.tela); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(largo, alto), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, fog: false }));
    this.tasti = []; this.chiave = ""; this.sopra = null; this.giu = null; this.fino = 0;
  }
  premi(id) { this.giu = id; this.fino = performance.now() + 220; } // il tasto resta "schiacciato" per un attimo, così si vede sempre
  get premuto() { return performance.now() < this.fino ? this.giu : null; }
  disegna(chiave, f) {
    chiave += "|" + (this.sopra ?? "") + "|" + (this.premuto ?? ""); if (chiave === this.chiave) return; this.chiave = chiave; this.tasti = [];
    this.x.clearRect(0, 0, this.tela.width, this.tela.height); f(this.x, this); this.tex.needsUpdate = true;
  }
  riquadro(x, y, w, h, r, colore) { this.x.fillStyle = colore; this.x.beginPath(); this.x.roundRect(x, y, w, h, r); this.x.fill(); }
  scritta(s, x, y, px, colore = "#fff1dc", peso = 600, max = 9999, a = "center") {
    const c = this.x; c.textAlign = a; c.textBaseline = "middle"; c.fillStyle = colore;
    do c.font = `${peso} ${px}px Fredoka, sans-serif`; while (c.measureText(s).width > max && (px -= 2) > 12);
    c.fillText(s, x, y);
  }
  tasto(id, x, y, w, h, azione) { this.tasti.push({ id, x, y, w, h, azione }); return this.sopra === id; }
  trova(uv) { const x = uv.x * this.tela.width, y = (1 - uv.y) * this.tela.height; return this.tasti.find((t) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h); }
}

export async function avvia(app, codice) {
  app.className = "centro"; let rete = "cerco", diversa = () => false;
  const pagina = () => {
    const vr = !!navigator.xr;
    app.innerHTML = `<section class="vuoto"><h1>${rete === "collegato" ? "Visore collegato" : rete === "nontrovato" ? "Non trovo la TV" : "Mi collego alla TV…"}</h1>
      <p>${!vr ? "Questo browser non supporta la VR: apri la pagina nel browser del Quest." : rete === "nontrovato" ? `Codice ${codice}: controlla che sia quello mostrato sulla TV.` : diversa() ? "La TV e il visore hanno versioni diverse del gioco: ricaricate la pagina su tutti e due." : "Liberate un po' di spazio attorno a chi disegna."}</p>
      <button class="grande" data-c="vr" ${vr ? "" : "disabled"}>Entra in VR</button><button class="secondo" data-c="codice">Cambia codice</button></section>`;
  };

  // --- scena ---
  await caricaParole();
  await document.fonts.load("600 40px Fredoka").catch(() => {});
  const render = new THREE.WebGLRenderer({ antialias: true }); render.xr.enabled = true; render.xr.setReferenceSpaceType("local-floor");
  const scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.02, 40), tingi = stanza(scena);
  const disegno = new Disegno(scena);

  const testa = new THREE.Vector3(), testaQ = new THREE.Quaternion();

  let audio, sfx = null, musica = null, posaF = false; const piano = () => !!S?.foglio; // sfx: l'uscita degli effetti dei cancheri, che si possono spegnere; piano: si disegna sul foglio
  let cambioFase = 0, fatto = 0;
  // --- partita ---
  let S = null, capo = "", vecchia = false, ricevuto = 0, battito = -1, parola = null, offerta = null, chiuse = [], posa = true;
  const filo = new Filo(codice, "visore", {
    stato: (s) => { rete = s; pagina(); if (s !== "collegato") seguiMusica(null); if (s === "collegato") { filo.invia({ t: "clr" }); for (const t of disegno.tratti.values()) filo.invia(t.dati()); inviaRotazione(); if (disegno.foglio.buchi.length) filo.invia({ t: "buchi", b: disegno.foglio.buchi, zitto: 1 }); } },
    messaggio: (m) => {
      if (m.t === "ricentra") posa = posaF = true;
      else if (m.t === "dispetto") subisci(m);
      else if (m.t === "chiusa") { (tasti[m.motivo] || tasti.passa)();
        filo.invia({ t: "rivela", n: m.n, parola: parola?.p ?? "?" }); parola = null; offerta = null; pulisci();
      } else if (m.t === "stato") {
        const prima = S; S = m.S; seguiMusica(m.musica); seguiSuoni(); if (prima?.fase !== S.fase) cambioFase = performance.now(); if ((m.capodanno?.fase || "") !== capo) { capo = m.capodanno?.fase || ""; if (capo) annuncia(capo === "conta" ? "È quasi mezzanotte! Togliti il visore" : `Buon ${m.capodanno.anno}!`, 9000); } if (vecchia !== (m.ver !== VERSIONE)) { vecchia = !vecchia; pagina(); } ricevuto = performance.now(); tingi(["pronto", "gioco", "esito"].includes(S.fase) ? COLORI[S.turno % S.O.n] : null);
        if (S.fase !== "gioco") { offerta = null; if (S.fase !== "esito") parola = null; fineTratto(); if (S.fase === "pronto" || S.fase === "attesa") if (disegno.tratti.size) pulisci(); }
        else if (S.punti != null && !parola) filo.invia({ t: "persa" });
        else if (S.punti == null && !parola && !offerta) offerta = pesca();
        else if (S.punti == null && parola && prima?.punti != null) { parola = null; offerta = pesca(); }
        if (prima?.fase !== S.fase || (prima?.punti == null) !== (S.punti == null)) posa = true;
        if (S.fulmine && !fulmine) { fulmine = performance.now(); gomma = false; spessore = 1; } else if (!S.fulmine) fulmine = 0;
        if (!libero(tinta)) cambiaTinta(TINTE.findIndex((_, i) => libero(i)));
        if (S.fase === "gioco" && Math.ceil(S.resta / 1000) === 10 && S.iniziato) mani.forEach((x) => vibra(x, 0.8, 200));
      }
    }
  });
  diversa = () => vecchia;
  // la musica segue quella della TV, ma solo mentre si è in VR
  let brano = null, inVR = false; function seguiMusica(b = brano) { brano = b; if (!musica) return; if (S) musica.volume(S.O.musicaVolume / 10); musica.suona(inVR && b ? b.n : null, b?.t); }
  const seguiSuoni = () => { if (sfx) sfx.gain.value = S?.O.effettiVisore === 0 ? 0 : 1; };
  function scegli(i) {
    if (!offerta || S?.punti != null || S?.pausa || !filo.aperto) return; parola = { p: offerta[i], punti: S.O["p" + i] }; offerta = null; tasti.parola(); if (!S.parole?.length && S.O.pollici && aiuti() && aMani()) annuncia(POLLICI, 6000); // il promemoria, alla prima parola di ogni turno
    posa = posaF = true; colore = 1; ruota = false; if (piano() && !tinta && libero(restante(S))) cambiaTinta(restante(S)); else if (!piano() && eraFoglio && tinta === NERO) cambiaTinta(0); eraFoglio = piano(); // boccetta piena a ogni parola
    salva("usate", [...new Set([...(leggi("usate") || []), parola.p])]);
    filo.invia({ t: "scelta", i });
  }

  // --- strumenti ---
  let regge = true, ruota = false, manico = null, dritta = null, tieni = null; // modalità rotazione, presa in corso, raddrizzamento in corso, dito che tiene premuto il tasto
  let sicuro = 0, eraFoglio = false, tinta = 0, spessore = 1, gomma = false, destra = leggi("mancino") ? "left" : "right", attivo = null, colore = 1, coloreVisto = 1, conta = 0, coda = [];
  const seme = Math.random().toString(36).slice(2, 6), liscia = new THREE.Vector3();
  const puoDisegnare = () => S?.fase === "gioco" && !!parola && !S.pausa;
  function nuovoTratto(g) { const t = creaTratto({ f: piano() ? 1 : 0, id: seme + ++conta, g: g ?? seme + conta, c: TINTE[tinta], w: SPESSORI[spessore] }); disegno.metti(t); return t; }
  function suono(da, a, dura, vol = 0.2, dove = audio?.destination) {
    if (audio?.state !== "running") return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.setValueAtTime(da, t); o.frequency.exponentialRampToValueAtTime(a, t + dura); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura); o.connect(g).connect(dove); o.start(t); o.stop(t + dura);
  }
  const finito = () => suono(220, 110, 0.25);
  // la conferma sonora dei pulsanti: con le dita non c'è vibrazione, quindi si deve sentire
  let muto = 0; const poi = (ms, ...a) => setTimeout(() => suono(...a), ms), tasti = {
    parola: () => { suono(523, 530, 0.14, 0.25); poi(100, 659, 670, 0.14, 0.25); poi(200, 784, 1047, 0.28, 0.28); },
    clic: (alto) => suono(alto ? 1100 : 900, alto ? 950 : 700, 0.05, 0.18),
    sordo: () => { const t = performance.now(); if (t - muto > 900) { muto = t; suono(150, 95, 0.1, 0.4); } }, // pizzico in zona vietata
    pronto: () => { suono(440, 450, 0.12, 0.25); poi(110, 660, 680, 0.22, 0.25); },
    ok: () => [523, 659, 784, 1047].forEach((f, i) => poi(i * 90, f, f * 1.01, 0.26, 0.22)), passa: () => [330, 262].forEach((f, i) => poi(i * 130, f, f, 0.24, 0.24)), tempo: () => [392, 330, 262, 196].forEach((f, i) => poi(i * 160, f, f, 0.35, 0.24)),
    mano: () => { suono(420, 620, 0.09, 0.22); poi(110, 620, 420, 0.11, 0.22); },
    ruota: (su) => su ? suono(330, 880, 0.2, 0.24) : suono(880, 330, 0.2, 0.24),
    niente: () => { suono(230, 210, 0.1, 0.25); poi(130, 190, 170, 0.16, 0.25); },
    dritto: () => { suono(700, 720, 0.09, 0.22); poi(90, 1050, 1080, 0.2, 0.22); },
    sicuro: () => { suono(620, 560, 0.09, 0.24); poi(130, 620, 760, 0.14, 0.24); },
    cancella: () => { suono(760, 70, 0.45, 0.3); soffio(audio, audio?.destination, 0.4, 0.35, 3200, 300); }
  };
  // tratto interrotto perché il visore ha perso la mano: se torna subito con le dita chiuse, si riprende da lì
  let sospeso = null; const sospendi = () => { if (attivo?.punti.length > 2) sospeso = { t: performance.now(), id: attivo.id, g: attivo.g, u: attivo.punti.at(-1).clone(), s: spinta.clone(), tinta, spessore }; };
  function iniziaTratto(p) {
    if (colore <= 0) return finito(); const o = sospeso; sospeso = null;
    if (o && performance.now() - o.t < 400 && o.tinta === tinta && o.spessore === spessore && disegno.tratti.has(o.id) && o.u.distanceTo(p) < 0.4) { attivo = nuovoTratto(o.g); attivo.aggiungi(o.u.x, o.u.y, o.u.z); disegno.lega(attivo); filo.invia(attivo.dati()); spinta.copy(o.s); ultimoPunto = performance.now(); return ricuci(p); }
    liscia.copy(p); attivo = nuovoTratto(); spinta.set(0, 0, 0); ultimoPunto = performance.now(); attivo.aggiungi(p.x, p.y, p.z); filo.invia(attivo.dati()); }
  const spinta = new THREE.Vector3(), CA = new THREE.Vector3(), CB = new THREE.Vector3(); let ultimoPunto = 0;
  // un punto in più: se il tratto è pieno ne comincia un altro saldato, e consuma colore
  function segna(q) {
    if (attivo.punti.length >= MAX_PUNTI) { const u = attivo.punti.at(-1), g = attivo.g; spedisci(); attivo = nuovoTratto(g); attivo.aggiungi(u.x, u.y, u.z); disegno.lega(attivo); filo.invia(attivo.dati()); }
    const u = attivo.punti.at(-1); colore = Math.max(0, colore - q.distanceTo(u) / (S?.O.pieno || 6.7)); spinta.subVectors(q, u).normalize(); attivo.aggiungi(q.x, q.y, q.z); coda.push(...mm(q)); if (!colore) { fineTratto(); finito(); }
  }
  // la mano è sparita per un attimo ed è tornata: invece di una riga dritta si passa con una curva che continua la direzione di prima
  function ricuci(p) {
    const da = CA.copy(attivo.punti.at(-1)), l = da.distanceTo(p), n = Math.min(40, Math.ceil(l / 0.008)), m1 = CB.subVectors(p, da).clone(), m0 = spinta.lengthSq() ? spinta.clone().multiplyScalar(l * 0.8) : m1;
    for (let i = 1; i <= n && attivo; i++) { const t = i / n, t2 = t * t, t3 = t2 * t; segna(new THREE.Vector3().addScaledVector(da, 2 * t3 - 3 * t2 + 1).addScaledVector(m0, t3 - 2 * t2 + t).addScaledVector(p, 3 * t2 - 2 * t3).addScaledVector(m1, t3 - t2)); } liscia.copy(p);
  }
  function continua(p, dt) {
    const adesso = performance.now(), buco = adesso - ultimoPunto; ultimoPunto = adesso; if (buco > 60 && buco < 600) { const l = attivo.punti.at(-1).distanceTo(p); if (l > 0.5) return fineTratto(); if (l > 0.025) return ricuci(p); }
    const corsa = liscia.distanceTo(p) / Math.max(dt, 0.001); liscia.lerp(p, 1 - Math.exp(-dt * Math.min(36, 11 + corsa * 34))); const u = attivo.punti.at(-1);
    if (liscia.distanceTo(u) < 0.005) return;
    segna(liscia);
  }
  function spedisci() { if (attivo && coda.length) filo.invia({ t: "p", id: attivo.id, p: coda }); coda = []; }
  function fineTratto() { spedisci(); attivo = null; }
  function togli(t) { disegno.togli(t.id); filo.invia({ t: "u", id: t.id }); }
  const inviaRotazione = () => { const g = disegno.gruppo; filo.invia({ t: "rot", p: g.position.toArray().map((n) => Math.round(n * 1e4) / 1e4), q: g.quaternion.toArray().map((n) => Math.round(n * 1e4) / 1e4) }); };
  function cambiaTinta(i) { // anche a metà di un tratto: si continua con il colore nuovo
    if (i < 0 || i === tinta) return; tinta = i;
    if (attivo) { const u = attivo.punti.at(-1), g = attivo.g; spedisci(); attivo = nuovoTratto(g); attivo.aggiungi(u.x, u.y, u.z); disegno.lega(attivo); filo.invia(attivo.dati()); }
  }
  // --- dispetti ---
  const effetti = new Effetti(scena, disegno.gruppo), fave = new Fave(scena), libero = (i) => i === restante(S) || (acceso(S?.O, i) && !(S?.rubati || []).includes(i)), finitoDispetto = (id) => filo.invia({ t: "finito", id });
  let fulmine = 0, bucato = false, fuochi = null, grazia = 0, stormo = [], zitti = 0, fuga = null, corsa = null, cacca = null, gesto = null, giro = null, mosso = false, colpoPistola = { max: 0, pronto: false, mira: 0 }, avvisoT = "", avvisoFino = 0;
  const annuncia = (t, ms = 3500, breve = t) => { avvisoT = S?.O.aiuti === 0 ? breve : t; avvisoFino = performance.now() + ms; };
  // promemoria dei gesti: due pollici in su = indovinata, due in giù = passo
  const POLLICI = "(pollici)", POLLICE = ["M4 14.500H9V27.500H4z", "M9 15L13.800 5.200Q14.800 2.900 17 3.500 19.500 4.300 18.900 7.500L18 12.500H25Q27.900 12.700 27.700 15 27.500 16.600 26.300 17 27.600 18 27 19.700 26.600 21 25.300 21.300 26.200 22.400 25.400 23.800 24.900 24.700 23.900 24.900 24.200 27.400 21.400 27.500H14.500Q11.500 27.500 9 25.800z", "M22.500 17H26M22 21.200H25.200M21.500 24.900H23.900"];
  function pollici(p, x, y, giu, c) { // i due pollici, uno per mano, specchiati
    for (const l of [-1, 1]) { const q = p.x; q.save(); q.translate(x + l * 50, y); q.scale(-l * 3.3, giu ? -3.3 : 3.3); q.translate(-15.8, -15.4); q.lineWidth = 2; q.lineJoin = q.lineCap = "round"; q.strokeStyle = "#1f1733"; POLLICE.forEach((d, i) => { const t = new Path2D(d); if (i < 2) { q.fillStyle = i ? c : "#fff1dc"; q.fill(t); } q.stroke(t); }); q.restore(); }
  }
  function azzeraDispetti() { fave.pulisci(); presaF.su = false; disegno.foglio.pulisci(); if (fuga) { fuga = null; filo.invia({ t: "vento", k: 0 }); filo.invia({ t: "gambe", d: null }); filo.invia({ t: "tela", da: null }); } bucato = false; corsa?.ferma(); corsa = null; cacca?.suono?.ferma(); fuochi = cacca = null; stormo = []; grazia = 0; effetti.pulisci(); chiudiOccasione(); for (const k in autori) delete autori[k]; }
  function subisci({ id, sq, contro }) { // con i cancheri spenti (cioè solo dai pulsanti di prova) niente vendetta
    if (!parola) return finitoDispetto(id); if (sq != null) { if (id !== "buco") autori[id] = { sq, contro }; effetti.tingi(id, COLORI[sq]); }
    if (id === "buco") { bucato = true; annuncia("Buco nel barattolo! Tappalo con l'indice", 3500, "Buco nel barattolo!"); suono(600, 250, 0.4, 0.2, sfx); }
    if (id === "colore") { annuncia("Colore impazzito!"); }
    if (id === "furto" || id === "furtotutto") { annuncia(id === "furto" ? "Rubata metà dei colori!" : `Ti resta solo il ${piano() ? "nero" : "bianco"}!`); ladro(audio, sfx, id === "furtotutto", () => suono(350, 200, 0.4, 0.2, sfx)); }
    if (id === "fulmine") { annuncia("Fulmine! Addio tavolozza"); effetti.colpisci(orologio.visible ? orologio.position.clone() : testa.clone().add(new THREE.Vector3(0, -0.4, -0.3)), testa); if (audio) saetta(audio, sfx); }
    if (id === "incendio") accendi();
    if (id === "fuga") scappa();
    if (id === "piccione" && piano()) { // sul foglio: visti dall'alto, partono dai bordi e girano sul disegno finché uno non sgancia
      fineTratto(); const n = S.O.quanti || 3, svelto = [1, 1.6, 2.2, 2.9, 3.6][(S.O.svelti || 3) - 1] / 2.2; let quando = Math.random() * 0.3;
      stormo = Array.from({ length: n }, (_, i) => { const l = Math.random() < 0.5 ? -1 : 1, su = Math.random() < 0.35, x = su ? (Math.random() - 0.5) * 0.9 : l * 0.66, y = su ? l * 0.5 : (Math.random() - 0.5) * 0.6, p = { i, fase: "attesa", t: 0, tra: quando, x, y, a: Math.atan2(-((Math.random() - 0.5) * 0.3 - x), (Math.random() - 0.5) * 0.2 - y), p: new THREE.Vector3(), z: 0.1, v: (0.3 + Math.random() * 0.1) * svelto, vita: (5.5 + Math.random() * 2 + (n - 3) * 0.7) / svelto, inviato: 1, o: Math.random() * 6 }; quando += 0.25 + Math.random() * 0.7; return p; });
      for (const p of effetti.piccioni) p.visible = false; annuncia(n === 1 ? "Un piccione! Prendi una fava e lanciala" : "Piccioni! Pizzica una fava e lanciala", 4500, n === 1 ? "Piccione!" : "Piccioni!");
    } else if (id === "piccione") { // direzioni mescolate e partenze sfalsate a caso: ogni volta è diverso
      const n = S.O.quanti || 3, larga = 2.3 / n, posti = Array.from({ length: n }, (_, k) => k); for (let k = n - 1; k > 0; k--) { const z = Math.floor(Math.random() * (k + 1)); [posti[k], posti[z]] = [posti[z], posti[k]]; }
      let quando = Math.random() * 0.4; const svelto = [1, 1.6, 2.2, 2.9, 3.6][(S.O.svelti || 3) - 1];
      stormo = posti.map((k, i) => { const p = { i, fase: "attesa", t: 0, tra: quando, lato: -1.15 + larga * (k + 0.5 + (Math.random() - 0.5) * 0.9), d: new THREE.Vector3(), p: new THREE.Vector3(), y: 0, inviato: i * 0.01, v: (0.85 + Math.random() * 0.35) * svelto, o: Math.random() * 6 }; quando += 0.25 + Math.random() * 1.1; return p; });
      for (const p of effetti.piccioni) p.visible = false;
      annuncia(n === 1 ? "Un piccione in arrivo! Sparagli" : `${["", "", "Due", "Tre", "Quattro", "Cinque", "Sei"][n]} piccioni in arrivo! Sparagli`, 4500, n === 1 ? "Piccione!" : "Piccioni!");
    }
  }
  // --- la fuga: al disegno spuntano le gambe e corre via; se non lo si cattura torna da solo, se lo si cattura va tirato a sé
  function scappa() {
    if (!disegno.tratti.size) return finitoDispetto("fuga"); fineTratto(); gesto = giro = manico = dritta = null; const b = disegno.ingombro(new THREE.Box3()), g = disegno.gruppo, c = b.getCenter(new THREE.Vector3()), m = b.getSize(new THREE.Vector3());
    fuga = { t: 0, fase: "via", da: g.position.clone(), c, sotto: Math.max(0.24, c.y - m.y / 2), largo: Math.min(0.11, Math.max(0.03, Math.hypot(m.x, m.z) * 0.18)), raggio: Math.max(0.16, m.length() / 2), dir: new THREE.Vector3(0, 0, -1).applyQuaternion(testaQ).setY(0).normalize(), s: 0, f: 0, inviato: 1, scosse: 0, verso: 0, estremo: null, ultima: 0, k: 0 };
    if (piano()) { fuga.q = g.quaternion.clone(); fuga.dir.set(0, 0, -1).applyQuaternion(fuga.q).setY(0).normalize(); fuga.raggio = 0.62; for (const q of [0, 0.9, 1.9]) soffio(audio, sfx, 1.5, 0.3, 260, 900, q); } // una folata porta via tutto il foglio, girato com'è
    annuncia(piano() ? "Che vento! Mano da ragno, scuotila e tira" : "Scappa! Mano da ragno, scuotila e tira", 5000, piano() ? "Folata di vento!" : "Scappa!"); corsa?.ferma(); corsa = insegui(audio, sfx);
  }
  function fineFuga() { if (!fuga) return; corsa?.ferma(); corsa = null; const p = fuga.da; disegno.poni(p.x, p.y, p.z, fuga.q); if (fuga.q) { disegno.foglio.vento(0); filo.invia({ t: "vento", k: 0 }); } fuga = null; mosso = true; effetti.corri(null); effetti.tessi(null); filo.invia({ t: "gambe", d: null }); filo.invia({ t: "tela", da: null }); finitoDispetto("fuga"); }
  function accendi() { // da uno a cinque focolai, il più possibile lontani tra loro; su un disegno piccolissimo possono essere meno
    const punti = [...disegno.tratti.values()].flatMap((t) => t.punti); if (!punti.length) return finitoDispetto("incendio");
    const c = [punti[Math.floor(Math.random() * punti.length)].clone()]; while (c.length < (S.O.fuochi_incendio || 3)) { let m = null, dm = 0.05; for (const p of punti) { const d = Math.min(...c.map((x) => x.distanceTo(p))); if (d > dm) { dm = d; m = p; } } if (!m) break; c.push(m.clone()); }
    if (piano()) for (const x of c) x.z = 0.05; effetti.grande = piano() ? 2.2 : 1; fuochi = { c, t: 0, inviato: 0 }; miraA.pausa = 0; effetti.accendi(c); filo.invia({ t: "fuoco", p: c.flatMap(mm) }); annuncia(S.O.mira_incendio ? "Al fuoco! Mira e getta l'acqua" : "Al fuoco! Getta l'acqua", 4500, "Al fuoco!"); fruscio(0.8, 0.3);
  }
  function brucia() { // le parti vicine ai focolai spariscono
    fineTratto(); const R = 0.095, c = fuochi.c.filter(Boolean); fuochi = null; grazia = performance.now() + 5000; effetti.spegni(); filo.invia({ t: "spegni" });
    if (piano()) { const b = c.map((x) => [x.x, x.y, 0.11 + Math.random() * 0.025].map(tre)); disegno.foglio.brucia(b); filo.invia({ t: "buchi", b }); ritaglia(b.map(([x, y, r]) => ({ c: new THREE.Vector3(x, y, 0), r: r * 0.98 }))); } // restano i buchi: lì non si disegna più fino al foglio nuovo
    else ritaglia(c.map((x) => ({ c: x, r: R })));
    finitoDispetto("incendio"); suono(200, 60, 0.6, 0.3, sfx); occasioneDito("incendio", false);
  }
  function pulisci() { azzeraDispetti(); fineTratto(); disegno.vuota(); filo.invia({ t: "clr" }); }
  function cancellaTutto() { fineTratto(); const v = [...disegno.tratti.values()]; if (disegno.foglio.buchi.length) { disegno.foglio.nuovo(); filo.invia({ t: "buchi", nuovo: 1, b: [] }); } v.forEach(togli); }
  // il tasto LISCIA: toglie il segno del pennello da tutto quello che c'è adesso; i tratti nuovi restano normali finché non lo si ripreme
  function lisciaTutto() {
    if (disegno.lisciata >= 0 || !puoDisegnare()) return; fineTratto(); sospeso = null;
    if (!disegno.liscia()) { tasti.niente(); annuncia(disegno.tratti.size ? "È già tutto liscio" : "Prima disegna qualcosa", 1800); return; }
    filo.invia({ t: "liscia" }); if (!S.O.effettiVisore) tasti.clic(true); slurp(audio, sfx);
  }
  // il tasto Ruota: un tocco accende e spegne la modalità, tenuto premuto raddrizza il disegno
  function cambiaRuota() { ruota = !ruota; if (ruota && !disegno.tratti.size) { ruota = false; tasti.niente(); annuncia("Prima disegna qualcosa", 1800); return; } tasti.ruota(ruota); if (!ruota) return; annuncia("Pizzica e muovi: il disegno gira", 2500, ""); }
  function raddrizza() { if (!disegno.tratti.size || fuga) return tasti.niente(); tasti.dritto(); fineTratto(); manico = null; dritta = { t: 0, da: disegno.gruppo.quaternion.clone(), c: disegno.gruppo.localToWorld(disegno.scatola(new THREE.Box3()).getCenter(new THREE.Vector3())) }; }
  // --- il dito medio: dopo un canchero compare un cerchio che si consuma; tenendo il dito alzato parte la vendetta sui telefoni di chi l'ha lanciato
  let occasione = null; const autori = {};
  function occasioneDito(id, respinto) { // respinto: true se ci si è difesi, false se è stato subito. Furti, colore impazzito e fulmine non hanno difesa e non danno la vendetta
    const da = autori[id], O = S?.O; delete autori[id]; if (!da || !parola || !O?.dispetti || !O.dito || !(O.ditoPicc || O.ditoMani)) return; if (O.ditoQuando !== 2 && O.ditoQuando !== (respinto ? 0 : 1)) return;
    occasione = { ...da, t: 0, su: 0, pausa: 0, inviato: 1 };
  }
  const chiudiOccasione = () => { if (!occasione) return; occasione = null; filo.invia({ t: "dito", k: 0 }); };
  const medio = (m, gia) => { const [i, me, an, mi] = ["index", "middle", "ring", "pinky"].map((d) => dritto(m, d)); return ![i, me, an, mi].includes(null) && me > (gia ? 0.82 : 0.9) && [i, an, mi].every((x) => x < (gia ? 0.88 : 0.8)); };
  function viviOccasione(dt) {
    const o = occasione; ditoP.mesh.visible = !!o; if (!o) { ditoP.prima = false; return; } if (!parola) { ditoP.mesh.visible = false; return chiudiOccasione(); }
    const dura = S.O.ditoCerchio, tempo = S.O.ditoTempo; if (!S.pausa) {
      const alzato = !attivo && mani.some((m) => m.input?.hand && m.viste && medio(m, o.su > 0)); if (alzato) { o.su += dt; o.pausa = 0; } else if (o.su && (o.pausa += dt) > 0.25) o.su = 0; if (!o.su) o.t += dt; // con il dito alzato il cerchio si ferma
      if (o.su >= tempo) { filo.invia({ t: "vendetta", sq: o.sq }); annuncia(`Vendetta contro ${o.contro}!`, 2200); if (audio) pernacchia(audio, sfx); ditoP.mesh.visible = false; return chiudiOccasione(); } if (o.t >= dura) { ditoP.mesh.visible = false; return chiudiOccasione(); }
    }
    const k = 1 - o.t / dura, h = Math.min(1, o.su / tempo); if ((o.inviato += dt) > 0.1) { o.inviato = 0; filo.invia({ t: "dito", k: Math.max(0.001, tre(k)), h: tre(h) }); }
    DX.set(0.2, 0.13, -0.72).applyQuaternion(testaQ).add(testa); if (!ditoP.prima) { ditoP.prima = true; ditoP.mesh.position.copy(DX); } ditoP.mesh.position.lerp(DX, 1 - Math.exp(-dt * 9)); ditoP.mesh.lookAt(testa);
    ditoP.disegna(Math.round(k * 200) + "," + Math.round(h * 100), (x) => {
      const giro = Math.PI * 2, su = -Math.PI / 2, tondo = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(160, 160, r, 0, giro); x.fill(); }; tondo(158, "#54447f"); x.fillStyle = "#ffd23f"; x.beginPath(); x.moveTo(160, 160); x.arc(160, 160, 158, su + giro * (1 - k), su + giro); x.fill();
      if (h) { x.strokeStyle = "#f0413e"; x.lineWidth = 20; x.beginPath(); x.arc(160, 160, 148, su, su + giro * h); x.stroke(); }
      x.save(); x.translate(48, 48); x.scale(7, 7); x.fillStyle = DITO.colore; x.fill(new Path2D(DITO.d)); x.restore();
    });
  }
  function getta(da, a) { // l'acqua scioglie il disegno. Se c'è un incendio, invece, lo spegne e basta
    if (fuochi || performance.now() < grazia) {
      if (fuochi) { finitoDispetto("incendio"); annuncia("Incendio spento!", 2000); occasioneDito("incendio", true); grazia = performance.now() + 5000; } fuochi = null; effetti.spegni(); disegno.spruzza(da.clone(), a); filo.invia({ t: "spegni", da: da.toArray().map(tre), a: a?.toArray().map(tre) }); spruzzo(audio, sfx, () => fruscio(0.9, 0.35)); return;
    }
    fineTratto(); disegno.sciogli(da.clone()); filo.invia({ t: "acqua", da: da.toArray().map((n) => Math.round(n * 1000) / 1000) }); spruzzo(audio, sfx, () => fruscio(0.9, 0.35));
  }
  // l'acqua a mira: conta la direzione dalla spalla alla boccia. La parabola arriva sul fuoco più vicino a quella direzione, e ogni lancio in avanti ne spegne uno
  const LA = new THREE.Vector3(), LD = new THREE.Vector3(), LF = new THREE.Vector3(), LM = new THREE.Vector3(), LS = new THREE.Vector3(); let miraA = { i: -1, t: 0, altro: -1, da: 0, pausa: 0, fermo: 0, s: 0 };
  const fiamma = (i) => disegno.gruppo.localToWorld(LF.copy(fuochi.c[i])).setY(LF.y + 0.03);
  function miraAcqua(lato) {
    const adesso = performance.now(); secchio.updateMatrixWorld(); secchio.localToWorld(LA.set(0, 0.08, 0));
    LS.set(lato === "left" ? -0.1 : 0.1, 0, 0).applyQuaternion(testaQ).setY(-0.2).add(testa); LD.copy(LA).sub(LS).addScaledVector(LM.set(0, 0, -1).applyQuaternion(testaQ), 0.15).normalize(); // un po' conta anche dove si guarda
    const fuori = (i) => LM.copy(fiamma(i)).sub(LS).angleTo(LD); let i = -1, best = 0.6; fuochi.c.forEach((c, k) => { if (!c) return; const x = fuori(k); if (x < best) { best = x; i = k; } }); // 34 gradi di tolleranza
    const prima = miraA.i; // si cambia fuoco solo se l'altro è nettamente più vicino, e per più di un attimo: durante il lancio la mano si sposta
    if (i >= 0 && prima >= 0 && i !== prima && fuochi.c[prima] && fuori(prima) < 0.7) { if (best > fuori(prima) * 0.8) miraA.altro = -1; else if (miraA.altro !== i) { miraA.altro = i; miraA.da = adesso; } if (miraA.altro < 0 || adesso - miraA.da < 130) i = prima; }
    if (i >= 0) { if (i !== prima) miraA.altro = -1; miraA.i = i; miraA.t = adesso; fiamma(i); } else LF.copy(LS).addScaledVector(LD, 1.2);
    effetti.arco(LA, LF, i >= 0); effetti.mirino.visible = i >= 0; if (i >= 0) { effetti.mirino.position.copy(LF); effetti.mirino.scale.setScalar(0.42); effetti.mirino.lookAt(testa); }
  }
  function gettaMirando() { // restituisce true quando non resta nessun fuoco
    const i = performance.now() - miraA.t < 350 && fuochi.c[miraA.i] ? miraA.i : -1, a = (i < 0 ? LF : fiamma(i)).clone(), da = LA.clone(); miraA.i = -1;
    if (i >= 0) fuochi.c[i] = null; const restano = fuochi.c.filter(Boolean).length; if (!restano) { getta(da, a); return true; }
    effetti.smorza(i); disegno.spruzza(da, a); filo.invia({ t: "getto", i, da: da.toArray().map(tre), a: a.toArray().map(tre) }); spruzzo(audio, sfx, () => fruscio(0.9, 0.35)); annuncia(i < 0 ? "Mancato! Mira meglio" : `Spento! Ne ${restano === 1 ? "resta 1" : `restano ${restano}`}`, 1500); return false;
  }
  function fruscio(dura, vol) { // rumore d'acqua
    if (audio?.state !== "running") return; const t = audio.currentTime, b = audio.createBuffer(1, Math.ceil(audio.sampleRate * dura), audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); n.buffer = b; f.type = "bandpass"; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(1800, t + dura * 0.3); f.frequency.exponentialRampToValueAtTime(400, t + dura);
    g.gain.setValueAtTime(0.01, t); g.gain.exponentialRampToValueAtTime(vol, t + dura * 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + dura); n.connect(f).connect(g).connect(sfx); n.start(t);
  }
  // toglie dai tratti solo quello che sta dentro le sfere {c, r}; il resto rimane, tagliato di netto
  const S1 = new THREE.Vector3(), S2 = new THREE.Vector3();
  function ritaglia(sfere) {
    let tolto = false;
    for (const t of [...disegno.tratti.values()]) {
      const p = t.punti, dentro = (q) => sfere.some((s) => s.c.distanceToSquared(q) < (s.r + t.w) ** 2);
      const passa = (a, b) => sfere.some((s) => { S1.copy(b).sub(a); const l = S1.lengthSq(), k = l ? Math.min(1, Math.max(0, S2.copy(s.c).sub(a).dot(S1) / l)) : 0; return S2.copy(a).addScaledVector(S1, k).distanceToSquared(s.c) < (s.r + t.w) ** 2; });
      if (!(p.length === 1 ? dentro(p[0]) : p.some((q, i) => i && passa(p[i - 1], q)))) continue;
      t.aggiorna(); tolto = true; const pezzi = []; let pezzo = null; const metti = (q, i) => { if (dentro(q)) pezzo = null; else { if (!pezzo) pezzi.push(pezzo = { da: i, p: [] }); pezzo.p.push(q); pezzo.a = i; } };
      p.forEach((q, i) => { if (i && passa(p[i - 1], q)) { const n = Math.ceil(q.distanceTo(p[i - 1]) / 0.004); for (let k = 1; k < n; k++) metti(p[i - 1].clone().lerp(q, k / n), i - 1 + k / n); } metti(q, i); });
      togli(t);
      for (const z of pezzi) {
        if (z.p.length < 2) continue; const i = Math.floor(z.da), n = creaTratto({ f: t.piano ? 1 : 0, id: seme + ++conta, g: t.g, c: t.c, w: t.w, k: (z.da > 0 || t.segue ? 1 : 0) | (z.a < p.length - 1 || t.prosegue ? 2 : 0) | (t.liscio ? 4 : 0), v: t.ritmo[i], o: t.inizio + t.arco[i] });
        z.p.forEach((q) => n.aggiungi(q.x, q.y, q.z)); disegno.metti(n); filo.invia(n.dati());
      }
    }
    return tolto;
  }
  // la gomma: cancella dove passa, anche tra una lettura e l'altra se la mano è veloce
  function cancellaVicino(p, g) {
    const adesso = performance.now(); if (g.quando && adesso - g.quando < 35) return false; g.quando = adesso; const da = g.da || p.clone(), n = Math.min(12, Math.ceil(da.distanceTo(p) / 0.02)), sfere = [{ c: p.clone(), r: GOMMA }];
    for (let k = 1; k < n; k++) sfere.push({ c: da.clone().lerp(p, k / n), r: GOMMA }); g.da = p.clone(); return ritaglia(sfere);
  }

  // --- mani nude: sagoma semitrasparente con il bordo chiaro ---
  const OSSA = ["wrist", "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip", ...["index", "middle", "ring", "pinky"].flatMap((d) => ["metacarpal", "phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"].map((o) => `${d}-finger-${o}`))];
  const pelle = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalMatrix * objectNormal; vV = -mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV;
      void main() {
        float bordo = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        gl_FragColor = vec4(mix(vec3(0.10, 0.07, 0.19), vec3(0.93, 0.89, 1.0), bordo), mix(0.42, 0.95, bordo));
        #include <colorspace_fragment>
      }` });
  const soloProfondita = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  async function vesti(m) {
    const lato = m.lato; if (m.sagoma?.userData.lato === lato) return;
    m.sagoma?.removeFromParent(); m.sagoma = null;
    try {
      const g = await new THREE.GLTFLoader().loadAsync(lato === "left" ? "mano-sinistra.glb" : "mano-destra.glb"); if (m.lato !== lato || m.sagoma) return;
      const o = m.sagoma = g.scene.children[0], pezzi = []; o.userData.lato = lato; o.visible = false; o.traverse((x) => x.isSkinnedMesh && pezzi.push(x));
      for (const x of pezzi) { // prima la profondità, poi il colore: così non si vedono le dita dietro alle dita
        const dietro = new THREE.SkinnedMesh(x.geometry, soloProfondita); dietro.bind(x.skeleton, x.bindMatrix); dietro.position.copy(x.position); dietro.quaternion.copy(x.quaternion); dietro.scale.copy(x.scale); x.parent.add(dietro);
        x.material = pelle; x.frustumCulled = dietro.frustumCulled = false; dietro.renderOrder = 4; x.renderOrder = 5;
      }
      m.dita.add(o); m.ossa = OSSA.map((n) => [n, o.getObjectByName(n)]).filter((c) => c[1]);
    } catch (e) { console.warn("Sagoma della mano non caricata", e); }
  }


  // --- controller ---
  const mani = [0, 1].map((i) => {
    const raggio = render.xr.getController(i), m = { raggio, lato: null, input: null, premuto: false, su: {}, dita: render.xr.getHand(i) }; scena.add(raggio, m.dita);

    const penna = new THREE.Group(), asta = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.006, 0.12, 12), new THREE.MeshLambertMaterial({ color: "#fff1dc" }));
    m.asta = asta; m.punta = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial()); asta.rotation.x = Math.PI / 2; asta.position.z = -0.005; m.punta.position.z = -0.07; penna.add(asta, m.punta); raggio.add(penna); m.penna = penna;
    m.linea = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: "#fff1dc", transparent: true, opacity: 0.6 })); raggio.add(m.linea);
    raggio.addEventListener("connected", (e) => { m.input = e.data; m.lato = e.data.handedness === "none" ? (i ? "left" : "right") : e.data.handedness; if (e.data.hand) vesti(m); });
    raggio.addEventListener("disconnected", () => { m.input = null; if (m.lato === destra) { if (attivo) { sospendi(); if (m.pz) m.pz.scusa = 0.4; } fineTratto(); } m.lato = null; m.premuto = false; if (m.sagoma) m.sagoma.visible = false; });
    return m;
  });
  const vibra = (m, f = 0.4, ms = 30) => m.input?.gamepad?.hapticActuators?.[0]?.pulse?.(f, ms);

  // --- dita: pollice e indice uniti valgono come il grilletto ---
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), aMani = () => mani.some((m) => m.input?.hand);
  const punto = (m, nome, v) => { const j = m.dita.joints[nome]; return j?.visible ? v.setFromMatrixPosition(j.matrixWorld) : null; };
  // quanto è dritto un dito: 1 = disteso, circa 0,5 = chiuso
  const VD = [0, 1, 2, 3].map(() => new THREE.Vector3());
  function dritto(m, dito) {
    const p = ["phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"].map((o, i) => punto(m, `${dito}-finger-${o}`, VD[i])); if (p.some((x) => !x)) return null;
    return p[0].distanceTo(p[3]) / (p[0].distanceTo(p[1]) + p[1].distanceTo(p[2]) + p[2].distanceTo(p[3]) + 1e-6);
  }
  // orientamento della mano: A dal mignolo all'indice, F dal polso alle nocche, W dove guarda il palmo, C centro della presa
  const TV0 = new THREE.Vector3(), TV1 = new THREE.Vector3();
  function telaio(m) {
    const t = m.telaio ??= { A: new THREE.Vector3(), F: new THREE.Vector3(), W: new THREE.Vector3(), C: new THREE.Vector3(), ok: false, palmo: 0, dita: 0 };
    const i = punto(m, "index-finger-phalanx-proximal", t.A), g = punto(m, "pinky-finger-phalanx-proximal", TV0), c = punto(m, "middle-finger-phalanx-proximal", t.C), w = punto(m, "wrist", TV1); t.ok = !!(i && g && c && w); if (!t.ok) return t;
    t.F.copy(c).sub(w); t.A.sub(g).normalize(); t.F.addScaledVector(t.A, -t.F.dot(t.A)).normalize(); t.W.crossVectors(t.F, t.A).multiplyScalar(m.lato === "left" ? 1 : -1); t.C.addScaledVector(t.W, 0.03).addScaledVector(t.F, -0.004);
    TV0.copy(testa).sub(t.C).setY(0).normalize(); t.palmo = t.W.dot(TV0); t.dita = t.F.dot(TV0); // 1 = rivolto verso chi gioca
    TV0.copy(testa).sub(t.C).normalize(); t.occhi = t.W.dot(TV0); t.ditaOcchi = t.F.dot(TV0); t.viso = Math.max(t.palmo, t.occhi); // come palmo, ma vale anche se la mano è sotto gli occhi e guarda in su verso il viso
    return t;
  }

  // gesti della mano che disegna. Se il gesto è già in corso le soglie sono più larghe, così non sfarfalla
  // +1 pollice in su, -1 in giù, con le altre dita chiuse
  function pollice(m) {
    if (["index", "middle", "ring", "pinky"].some((d) => { const x = dritto(m, d); return x == null || x > 0.8; })) return 0;
    const t = punto(m, "thumb-tip", VD[0]), b = punto(m, "thumb-metacarpal", VD[1]), k = punto(m, "index-finger-phalanx-proximal", VD[2]); const n = punto(m, "middle-finger-phalanx-intermediate", VD[3]); if (!t || !b || !k || !n || t.distanceTo(k) < 0.045 || t.distanceTo(n) < 0.05) return 0; // appoggiato sulle dita = pugno, non pollice alzato
    const y = t.sub(b).normalize().y; return y > 0.72 ? 1 : y < -0.72 ? -1 : 0;
  }
  // mano a pistola: direzione dell'indice e altezza del pollice
  const PG = { ok: false, da: new THREE.Vector3(), dir: new THREE.Vector3(), pollice: 0 };
  function pistola(m) {
    const i = dritto(m, "index"), a = ["middle", "ring", "pinky"].filter((d) => (dritto(m, d) ?? 1) < 0.86).length; PG.ok = false; if (i == null || i < 0.84 || a < 2) return PG;
    const k = punto(m, "index-finger-phalanx-proximal", VD[0]), p = punto(m, "index-finger-tip", VD[1]), t = punto(m, "thumb-tip", VD[2]); if (!k || !p || !t) return PG;
    PG.ok = true; PG.da.copy(p); PG.dir.copy(p).sub(k).normalize(); PG.pollice = t.distanceTo(k); return PG;
  }
  // pugno: tutte e quattro le dita richiuse. Nel pizzico l'indice resta quasi disteso, quindi i due non si confondono
  function pugno(m) { const x = ["index", "middle", "ring", "pinky"].map((d) => dritto(m, d)); return !x.includes(null) && x.every((y) => y < 0.66); }
  // mano da ragno: indice e mignolo distesi, medio e anulare chiusi
  function ragno(m, gia) { const [i, me, an, mi] = ["index", "middle", "ring", "pinky"].map((d) => dritto(m, d)); return ![i, me, an, mi].includes(null) && i > (gia ? 0.78 : 0.86) && mi > (gia ? 0.74 : 0.84) && me < (gia ? 0.9 : 0.82) && an < (gia ? 0.9 : 0.82); }
  const ultimaC = new THREE.Vector3(), GA = new THREE.Vector3(), GF = new THREE.Vector3(), GW = new THREE.Vector3();
  function gestoMano(m, ora) {
    const [i, me, an, mi] = ["index", "middle", "ring", "pinky"].map((d) => dritto(m, d)); if ([i, me, an, mi].includes(null)) return null; const T = m.telaio;
    const si = (x, g) => x > (ora === g ? 0.82 : 0.92);
    // come se reggesse un barattolo, con il palmo girato verso il viso
    if (T.viso > (ora === "pompa" ? 0.25 : 0.6) && m.stretta > (ora === "pompa" ? 0.012 : 0.02) && [i, me, an, mi].every((x) => x < (ora === "pompa" ? 0.98 : 0.92))) return "pompa";
    if (m.stretta < 0.045) return null;
    if ([i, me, an, mi].every((x) => si(x, "spingi"))) { // mano aperta con il palmo in avanti
      const a = punto(m, "index-finger-phalanx-proximal", GA), b = punto(m, "pinky-finger-phalanx-proximal", GW), c = punto(m, "middle-finger-phalanx-proximal", GF), w = punto(m, "wrist", VD[0]); if (!a || !b || !c || !w) return null;
      a.sub(b).normalize(); VD[1].copy(w).sub(testa).setY(0).normalize(); c.sub(w).normalize(); GW.crossVectors(c, a).normalize().multiplyScalar(m.lato === "left" ? 1 : -1);
      if (GW.dot(VD[1]) > (ora === "spingi" ? 0.3 : 0.5) && c.y > (ora === "spingi" ? 0.2 : 0.45)) return "spingi";
    }
    return null;
  }
  const vivi = () => stormo.filter((p) => ["attesa", "arriva", "sale", "posa"].includes(p.fase)), bersaglio = () => vivi().length > 0;
  // Quando una mano copre l'altra il visore sbaglia a stimare le dita (di solito le vede aperte).
  // Finché le mani sono vicine, la mano che regge la tanica conserva l'ultima forma vista bene e segue solo il polso.
  const inverso = new THREE.Matrix4(), scalaUno = new THREE.Vector3(1, 1, 1), misto = new THREE.Matrix4();
  function tieniForma(m, altraMano, dt) {
    const gg = m.dita.joints, polso = gg.wrist, centro = gg["middle-finger-phalanx-proximal"]; if (!polso || !centro) return;
    const f = m.forma ??= { ossa: new Map(), p: new THREE.Vector3(), q: new THREE.Quaternion(), palmo: new THREE.Vector3(), pronta: false, ferma: false, persa: 0 };
    const riferimento = f.ferma || !centro.visible ? f.palmo : centro.position, dito = altraMano?.dita.joints["index-finger-tip"], pol2 = altraMano?.dita.joints["middle-finger-phalanx-proximal"];
    const d = m.libera ? 9 : Math.min(dito?.visible ? dito.position.distanceTo(riferimento) : 9, pol2?.visible ? pol2.position.distanceTo(riferimento) : 9);
    if (f.pronta && m.regge && d < (f.ferma ? 0.28 : 0.24)) { // solo se sta reggendo il barattolo: la forma da tenere è la presa più stretta vista
      f.ferma = true;
    } else if (d < 9 || m.libera || !altraMano?.input) f.ferma = false; // se l'altra mano sparisce del tutto, si aspetta che torni
    if (!f.ferma) {
      if (!polso.visible || !centro.visible) return;
      f.p.copy(polso.position); f.q.copy(polso.quaternion); f.palmo.copy(centro.position); f.persa = 0; inverso.copy(polso.matrix).invert(); f.pronta = true;
      for (const n in gg) if (n !== "wrist") { if (!gg[n].visible) { f.pronta = f.ossa.size > 20; continue; } if (!f.ossa.has(n)) f.ossa.set(n, new THREE.Matrix4()); f.ossa.get(n).multiplyMatrices(inverso, gg[n].matrix); }
      const punta = gg["middle-finger-tip"], quanto = punta?.visible ? Math.abs(punta.position.distanceTo(centro.position) - 0.036) : 9; if (f.pronta && quanto < 0.022 && quanto < (f.presa ?? 9) + 0.002) { f.presa = quanto; f.pugno ??= new Map(); for (const [n, x] of f.ossa) { if (!f.pugno.has(n)) f.pugno.set(n, new THREE.Matrix4()); f.pugno.get(n).copy(x); } }
      return;
    }
    if (polso.visible) { const k = 1 - Math.exp(-dt * 14); f.p.lerp(polso.position, k); f.q.slerp(polso.quaternion, k); f.persa = 0; } else if ((f.persa += dt) > 2) { f.ferma = false; f.pronta = false; return; }
    if (f.pugno) { const k = 1 - Math.exp(-dt * 12); for (const [n, x] of f.pugno) { const o = f.ossa.get(n)?.elements; if (o) for (let i = 0; i < 16; i++) o[i] += (x.elements[i] - o[i]) * k; } } // le dita si stringono attorno al barattolo
    m.dita.visible = true; misto.compose(f.p, f.q, scalaUno);
    for (const n in gg) {
      const g = gg[n]; if (n === "wrist") g.matrix.copy(misto); else if (f.ossa.has(n)) g.matrix.multiplyMatrices(misto, f.ossa.get(n)); else continue;
      g.matrix.decompose(g.position, g.quaternion, g.scale); g.visible = true; g.matrixWorldNeedsUpdate = true;
    }
    f.palmo.copy(centro.position);
  }
  // Pizzico: 1 = premuto. Parte quando le dita si toccano (distanza scelta nelle impostazioni) o quando si sono appena chiuse e si fermano a un soffio da lì.
  // Lungo la linea dello sguardo il visore misura male, quindi in quella direzione la distanza pesa meno. Una volta partito, non si stacca per un'incertezza di un attimo.
  const PA = new THREE.Vector3(), PB = new THREE.Vector3();
  function pinza(m, tocco, extra, dt) {
    const s = m.pz ??= { prima: 1, alto: 0, apre: 0, persa: 0, corsa: 0, dove: new THREE.Vector3(), scusa: 0 }, era = m.premuto; s.scusa -= dt;
    // quando la mano corre il visore la vede peggio: più è veloce (da 0,4 a 1,2 m/s) e più si è tolleranti
    const svelta = Math.min(1, Math.max(0, (s.corsa - 0.4) / 0.8)); if (!m.viste) { s.persa += dt; s.prima = 1; if (era && s.persa < 0.15 + 0.12 * svelta) return 1; if (era) { s.scusa = 0.3; if (attivo) sospendi(); } return 0; }
    if (s.persa || !s.nota) s.nota = true; else s.corsa += (Math.min(4, s.dove.distanceTo(m.presa) / Math.max(dt, 0.001)) - s.corsa) * (1 - Math.exp(-dt * 12)); s.dove.copy(m.presa); s.persa = 0;
    if (tocco < 0.016) tocco += Math.max(0.004 * svelta, s.scusa > 0 ? 0.004 : 0);
    punto(m, "thumb-tip", PA); punto(m, "index-finger-tip", PB); PB.sub(PA); const z = PB.dot(PA.sub(testa).normalize()), d = Math.sqrt(Math.max(0, PB.lengthSq() - z * z) + z * z * 0.36), v = (d - s.prima) / Math.max(dt, 0.001);
    s.prima = d; s.alto = Math.max(d, s.alto - dt * 0.06);
    if (era) { s.apre = d > tocco + 0.009 + extra ? s.apre + dt : 0; return d > tocco + 0.017 + extra || s.apre > 0.08 + 0.04 * svelta ? 0 : 1; }
    s.apre = 0; const visto = (m.input.gamepad?.buttons?.[0]?.value || 0) > 0.95; // anche il visore pensa che sia un pizzico
    return d < tocco || (d < tocco + 0.003 && v > -0.02 && s.alto > d + 0.015) || (visto && d < tocco + 0.004) ? 1 : 0;
  }
  // regge il barattolo: medio, anulare e mignolo piegati. Per lasciarlo la mano si deve aprire in modo evidente
  function controllaPresa(m, dt) {
    const x = ["middle", "ring", "pinky"].map((d) => dritto(m, d)); if (x.includes(null)) return; const k = (x[0] + x[1] + x[2]) / 3, vuole = k < (m.regge ? 0.82 : 0.7);
    m.cambia = vuole === !!m.regge ? 0 : (m.cambia || 0) + dt; if (m.cambia > (m.regge ? 0.35 : 0.1)) { m.regge = vuole; m.cambia = 0; }
  }
  function leggiDita(m) {
    if (m.sagoma) {
      m.sagoma.visible = !!m.dita.joints.wrist?.visible;
      for (const [n, o] of m.ossa || []) { const j = m.dita.joints[n]; if (j?.visible) { o.position.copy(j.position); o.quaternion.copy(j.quaternion); } }
    }
    m.dita.updateWorldMatrix(true, true);
    const a = punto(m, "thumb-tip", V1), b = punto(m, "index-finger-tip", V2); m.viste = !!(a && b);
    if (m.viste) { m.stretta = a.distanceTo(b); (m.presa ??= new THREE.Vector3()).copy(a).lerp(b, 0.5); (m.indice ??= new THREE.Vector3()).copy(b); }
  }

  // --- pannelli ---
  const LT = 0.2 * 700 / 640, AT = 0.25 * 814 / 800; // la tavolozza: un filo più larga e più alta di prima, così i colori crescono e respirano
  const mini = new Pannello(0.13, 0.05, 416, 160), tavolozza = new Pannello(LT, AT, 700, 814), grande = new Pannello(1.2, 0.68, 1200, 680); scena.add(grande.mesh); scena.add(tavolozza.mesh); scena.add(mini.mesh);
  const avviso = new Pannello(0.52, 0.09, 1040, 180), etichetta = new Pannello(0.17, 0.056, 544, 180); for (const p of [avviso, etichetta]) { p.mesh.visible = false; p.mesh.renderOrder = 40; scena.add(p.mesh); } avviso.mesh.material.depthTest = false; avviso.mesh.renderOrder = 70;
  const ditoP = new Pannello(0.115, 0.115, 320, 320); ditoP.mesh.visible = false; ditoP.mesh.material.depthTest = false; ditoP.mesh.renderOrder = 71; scena.add(ditoP.mesh);
  tavolozza.alto = AT; mini.alto = 0.05; tavolozza.mesh.scale.setScalar(0.92);
  // l'orologio al polso, nello stesso stile della mano, e il fascio di luce che proietta la tavolozza
  const orologio = new THREE.Group(), quadrante = new THREE.MeshBasicMaterial({ color: "#fff1dc" });
  { const cint = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0065, 10, 40), pelle), cassa = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0205, 0.009, 28), pelle), vetro = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 28).rotateX(-Math.PI / 2), quadrante);
    cint.scale.set(1, 0.8, 2.1); cassa.position.y = 0.0285; vetro.position.y = 0.0335; orologio.add(cint, cassa, vetro); cint.renderOrder = cassa.renderOrder = 6; vetro.renderOrder = 7; orologio.visible = false; scena.add(orologio); }
  const raggi = new THREE.BufferGeometry(); raggi.setAttribute("position", new THREE.BufferAttribute(new Float32Array(15), 3)); raggi.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  const fascio = new THREE.Mesh(raggi, new THREE.MeshBasicMaterial({ color: "#fff1dc", transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); fascio.frustumCulled = false; fascio.visible = false; scena.add(fascio);
  // i barattoli: la parte stretta (3 cm) sta nella mano, la bocca svasata sporge sopra il pugno
  const plastica = new THREE.MeshLambertMaterial({ color: "#d9cff2", emissive: "#3a2d5c" }), liquido = new THREE.MeshLambertMaterial(), acqua = new THREE.MeshLambertMaterial({ color: "#6fd0ff", emissive: "#1d5f86" });
  const vetroChiaro = pelle.clone(); vetroChiaro.fragmentShader = pelle.fragmentShader.replace("mix(0.42, 0.95, bordo)", "mix(0.06, 0.8, bordo)"); // trasparente, per vedere il livello
  function barattolo(dentro) {
    const g = new THREE.Group(), tornio = (p, m, o = 0) => { const x = new THREE.Mesh(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 28), m); x.renderOrder = o; g.add(x); };
    // il liquido viene ritagliato all'altezza giusta: quattro quinti del pieno stanno nella bocca larga, la parte che si vede sopra la mano
    const pieno = new THREE.Mesh(new THREE.BufferGeometry(), dentro); g.add(pieno); let visto = -1;
    g.livello = (k) => {
      k = Math.round(k * 80) / 80; if (k === visto) return; visto = k; pieno.visible = k > 0; if (!k) return;
      const y = k > 0.2 ? 0.036 + (k - 0.2) / 0.8 * 0.038 : -0.052 + k / 0.2 * 0.088, p = [[0, -0.052], [0.0125, -0.052]];
      if (y <= 0.036) p.push([0.0125, y]); else { p.push([0.0125, 0.036]); if (y <= 0.054) p.push([0.0125 + (y - 0.036) / 0.018 * 0.0155, y]); else p.push([0.028, 0.054], [0.028, y]); } p.push([0, y]);
      pieno.geometry.dispose(); pieno.geometry = new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), 28);
    };
    g.livello(1);
    tornio([[0, -0.058], [0.0145, -0.058], [0.016, -0.055], [0.016, 0.036], [0.032, 0.053], [0.032, 0.082]], vetroChiaro, 6);
    for (const [r, y] of [[0.032, 0.082], [0.016, -0.056]]) { const b = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0028, 8, 32).rotateX(Math.PI / 2), plastica); b.position.y = y; g.add(b); }
    g.visible = false; scena.add(g); return g;
  }
  const tanica = barattolo(liquido), secchio = barattolo(acqua);
  const perdite = [0, 1, 2].map(() => { const g = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), liquido); g.visible = false; scena.add(g); return g; });
  const cerchio = new THREE.Mesh(new THREE.TorusGeometry(1, 0.01, 6, 160).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#fff1dc", transparent: true, opacity: 0.3 }));
  { const g = cerchio.geometry, v = [...g.index.array]; g.setIndex(v.filter((_, k) => Math.floor(k / 6) % 160 % 4 < 2)); } // tratteggiato: due spicchi sì e due no
  cerchio.visible = false; scena.add(cerchio);
  // tutto segue il pugno: A lungo il manico, F verso le nocche, W verso il palmo, C centro del pugno
  const A = new THREE.Vector3(), F = new THREE.Vector3(), C = new THREE.Vector3(), Z = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3(), K = new THREE.Matrix4(), QR = new THREE.Quaternion(), QS = new THREE.Quaternion(), ALTO = new THREE.Vector3(0, 1, 0), POLSO = new THREE.Vector3();
  function impugna(m, pan, testa, dt, subito) {
    const nuda = !!m.input.hand, liscio = subito ? 1 : 1 - Math.exp(-dt * 20);
    if (nuda) {
      const ind = punto(m, "index-finger-phalanx-proximal", A), mig = punto(m, "pinky-finger-phalanx-proximal", Z), med = punto(m, "middle-finger-phalanx-proximal", C), pol = punto(m, "wrist", POLSO); if (!ind || !mig || !med || !pol) return;
      F.copy(med).sub(pol); A.sub(Z).normalize(); F.addScaledVector(A, -F.dot(A)).normalize(); W.crossVectors(F, A).multiplyScalar(m.lato === "left" ? 1 : -1); C.addScaledVector(W, 0.03).addScaledVector(F, -0.004);
    } else {
      m.raggio.getWorldPosition(C); m.raggio.getWorldQuaternion(QS); A.set(0, 1, 0).applyQuaternion(QS); F.set(0, 0, -1).applyQuaternion(QS); W.set(m.lato === "left" ? 1 : -1, 0, 0).applyQuaternion(QS);
    }
    tanica.visible = pan === tavolozza && regge;
    tanica.position.lerp(C, liscio); tanica.quaternion.slerp(QS.setFromRotationMatrix(K.makeBasis(W, A, Z.crossVectors(W, A))), liscio); tanica.updateMatrixWorld();
    if (!nuda) return;
    orologio.visible = true; quadrante.color.set(COLORI[S ? S.turno % S.O.n : 0]).lerp(BIANCO, 0.35);
    Y.copy(W).negate(); orologio.quaternion.slerp(QS.setFromRotationMatrix(K.makeBasis(Z.crossVectors(Y, F), Y, F)), liscio); orologio.position.lerp(POLSO.addScaledVector(F, -0.014), liscio); orologio.updateMatrixWorld();
    const t = 0.62; Z.copy(F).multiplyScalar(-Math.cos(t)).addScaledVector(A, Math.sin(t)); Y.copy(A).multiplyScalar(Math.cos(t)).addScaledVector(F, Math.sin(t)); C.addScaledVector(A, 0.1).addScaledVector(F, 0.09).addScaledVector(W, -0.09);
    QR.setFromRotationMatrix(K.makeBasis(W.crossVectors(Y, Z), Y, Z)); QS.setFromRotationMatrix(K.lookAt(testa, C, ALTO)); QR.slerp(QS, 0.45);
    C.addScaledVector(Y.set(0, 1, 0).applyQuaternion(QR), pan.alto / 2 * pan.mesh.scale.y);
    pan.mesh.position.lerp(C, liscio); pan.mesh.quaternion.slerp(QR, liscio); pan.mesh.updateMatrixWorld();
    const lx = pan === mini ? 0.065 : LT / 2, ly = pan.alto / 2, v = raggi.attributes.position; v.setXYZ(0, ...orologio.localToWorld(Y.set(0, 0.034, 0)).toArray());
    [[-lx, -ly], [lx, -ly], [lx, ly], [-lx, ly]].forEach(([x, y], i) => v.setXYZ(i + 1, ...pan.mesh.localToWorld(Y.set(x * 0.94, y * 0.96, -0.001)).toArray())); v.needsUpdate = true; fascio.visible = pan.mesh.visible;
  }
  const BIANCO = new THREE.Color("#ffffff");
  const disegnaMini = () => mini.disegna("m", () => { const su = mini.tasto("r", 0, 0, 416, 160, () => { posa = true; }); mini.riquadro(0, 0, 416, 160, 44, su ? "#fff1dc" : "#54447f"); mini.scritta("Ricentra", 208, 84, 64, su ? "#1f1733" : "#fff1dc"); });
  const aiuti = () => S?.O.aiuti !== 0;
  const tempo = () => { const s = Math.ceil((S?.resta || 0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const conCancella = () => S?.O.cancella !== 0 || !aMani(); // con i controller il gesto dell'acqua non c'è: il bottone resta
  function disegnaTavolozza() {
    const p = tavolozza, sec = Math.ceil((S?.resta || 0) / 1000);
    p.disegna([parola?.p, tempo(), tinta, spessore, gomma, S?.pausa, rete, S?.turno, !colore, bucato, regge, S?.rubati, S?.O.colori, S?.O.aiuti, performance.now() < sicuro, ruota, conCancella(), disegno.lisciata >= 0, tieni ? Math.round(tieni.t * 30) + (tieni.fatto ? "f" : "") : ""].join(), () => {
      p.riquadro(0, 0, 700, 814, 50, COLORI[S.turno % S.O.n]); p.riquadro(8, 8, 684, 798, 43, "#3a2d5c");
      p.scritta(parola?.p ?? "", 350, 72, 72, "#fff1dc", 600, 640);
      p.scritta(rete !== "collegato" ? "TV scollegata" : S?.pausa ? "In pausa" : bucato && aiuti() ? (regge ? "Buco! Tappalo con l'indice" : "Buco! Chiudi la mano e tappalo") : !colore && aiuti() ? (regge ? "Colore finito: intingi l'indice!" : "Colore finito: chiudi la mano!") : `${tempo()}  ·  ${parola?.punti ?? 0} ${parola?.punti === 1 ? "punto" : "punti"}`, 350, 143, 40, sec <= 10 || (aiuti() && (!colore || bucato)) ? "#ffd23f" : "#cfc3ea", 500);
      const fermi = ruota, tocca = (...a) => !fermi && p.tasto(...a), giu = (id) => p.premuto === id; p.x.globalAlpha = fermi ? 0.25 : 1; // in modalità rotazione non servono
      const ci = ORDINE.filter((i) => i === restante(S) || acceso(S?.O, i)), due = ci.length > 7, riga = due ? Math.ceil(ci.length / 2) : ci.length, passo = Math.min(104, 644 / riga), lato = passo - 16; // meno colori ci sono, più i riquadri sono grandi
      ci.forEach((i, posto) => {
        const sotto = posto >= riga, quanti = sotto ? ci.length - riga : riga, cx = 350 - quanti * passo / 2 + (posto % riga + 0.5) * passo, cy = due ? (sotto ? 340 : 236) : 288, q = (l, r, c) => p.riquadro(cx - l / 2, cy - l / 2, l, l, r, c);
        if (!libero(i)) { q(lato, 21, "#1f1733"); p.x.strokeStyle = "#7c69ad"; p.x.lineWidth = 7; p.x.lineCap = "round"; p.x.beginPath(); p.x.moveTo(cx - 13, cy - 13); p.x.lineTo(cx + 13, cy + 13); p.x.moveTo(cx + 13, cy - 13); p.x.lineTo(cx - 13, cy + 13); p.x.stroke(); return; }
        const su = tocca("c" + i, cx - passo / 2, cy - 52, passo, 104, () => { cambiaTinta(i); gomma = false; tasti.clic(); }), preso = !gomma && i === tinta;
        // tre stati ben diversi: sotto il dito cresce, premuto si schiaccia con il bordo giallo, scelto ha la cornice chiara e la spunta
        if (giu("c" + i)) { q(lato + 14, 27, "#ffd23f"); q(lato - 2, 19, "#1f1733"); q(lato - 14, 14, TINTE[i]); }
        else if (su) { q(lato + 24, 31, preso ? "#fff1dc" : "#cdb8ff"); q(lato + 12, 26, "#1f1733"); q(lato + 4, 23, TINTE[i]); }
        else if (preso) { q(lato + 20, 29, "#fff1dc"); q(lato + 4, 22, "#1f1733"); q(lato - 4, 18, TINTE[i]); }
        else { q(lato, 21, i === NERO ? "#b9add6" : "#1f1733"); q(lato - 8, 18, TINTE[i]); }
        if (preso) { const x = p.x, bx = cx + lato / 2 - 4, by = cy + lato / 2 - 4; x.fillStyle = "#1f1733"; x.beginPath(); x.arc(bx, by, 21, 0, 7); x.fill(); x.fillStyle = "#fff1dc"; x.beginPath(); x.arc(bx, by, 17, 0, 7); x.fill(); x.strokeStyle = "#1f1733"; x.lineWidth = 5; x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(bx - 8, by + 1); x.lineTo(bx - 2, by + 7); x.lineTo(bx + 9, by - 6); x.stroke(); }
      });
      // lo sfondo dei pulsanti, con gli stessi tre stati dei colori; restituisce il colore della scritta
      const fondo = (id, x, y, w, su, on) => {
        if (giu(id)) { p.riquadro(x + 5, y + 5, w - 10, 94, 27, "#ffd23f"); return "#1f1733"; }
        if (su) { p.riquadro(x - 4, y - 4, w + 8, 112, 34, on ? "#cdb8ff" : "#fff1dc"); p.riquadro(x + 3, y + 3, w - 6, 98, 28, on ? "#fff1dc" : "#7c69ad"); } else p.riquadro(x, y, w, 104, 30, on ? "#fff1dc" : "#54447f");
        return on ? "#1f1733" : "#fff1dc";
      };
      SPESSORI.forEach((_, i) => {
        const x = 30 + i * 130, su = tocca("s" + i, x, 426, 120, 104, () => { spessore = i; gomma = false; tasti.clic(); });
        p.x.fillStyle = fondo("s" + i, x, 426, 120, su, !gomma && i === spessore); p.x.beginPath(); p.x.arc(x + 60, 478, [9, 19, 36][i], 0, 7); p.x.fill();
      });
      const b = (id, s, x, y, w, f, on) => { const su = (id === "g" ? tocca : p.tasto.bind(p))(id, x, y, w, 104, f); p.scritta(s, x + w / 2, y + 54, 40, fondo(id, x, y, w, su, on), 600, w - 24); };
      b("g", "Gomma", 420, 426, 250, () => { gomma = !gomma; tasti.clic(gomma); }, gomma); p.x.globalAlpha = 1;
      if (!piano()) { const su = p.tasto("r", 30, 544, 380, 104, () => { tieni = { t: 0, fatto: false }; }), k = tieni ? Math.min(1, Math.max(0, tieni.t - 0.12) / (PIENO - 0.12)) : 0, scuro = ruota ? "#1f1733" : "#fff1dc";
        fondo("", 30, 544, 380, su, ruota);
        if (k > 0) { p.x.save(); p.x.beginPath(); p.x.roundRect(30, 544, 380, 104, 30); p.x.clip(); p.x.fillStyle = "#ffbc2b"; p.x.fillRect(30, 544, 380 * k, 104); p.x.restore(); }
        p.scritta(ruota ? "Rotazione accesa" : "Ruota", 220, 582, 40, k > 0.5 ? "#1f1733" : scuro, 600, 350); p.scritta(tieni?.fatto ? "Raddrizzato" : "tieni premuto: raddrizza", 220, 622, 26, k > 0.5 || ruota ? "#1f1733" : "#cfc3ea", 500, 350); }
      b("l", "LISCIA", piano() ? 30 : 420, 544, piano() ? 640 : 250, lisciaTutto, disegno.lisciata >= 0);
      if (conCancella()) b("x", performance.now() < sicuro ? "Sicuro?" : "Cancella tutto", 30, 662, 380, () => { if (performance.now() < sicuro) { sicuro = 0; tasti.cancella(); cancellaTutto(); } else { sicuro = performance.now() + 2500; tasti.sicuro(); } }, performance.now() < sicuro);
      b("m", "Mano", conCancella() ? 420 : 30, 662, conCancella() ? 250 : 640, () => { destra = destra === "right" ? "left" : "right"; salva("mancino", destra === "left"); tasti.mano(); });
    });
  }
  const ultimoTurno = () => S.turno + 1 >= S.O.turni * S.O.n, fattoPronto = () => calma >= 1 && performance.now() - cambioFase > 1000; // appena finito il turno le dita sono ancora in movimento: il pulsante si accende un secondo dopo aver abbassato i pollici
  // Dopo i pollici in su o in giù la mano si riapre e il pollice sfiora l'indice: sembra un pizzico. Si conta da quanto il gesto è finito
  let calma = 0; const presa = { i: -1, t: 0, valida: false, persa: 0, m: null }, RIEMPI = 0.8, daTenere = () => !!S?.O.tieniParola, paroleAccese = () => daTenere() ? calma > 0 : calma >= 1;
  function contaCalma(m, dt) {
    const mano = !!m?.input.hand; if (!offerta && S?.fase !== "esito") { calma = 0; return; } if (!m || (mano && !m.viste)) return;
    calma = mano && ((pollice(m) && m.stretta > 0.03) || ((!daTenere() || !offerta) && pugno(m) && dritto(m, "index") < 0.55)) ? 0 : calma + dt;
  }
  // la parola si riempie tenendo il pizzico: se la mano esce cala piano, se il visore la perde un attimo aspetta
  function tieniParola(m, era, id, dt) {
    if (!offerta || !daTenere() || S.pausa || S.punti != null) { presa.i = -1; presa.t = presa.persa = 0; presa.valida = false; presa.m = null; return; }
    presa.m ??= m; const via = !m || (m.input.hand && !m.viste) || m !== presa.m; if (via && (presa.persa += dt) < 0.6) return; // mano persa (o al suo posto si vede solo l'altra): si aspetta un attimo
    const torna = !via && presa.persa > 0; if (via) { presa.valida = false; if (m && m !== presa.m) { presa.m = m; presa.persa = 0; } } else presa.persa = 0;
    if (!m?.premuto || !calma) presa.valida = false; else if (!era || torna) presa.valida = true; // vale solo un pizzico cominciato dopo aver abbassato i pollici
    const i = presa.valida && !presa.persa && /^w\d$/.test(id || "") ? +id[1] : -1;
    if (i >= 0 && (presa.i === i || !presa.t)) { if (presa.i !== i) tasti.clic(true); presa.i = i; presa.t += dt / RIEMPI; if (presa.t >= 1) { vibra(m, 0.6, 35); presa.t = 0; presa.i = -1; presa.valida = false; scegli(i); } }
    else if (presa.t) { presa.t = Math.max(0, presa.t - dt * (i >= 0 ? 4 : 0.7)); if (!presa.t) presa.i = -1; } // su un'altra parola cala in fretta e poi si riempie quella
  }
  function disegnaGrande() {
    const p = grande, a = S ? S.turno % S.O.n : 0, nome = S?.squadre[a].nome, k = COLORI[a];
    const base = (t, s) => { p.riquadro(0, 0, 1200, 680, 60, S && S.fase !== "attesa" && S.fase !== "finale" ? k : "#54447f"); p.riquadro(12, 12, 1176, 656, 50, "#3a2d5c"); p.scritta(t, 600, 120, 84, "#fff1dc", 600, 1100); if (s) p.scritta(s, 600, 215, 46, "#cfc3ea", 500, 1100); };
    let modo = rete !== "collegato" ? "rete" : !S || S.fase === "attesa" ? "attesa" : S.fase === "gioco" ? (offerta ? "scelta" : "") : S.fase; if (S?.pausa && ["scelta", "pronto", "esito"].includes(modo)) modo = "pausa";
    grande.mesh.visible = !!modo && !(modo === "rete" && parola); if (!grande.mesh.visible) return;
    p.disegna([modo, nome, S?.squadre[a].plurale, offerta, S?.iniziato && tempo(), aMani(), S?.parole.length, modo === "esito" && fattoPronto(), modo === "scelta" && [paroleAccese(), daTenere(), presa.i, Math.round(presa.t * 40)]].join(), () => {
      if (modo === "rete") base("Mi ricollego alla TV…", "Resta con il visore acceso, ci penso io.");
      if (modo === "pausa") base("In pausa", "Si riprende dalla TV o dal telefono dell'organizzatore.");
      if (modo === "attesa") base("Tutto pronto", "Organizzatore, dai il via!");
      if (modo === "esito") base(S.O.parole > 1 ? "Turno finito!" : { ok: "Indovinata!", passa: "Turno finito" }[S.motivo] || "Tempo scaduto!", ultimoTurno() ? "Era l'ultimo turno: togli il visore, il risultato arriva in TV." : "Premi FATTO e passa il visore all'altra squadra.");
      if (modo === "esito" && !ultimoTurno()) {
        const ok = fattoPronto(), su = ok && p.tasto("fatto", 330, 330, 540, 190, () => { fatto = performance.now(); tasti.pronto(); filo.invia({ t: "fatto", turno: S.turno }); }); p.x.globalAlpha = ok ? 1 : 0.3; p.riquadro(330, 330, 540, 190, 60, su ? "#fff1dc" : k); p.scritta("FATTO", 600, 428, 84, "#1f1733"); p.x.globalAlpha = 1;
      }
      if (modo === "finale") base("Partita finita", "Il risultato è sulla TV.");
      if (modo === "pronto") {
        base(`Tocca ${conA(S.squadre[a])}`, aMani() ? "Punta il pulsante con la mano e unisci pollice e indice." : "Le parole le vedi solo tu. Punta il pulsante e premi il grilletto.");
const via = (piatto) => () => { if (performance.now() - fatto < 1500) return; tasti.pronto(); filo.invia({ t: "pronto", foglio: piatto }); };
        if (S.O.foglio === 2) [["Nell'aria", "in 3D", false], ["Su un foglio", "in 2D, più facile", true]].forEach(([t, d, piatto], i) => { const x = 70 + i * 545, su = p.tasto("pronto" + i, x, 330, 515, 230, via(piatto)); p.riquadro(x, 330, 515, 230, 60, su ? "#fff1dc" : k); p.scritta(t, x + 257, 420, 74, "#1f1733"); p.scritta(d, x + 257, 498, 42, "#1f1733", 500); });
        else { const su = p.tasto("pronto", 330, 330, 540, 190, via(false)); p.riquadro(330, 330, 540, 190, 60, su ? "#fff1dc" : k); p.scritta("Sono pronto", 600, 428, 74, "#1f1733"); }
      }
      if (modo === "scelta") {
        base(S.O.parole > 1 ? `Parola ${S.parole.length + 1} di ${S.O.parole}` : "Scegli cosa disegnare", daTenere() ? (aMani() ? "Tieni uniti pollice e indice sulla parola" : "Tieni premuto il grilletto sulla parola") + (S.iniziato ? `  ·  ${tempo()}` : "") : S.iniziato ? `Il tempo corre: ${tempo()}` : "Il tempo parte quando scegli.");
        offerta.forEach((w, i) => {
          const x = 50 + i * 375, su = paroleAccese() && p.tasto("w" + i, x, 280, 350, 340, () => { if (!daTenere()) scegli(i); }), pieno = presa.i === i ? Math.min(1, presa.t) : 0; p.x.globalAlpha = paroleAccese() ? 1 : 0.35;
          if (daTenere() && (su || pieno)) p.riquadro(x - 9, 271, 368, 358, 58, k); // il bordo dice dove si punta: il pieno è solo della parola che si sta scegliendo
          p.riquadro(x, 280, 350, 340, 50, su && !daTenere() ? k : "#fff1dc");
          if (pieno) { p.x.save(); p.x.beginPath(); p.x.roundRect(x, 280, 350, 340, 50); p.x.clip(); p.x.fillStyle = k; p.x.fillRect(x, 280, 350 * pieno, 340); p.x.restore(); }
          const righe = w.length > 11 && w.includes(" ") ? spezza(w) : [w];
          righe.forEach((r, j) => p.scritta(r, x + 175, 410 + (j - (righe.length - 1) / 2) * 62, 62, "#1f1733", 600, 310));
          p.scritta(`${S.O["p" + i]} ${S.O["p" + i] === 1 ? "punto" : "punti"}`, x + 175, 560, 42, pieno > 0.4 ? "#1f1733" : "#5b4a86", 600); p.x.globalAlpha = 1;
        });
      }
    });
  }
  const spezza = (w) => { const p = w.split(" "); let m = 1, best = 99; for (let i = 1; i < p.length; i++) { const d = Math.abs(p.slice(0, i).join(" ").length - p.slice(i).join(" ").length); if (d < best) { best = d; m = i; } } return [p.slice(0, m).join(" "), p.slice(m).join(" ")]; };

  // --- ciclo ---
  const ray = new THREE.Raycaster(), P = new THREE.Vector3(), PL = new THREE.Vector3(), centroD = new THREE.Vector3(), VA = new THREE.Vector3(), scatola = new THREE.Box3(), O = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(-0.55, 0, 0), QT = new THREE.Quaternion().setFromEuler(E);
  // --- il foglio ---
  let fuoriF = 0; const CUR = { ok: false, x: 0, y: 0, w: new THREE.Vector3() }, FO = new THREE.Vector3(), FP = new THREE.Vector3(); // dove cade il segno: sulla linea che va dagli occhi alle dita, a qualunque distanza sia il foglio
  const giraFoglio = () => { const g = disegno.gruppo; disegno.poni(g.position.x, g.position.y, g.position.z, QM.setFromAxisAngle(SALE, Math.atan2(testa.x - g.position.x, testa.z - g.position.z))); mosso = true; }; // sta dritto e guarda chi disegna
  function punta2D() {
    CUR.ok = false; if (!disegno.foglio.visibile) return; const g = disegno.gruppo; g.worldToLocal(FO.copy(testa)); g.worldToLocal(FP.copy(P)); const giu = FO.z - FP.z; if (giu < 0.03 || FO.z < 0.03) return;
    const k = FO.z / giu; CUR.x = FO.x + (FP.x - FO.x) * k; CUR.y = FO.y + (FP.y - FO.y) * k; CUR.ok = disegno.foglio.dentro(CUR.x, CUR.y); g.localToWorld(CUR.w.set(CUR.x, CUR.y, 0)); PL.set(CUR.x, CUR.y, 0);
  }
  // rotazione libera: di lato gira, in su e in giù inclina, girando il polso ruota sul piano di chi guarda
  const QM = new THREE.Quaternion(), QF = new THREE.Quaternion(), M1 = new THREE.Vector3(), M2 = new THREE.Vector3(), SALE = new THREE.Vector3(0, 1, 0), liscio = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function prendi(p, sguardo) { const a = new THREE.Vector3(0, 0, -1).applyQuaternion(sguardo).setY(0).normalize(); manico = { da: p.clone(), p: p.clone(), q: null, avanti: a, destra: new THREE.Vector3(-a.z, 0, a.x), modo: null, polso: 0, mL: 0, mS: 0, c: disegno.gruppo.localToWorld(disegno.scatola(new THREE.Box3()).getCenter(new THREE.Vector3())) }; }
  function portaColPalmo(t, ora, dt) {
    disegno.gruppo.localToWorld(disegno.scatola(scatola).getCenter(centroD)); V2.copy(t.C).addScaledVector(t.F, -0.03).sub(testa); const r = V2.length(); if (r < 0.05) return; V2.divideScalar(r);
    const cade = (t.C.y - (giro.quota ?? t.C.y)) / Math.max(dt, 0.001); giro.quota = t.C.y; giro.cala = (giro.cala || 0) + (cade - (giro.cala || 0)) * (1 - Math.exp(-dt * 25)); // velocità verso l'alto o il basso
    if (giro.cala < -0.6) { const s = giro.ancora?.storia; if (s) { molla(); s.length = 0; s.push({ t: ora, p: disegno.gruppo.position.clone() }); giro.ancora.ferma = true; } return; } // la mano si sta abbassando: il gesto è finito, il disegno non la segue
    if (giro.ancora?.ferma) return;
    const a = giro.ancora ??= { r, v: V2.clone(), dist: centroD.distanceTo(testa), scarto: centroD.clone().sub(testa).addScaledVector(V2, -centroD.distanceTo(testa)), storia: [] };
    a.v.lerp(V2, 1 - Math.exp(-dt * 12)).normalize(); const prima = a.r; a.r += (r - a.r) * (1 - Math.exp(-dt * 18)); const d = a.r - prima, svelto = Math.min(1, Math.abs(d) / Math.max(dt, 0.001) / 0.5), passo = d * (2.5 + 3 * svelto); // più la mano è veloce, più rende
    const svelta = Math.abs(passo) + 2.5 * dt, arrivo = Math.min(piano() ? 2.6 : 5, Math.max(0.45, a.dist + passo)); a.dist += Math.min(svelta, Math.max(-svelta, arrivo - a.dist));
    a.scarto.multiplyScalar(Math.exp(-dt / 0.3)); // all'inizio scivola dolcemente fino al centro del palmo
    V1.copy(testa).addScaledVector(a.v, a.dist).add(a.scarto); V1.y = Math.min(testa.y + 1.3, Math.max(0.3, V1.y));
    a.storia.push({ t: ora, p: disegno.gruppo.position.clone() }); while (a.storia.length > 1 && ora - a.storia[0].t > 400) a.storia.shift(); disegno.sposta(V1.sub(centroD)); mosso = true; if (piano()) giraFoglio();
  }
  // quando si abbassa la mano gli ultimi istanti non contano, altrimenti il disegno la seguirebbe verso il basso
  function molla() { const s = giro?.ancora?.storia; if (!s?.length || fuga) return; const fine = s.at(-1).t; let x = s[0]; for (const y of s) if (y.t <= fine - 130) x = y; disegno.poni(x.p.x, x.p.y, x.p.z); mosso = true; if (piano()) giraFoglio(); }
  function giraConLaMano(p, q, dt) {
    const m = manico, k = 1 - Math.exp(-dt * 18); m.q ??= q.clone(); M1.copy(m.p); m.p.lerp(p, k); M1.subVectors(m.p, M1); QF.copy(m.q).invert(); m.q.slerp(q, k); QF.premultiply(m.q); if (QF.w < 0) QF.set(-QF.x, -QF.y, -QF.z, -QF.w);
    const torce = 2 * Math.atan2(M2.set(QF.x, QF.y, QF.z).dot(m.avanti), QF.w); if (M1.length() > 0.2 || Math.abs(torce) > 0.6) return; m.polso += torce;
    // all'inizio della presa si capisce se si sta spostando la mano o girando il polso; l'altro movimento non conta finché non si lascia
    if (!m.modo) { if (m.da.distanceTo(m.p) > 0.015) m.modo = "muovi"; else if (Math.abs(m.polso) > 0.2) m.modo = "polso"; else return; }
    if (m.modo === "polso") QM.setFromAxisAngle(m.avanti, torce * 1.4);
    else { // le piccole sbavature nell'altra direzione vengono ignorate
      const x = M1.dot(m.destra), y = M1.y, cala = Math.exp(-dt * 6); m.mL = m.mL * cala + Math.abs(x); m.mS = m.mS * cala + Math.abs(y);
      QM.setFromAxisAngle(SALE, x * 14 * liscio((m.mL / (m.mS + 1e-6) - 0.2) / 0.35)).multiply(QF.setFromAxisAngle(m.destra, -y * 14 * liscio((m.mS / (m.mL + 1e-6) - 0.2) / 0.35)));
    }
    disegno.ruota(m.c, QM); mosso = true;
  }

  let prima = 0, inviato = 0, attesaGiro = 0, toccato = false, ultimoPan = null, fuori = 0, intinto = false, onda = 0, schizzo = 0, versoSe = false, vietata = false, nato = 0, atteso = false, verdetto = { v: 0, t: 0, fatto: false }, ticTinta = 0, passate = new Map();
  render.setAnimationLoop((ora, quadro) => {
    if (!render.xr.isPresenting) return;
    const dt = Math.min(0.1, (ora - prima) / 1000); prima = ora;
    // il centro della testa: la telecamera di three.js, a questo punto, è ancora quella dell'occhio sinistro
    const capo = quadro?.getViewerPose(render.xr.getReferenceSpace())?.transform; if (capo) { testa.copy(capo.position); testaQ.copy(capo.orientation); }
    // se la finestra resta fuori dalla vista (visore tolto e rimesso), torna davanti da sola
    if (grande.mesh.visible) {
      D.set(0, 0, -1).applyQuaternion(testaQ).setY(0).normalize(); V1.copy(grande.mesh.position).sub(testa).setY(0); const lontana = V1.length();
      fuori = D.dot(V1.normalize()) < 0.55 || lontana > 2.3 || lontana < 0.5 || Math.abs(grande.mesh.position.y - testa.y) > 0.7 ? fuori + dt : 0; if (fuori > 1.5) { posa = true; fuori = 0; }
    }
    if (posa && testa.lengthSq() > 0.01) { // il pannello grande compare davanti agli occhi
      posa = false; D.set(0, 0, -1).applyQuaternion(testaQ).setY(0); if (D.lengthSq() < 0.01) D.set(0, 0, -1); D.normalize();
      grande.mesh.position.copy(testa).addScaledVector(D, 1.25); grande.mesh.position.y = Math.max(0.8, testa.y - 0.08); grande.mesh.lookAt(testa.x, grande.mesh.position.y, testa.z);
    }
    // il foglio: compare con la parola, davanti agli occhi; se resta a lungo fuori dalla vista torna davanti da solo
    disegno.foglio.mostra(piano() && !!parola);
    if (disegno.foglio.visibile && testa.lengthSq() > 0.01) {
      D.set(0, 0, -1).applyQuaternion(testaQ).setY(0); if (D.lengthSq() < 0.01) D.set(0, 0, -1); D.normalize(); V1.copy(disegno.gruppo.position).sub(testa).setY(0); fuoriF = !fuga && !attivo && D.dot(V1.normalize()) < 0.35 ? fuoriF + dt : 0; if (fuoriF > 2.5) posaF = true;
      if (posaF && !fuga) { posaF = false; fuoriF = 0; fineTratto(); disegno.poni(testa.x + D.x * 0.62, Math.max(0.6, testa.y - 0.17), testa.z + D.z * 0.62); giraFoglio(); }
    }
    const penna = mani.find((m) => m.input && m.lato === destra) || mani.find((m) => m.input), altra = mani.find((m) => m.input && m !== penna);
    const disegna = puoDisegnare() && !fuga; if (penna?.input.hand) leggiDita(penna);
    if (altra?.input.hand) { altra.libera = !!(penna?.input.hand && pollice(penna)); tieniForma(altra, penna?.input.hand ? penna : null, dt); leggiDita(altra); controllaPresa(altra, dt); }
    regge = !altra?.input.hand || !!altra.regge;
    const dopo = fulmine ? performance.now() - fulmine : -1; // il fulmine: due secondi di sfarfallio, poi la tavolozza sparisce
    tavolozza.mesh.visible = !!altra && !!parola && (dopo < 0 || (dopo < 2000 && Math.sin(dopo / 37) + Math.sin(dopo / 91) > dopo / 1300 - 0.9));
    mini.mesh.visible = !!altra && !parola && grande.mesh.visible;
    const pan = mini.mesh.visible ? mini : tavolozza, cambiato = pan !== ultimoPan; ultimoPan = pan;
    orologio.visible = fascio.visible = tanica.visible = false;
    const tiene = !!altra && (pan.mesh.visible || !!parola); if (tiene) impugna(altra, pan, testa, dt, cambiato || !altra.impugnata); if (altra) altra.impugnata = tiene;
    viviDispetti(dt, ora, penna, altra, disegna, dopo);
    coloreVisto += (colore - coloreVisto) * (1 - Math.exp(-dt * 9)); if (Math.abs(colore - coloreVisto) < 0.004) coloreVisto = colore; tanica.livello(coloreVisto); liquido.color.set(TINTE[tinta]); liquido.emissive.copy(liquido.color).multiplyScalar(0.35);
    onda = Math.max(0, onda - dt * 2.5); tanica.scale.setScalar(1 + onda * 0.12 + (!colore ? 0.05 + 0.05 * Math.sin(ora / 110) : 0)); if (tanica.visible) tanica.updateMatrixWorld();
    if (altra && !altra.input.hand) { altra.raggio.getWorldPosition(P); altra.raggio.getWorldQuaternion(Q); pan.mesh.position.set(0, pan === mini ? 0.06 : 0.1, -0.12).applyQuaternion(Q).add(P); pan.mesh.quaternion.copy(Q).multiply(QT); pan.mesh.updateMatrixWorld(); }
    for (const m of mani) { m.penna.visible = m === penna; m.asta.visible = !m.input?.hand; m.linea.visible = false; }
    contaCalma(penna, dt); disegnaGrande(); if (tavolozza.mesh.visible) disegnaTavolozza(); if (mini.mesh.visible) disegnaMini();
    if (penna) {
      penna.raggio.updateWorldMatrix(true, true); penna.raggio.getWorldPosition(O); penna.raggio.getWorldQuaternion(Q); D.set(0, 0, -1).applyQuaternion(Q); ray.set(O, D);
      const r = ruota ? 0.01 : gomma ? GOMMA : Math.max(0.006, SPESSORI[spessore]); penna.punta.scale.setScalar(r); penna.punta.material.color.set(gomma || ruota ? "#fff1dc" : TINTE[tinta]);
      const mano = !!penna.input.hand; let tasto = null, pann = null, vicino = false;
      if (!mano) penna.punta.position.set(0, 0, -0.07);
      else if (penna.viste) { penna.punta.position.copy(penna.raggio.worldToLocal(P.copy(penna.presa))); penna.punta.updateWorldMatrix(false, false); }
      // intingere: la punta dell'indice (o della penna) scende nella bocca della tanica
      let inTanica = false, dTanica = 9, dBocc = 9;
      if (tanica.visible && (!mano || penna.viste)) {
        const q = tanica.worldToLocal(V1.copy(mano ? penna.indice : penna.punta.getWorldPosition(V2))), lato = Math.hypot(q.x, q.z); dTanica = Math.hypot(lato, q.y - 0.075); dBocc = Math.hypot(Math.max(0, lato - 0.04), q.y - Math.min(0.1, Math.max(-0.06, q.y))); inTanica = lato < 0.055 && q.y > -0.05 && q.y < 0.15;
        if (!intinto && !attivo && lato < 0.038 && q.y < BORDO - (S?.O.fondo || 7) / 100 && q.y > -0.045) { intinto = true; if (bucato) { bucato = false; finitoDispetto("buco"); annuncia("Buco tappato!", 1800); } if (colore < 1) { colore = Math.min(1, colore + 1 / (S?.O.immersioni || 4)); onda = 1; intingi(audio, audio?.destination, () => suono(260 + colore * 260, 620 + colore * 500, 0.14)); vibra(penna, 0.6, 50); } }
        else if (intinto && (lato > 0.052 || q.y > 0.094)) intinto = false;
      } else intinto = false;
      const LX = pan === mini ? 0.13 : LT, LY = pan.alto;
      // con le dita la tavolozza si tocca con la punta dell'indice
      if (mano && penna.viste && !attivo && !gesto && !inTanica && pan.mesh.visible) {
        const q = pan.mesh.worldToLocal(V1.copy(penna.indice)), dentro = Math.abs(q.x) < LX / 2 + 0.015 && Math.abs(q.y) < LY / 2 + 0.015 && Math.abs(q.z) < 0.07;
        if (dentro) { vicino = true; pann = pan; tasto = pan.trova({ x: q.x / LX + 0.5, y: q.y / LY + 0.5 });
          if (q.z < 0.008 && !toccato) { toccato = true; if (tasto) pan.premi(tasto.id); tasto?.azione(); } }
        if (!dentro || q.z > 0.02) toccato = false;
      }
      if (!attivo && !gesto) for (const p of [tavolozza, mini, grande]) {
        if (!p.mesh.visible || pann || (mano && p !== grande)) continue; ray.far = p === grande ? 6 : 0.45; const h = ray.intersectObject(p.mesh, false)[0];
        if (h) { pann = p; tasto = p.trova(h.uv); penna.linea.visible = true; penna.linea.scale.z = h.distance; }
      }
      for (const p of [tavolozza, mini, grande]) { const id = p === pann ? tasto?.id ?? null : null; if (id !== p.sopra) { p.sopra = id; if (id) vibra(penna, 0.15, 12); } }
      const chiusa = mano && penna.viste && pugno(penna) && dritto(penna, "index") < 0.55; if (chiusa && attivo && ora - nato < 350) { const t = attivo; fineTratto(); togli(t); }
      // il tasto Ruota tenuto premuto si riempie: quando è pieno raddrizza, se si lascia prima vale come tocco
      if (tieni) {
        const resta = pann === tavolozza && tasto?.id === "r" && (vicino ? toccato : penna.premuto);
        if (!resta) { if (!tieni.fatto) cambiaRuota(); tieni = null; } else if (!tieni.fatto && (tieni.t += dt) >= PIENO) { tieni.fatto = true; raddrizza(); vibra(penna, 0.7, 60); }
      }
      const tocco = ruota || (pann && !attivo && !gesto) ? 0.016 : (S?.O.pizzico || 8) / 1000;
      const b = mano ? [] : penna.input.gamepad?.buttons || [], g = !mano ? b[0]?.value || 0 : pinza(penna, tocco, manico ? 0.005 : 0, dt), era = penna.premuto; penna.premuto = era ? g > 0.25 : g > 0.45;
      tieniParola(penna, era, pann === grande ? tasto?.id : null, dt);
      penna.punta.getWorldPosition(P); PL.copy(P); disegno.gruppo.worldToLocal(PL); punta2D();
      // con il palmo o le dita rivolti verso di sé non si disegna: è la posizione del menu del visore
      if (mano) { const t = telaio(penna); versoSe = t.ok && (t.occhi > (versoSe ? 0.75 : 0.85) || t.ditaOcchi > (versoSe ? 0.6 : 0.7)); if (occasione?.su > 0) versoSe = true; } // conta solo per far partire un tratto: quelli già iniziati non si interrompono else versoSe = false;
      // zona vietata: vicino al viso, al busto e alla tavolozza un tratto non parte. Quelli già iniziati continuano; uscendo a dita chiuse non parte niente
      { const m = vietata ? 0.02 : 0, zc = (S?.O.zonaCorpo ?? 25) / 100, zt = (S?.O.zonaTav ?? 7) / 100; vietata = false;
        if (zc) { V1.set(0, -0.1, 0.1).applyQuaternion(testaQ).add(testa); vietata = P.distanceTo(testa) < zc + m || (P.y < testa.y && Math.hypot(P.x - V1.x, P.z - V1.z) < zc + 0.05 + m); } // V1 è il collo: il busto sta lì sotto, anche se si guarda in basso
        if (zt && !vietata) { vietata = dBocc < zt + m; if (tavolozza.mesh.visible) { const q = tavolozza.mesh.worldToLocal(V1.copy(P)); vietata ||= Math.hypot(Math.max(0, Math.abs(q.x) - LT / 2), Math.max(0, Math.abs(q.y) - tavolozza.alto / 2), q.z) < zt + m; } }
        const spenta = vietata && !attivo && !gomma && !ruota, mat = penna.punta.material; mat.transparent = true; mat.opacity = spenta ? 0.35 : 1; if (spenta) mat.color.set("#9a93ad"); }
      // gesti: palmo aperto in avanti = allontana e avvicina; barattolo pompato tre volte = acqua
      const vicinoTav = (pan.mesh.visible && P.distanceTo(pan.mesh.position) < 0.22) || dTanica < 0.15, roba = disegno.tratti.size > 0 || disegno.foglio.visibile, puo = disegna && !attivo && !gesto && !manico && roba && !(piano() && bersaglio());
      let vuole = !puo || verdetto.v ? null : mano ? (penna.viste && penna.telaio.ok ? gestoMano(penna, giro?.tipo) : null) : (penna.input.gamepad?.buttons[1]?.value || 0) > 0.5 && !piano() ? "gira" : null;
      if (vuole === "pompa" && !disegno.tratti.size && !disegno.foglio.buchi.length) vuole = null;
      if (vicinoTav && !giro && vuole !== "pompa") vuole = null;
      // il barattolo compare solo se la mano resta un attimo nello stesso punto (il tremolio non conta)
      const quiC = mano && penna.telaio?.ok ? penna.telaio.C : null; let ferma = true; if (quiC && ultimaC.distanceTo(quiC) > 0.035) { ultimaC.copy(quiC); ferma = false; }
      if (mano && giro && vuole !== giro.tipo && penna.premuto) { molla(); giro = null; } // un pizzico vuol dire disegnare o ruotare: chiude subito gli altri gesti
      attesaGiro = vuole === (giro?.tipo ?? null) ? 0 : attesaGiro + dt;
      if (vuole === "pompa" && !giro && !ferma) attesaGiro = 0;
      if (attesaGiro > (!mano ? 0 : giro ? (giro.tipo === "pompa" ? 0.5 : 0.3) : vuole === "pompa" ? (ruota && !fuochi ? 0.6 : 0.3) : 0.2)) {
        attesaGiro = 0; if (giro) mosso = true; molla(); giro = null;
        if (vuole) { D.set(0, 0, -1).applyQuaternion(testaQ).setY(0).normalize(); giro = { tipo: vuole, avanti: D.clone(), colpi: 0, verso: 0, estremo: null, quando: ora, mano: new THREE.Vector3().copy(mano ? punto(penna, "index-finger-phalanx-proximal", V1) || P : O) }; vibra(penna); }
      }
      if (giro && (!disegna || !roba)) giro = null;
      const assi = !mano && puo ? penna.input.gamepad?.axes || [] : [], sx = Math.abs(assi[2] || 0) > 0.25 ? assi[2] : 0, sy = Math.abs(assi[3] || 0) > 0.25 ? assi[3] : 0;
      secchio.visible = giro?.tipo === "pompa" && penna.telaio.ok;
      if (secchio.visible) { // conta le pompate: avvicina e allontana, tre volte
        const t = penna.telaio, l = 1 - Math.exp(-dt * 22); secchio.position.copy(t.C); secchio.quaternion.slerp(QS.setFromRotationMatrix(K.makeBasis(t.W, t.A, Z.crossVectors(t.W, t.A))), giro.estremo === null ? 1 : l);
        const s = V2.copy(t.C).sub(testa).dot(giro.avanti); giro.estremo ??= s; schizzo = Math.max(0, schizzo - dt * 4); secchio.scale.setScalar(1 + schizzo * 0.14 + giro.colpi * 0.03);
        const passo = s - giro.estremo; if (giro.verso >= 0 ? passo > 0 : passo < 0) giro.estremo = s; // si continua nello stesso verso
        if (giro.verso >= 0 ? passo < -0.04 : passo > 0.04) { giro.verso = passo < 0 ? -1 : 1; giro.estremo = s; giro.quando = ora; schizzo = 1; if (giro.verso > 0) giro.colpi++; if (giro.colpi < 3) fruscio(0.16, 0.12); }
        if (ora - giro.quando > 2000) { giro.colpi = 0; giro.verso = 0; giro.estremo = s; giro.quando = ora; }
        if (fuochi && S.O.mira_incendio) {
          if (miraA.pausa) { // dopo un lancio il braccio rimbalza: finché la mano non si è fermata un attimo (al massimo 1,5 s) non si mira e non si lancia, altrimenti si spegnerebbe da solo anche il fuoco vicino
            if (Math.abs(s - miraA.s) > 0.025) { miraA.s = s; miraA.fermo = ora; } giro.colpi = giro.verso = 0; giro.estremo = s; effetti.mira(null); effetti.mirino.visible = false;
            if ((ora - miraA.pausa > 700 && ora - miraA.fermo > 250) || ora - miraA.pausa > 1500) { miraA.pausa = 0; miraA.i = -1; }
          } else { miraAcqua(penna.lato); if (giro.colpi) { giro.colpi = 0; const finiti = gettaMirando(); effetti.mira(null); effetti.mirino.visible = false; if (finiti) { giro = null; secchio.visible = false; } else { miraA.pausa = miraA.fermo = ora; miraA.s = s; } } }
        }
        else if (giro.colpi >= 3) { getta(secchio.localToWorld(V2.set(0, 0.08, 0))); giro = null; secchio.visible = false; }
      } else if (giro?.tipo === "spingi") { if (vuole === "spingi") portaColPalmo(penna.telaio, ora, dt); }
      else if (giro || sx || sy) {
        disegno.gruppo.localToWorld(disegno.scatola(scatola).getCenter(centroD));
        // "avanti" e "destra" (D) dipendono dallo sguardo all'inizio del gesto, non da dove è finito il disegno
        if (giro) giro.avanti.lerp(V1.set(0, 0, -1).applyQuaternion(testaQ).setY(0).normalize(), 1 - Math.exp(-dt * 3)).normalize(); // se ci si gira durante il gesto, la direzione segue
        const avanti = giro ? VA.copy(giro.avanti) : VA.set(0, 0, -1).applyQuaternion(testaQ).setY(0).normalize(); D.set(-avanti.z, 0, avanti.x);
        let angolo = sx * 2.4 * dt, passo = -sy * 1.4 * dt; const ora2 = giro && (mano ? punto(penna, "index-finger-phalanx-proximal", V1) : V1.copy(O));
        if (ora2) {
          V2.copy(giro.mano); giro.mano.lerp(ora2, 1 - Math.exp(-dt * 18)); const d = V2.subVectors(giro.mano, V2), svelto = Math.min(1, d.length() / Math.max(dt, 0.001) / 0.5); // più la mano è veloce, più rende: con calma si è precisi
          if (giro.tipo === "gira") { if (d.length() < 0.2) angolo += d.dot(D) * (15 + 6 * svelto); }
        }
        if (angolo && !piano()) disegno.gira(centroD, angolo);
        if (passo) { // il disegno si allontana lungo la linea che lo unisce agli occhi, così nella vista non si sposta di lato
          V2.copy(centroD).sub(testa).setY(0); const lontano = V2.length(), arrivo = Math.min(piano() ? 2.6 : 5, Math.max(0.45, lontano + passo)), svelta = Math.abs(passo) + 2.5 * dt, nuovo = lontano + Math.min(svelta, Math.max(-svelta, arrivo - lontano));
          let lato = lontano > 0.2 ? Math.atan2(V2.dot(D), V2.dot(avanti)) : 0; // di quanto è fuori dal centro dello sguardo
          if (giro && Math.abs(lato) > 0.35) giro.centra = true; if (giro?.centra) lato *= Math.exp(-Math.abs(passo) * 5); // solo se è molto di lato torna al centro
          V2.copy(testa).addScaledVector(avanti, Math.cos(lato) * nuovo).addScaledVector(D, Math.sin(lato) * nuovo).setY(centroD.y).sub(centroD); disegno.sposta(V2); centroD.add(V2); if (piano()) giraFoglio();
        }
        mosso = true;
      }
      if (ruota && !disegno.tratti.size) ruota = false;
      if (manico && (!penna.premuto || !ruota || !disegna || fuga || giro)) { manico = null; mosso = true; }
      if (manico) giraConLaMano(mano && punto(penna, "middle-finger-phalanx-proximal", V1) || V1.copy(O), mano ? QS.setFromRotationMatrix(K.makeBasis(penna.telaio.W, penna.telaio.A, Z.crossVectors(penna.telaio.W, penna.telaio.A))) : QS.copy(Q), dt);
      if (dritta) { // torna com'era quando è stato disegnato
        dritta.t = Math.min(1, dritta.t + dt / 0.35); const e = 1 - (1 - dritta.t) ** 3; QM.copy(dritta.da).slerp(QF.identity(), e).multiply(QF.copy(disegno.gruppo.quaternion).invert()); disegno.ruota(dritta.c, QM); mosso = true; if (dritta.t === 1 || !disegno.tratti.size) dritta = null;
      }
      cerchio.visible = !piano() && !!((giro && giro.tipo !== "pompa") || sx || sy || (ruota && disegna && !fuga));
      if (cerchio.visible) { disegno.ingombro(scatola); scatola.getSize(V2); const largo = Math.max(0.15, Math.hypot(V2.x, V2.z) / 2 + 0.05); scatola.getCenter(cerchio.position); cerchio.position.y = scatola.min.y - 0.03; cerchio.scale.set(largo, 1, largo); cerchio.material.opacity = manico || giro ? 0.55 : 0.28; }
      if (giro) { penna.linea.visible = false; penna.punta.visible = false; } else penna.punta.visible = !versoSe || penna.premuto;
      const sulF = CUR.ok; if (disegno.foglio.visibile) { penna.punta.visible = false; const si = sulF && disegna && !giro && !inTanica && !pann && !verdetto.v && !(bersaglio() && mano) && (!versoSe || penna.premuto); disegno.foglio.cursore(si ? CUR.x : null, CUR.y, gomma ? GOMMA : SPESSORI[spessore], gomma ? null : vietata && !attivo ? "#9a93ad" : TINTE[tinta]); }
      if (!penna.premuto) atteso = false; else if (!era && versoSe) atteso = true; // pizzico tenuto: il tratto parte appena la mano è girata bene
      if (giro || verdetto.v || (bersaglio() && mano && (piano() || pistola(penna).ok))) { /* mentre si fa un gesto non si disegna */ }
      else if (penna.premuto && (!era || (atteso && !versoSe)) && !chiusa && !(bersaglio() && !mano && (piano() ? lanciaFava(vicinoFava(), P) : spara(mirato(O, D))))) {
        if (pann) { if (tasto && !vicino && !era) { vibra(penna, 0.6, 35); pann.premi(tasto.id); tasto.azione(); } }
        else if (disegna && !inTanica && !versoSe && !((atteso = false))) ruota ? (!fuga && !dritta && prendi(mano && punto(penna, "middle-finger-phalanx-proximal", V1) || O, testaQ), vibra(penna, 0.4, 25)) : gomma ? (gesto = {}) : vietata ? tasti.sordo() : piano() && !sulF ? (atteso = true) : (nato = ora, iniziaTratto(PL));
      } else if (penna.premuto && disegna) { if (attivo && (!mano || penna.viste)) { if (piano() && !sulF) { fineTratto(); atteso = true; } else continua(PL, dt); } }
      if (gesto && penna.premuto) { if (cancellaVicino(PL, gesto)) vibra(penna, 0.5, 40); }
      if ((!penna.premuto || !disegna) && attivo) fineTratto();
      if (!penna.premuto && gesto) gesto = null;
      const giu = (i) => { const x = !!b[i]?.pressed, y = penna.su[i]; penna.su[i] = x; return x && !y; };
      if (giu(5) && disegna && !ruota) { gomma = !gomma; vibra(penna); }
    }
    else { cerchio.visible = secchio.visible = false; tieniParola(null, false, null, dt); }
    disegno.aggiorna(dt); effetti.aggiorna(dt); if (!S?.pausa) fave.aggiorna(dt); effetti.davanti(testa, testaQ, 2.1, 1.7);
    const cuore = S?.fase === "gioco" && S.iniziato && !S.pausa && rete === "collegato" ? batticuore(S.resta - Math.min(1000, performance.now() - ricevuto), S.O.allarme) : { forza: 0, battito: -1 }; effetti.cornice(cuore.forza, testa, testaQ);
    if (cuore.battito !== battito) { battito = cuore.battito; if (battito >= 0) { suono(70, 45, 0.18, 0.7, sfx); setTimeout(() => suono(58, 38, 0.2, 0.5, sfx), 200); mani.forEach((x) => vibra(x, 0.35, 50)); } }
    if (ora - inviato > 50) {
      inviato = ora; spedisci(); if (mosso) { mosso = false; inviaRotazione(); }
      if (penna && S?.fase === "gioco") filo.invia({ t: "h", p: testa.toArray().map(tre), q: testaQ.toArray().map(tre), m: (CUR.ok ? CUR.w : P).toArray().map(tre), r: Q.toArray().map(tre), c: TINTE[tinta], g: gomma && !ruota ? 1 : undefined, l: destra === "left" ? 1 : undefined });
    }
    if (!penna) { avviso.mesh.visible = false; }
    render.render(scena, cam);
  });
  const EF = new THREE.Euler(), DX = new THREE.Vector3(), DY = new THREE.Vector3(), DP = new THREE.Vector3(), IQ = new THREE.Quaternion();
  // il piccione più vicino alla linea di mira, con 8 gradi di tolleranza (13 se c'è il mirino)
  function mirato(da, dir) { let m = null, best = S?.O.mirino ? 0.972 : 0.9903; for (const p of vivi()) { if (p.fase === "attesa") continue; const k = DX.copy(p.p).sub(da).normalize().dot(dir); if (k > best) { best = k; m = p; } } return m; }
  function spara(preso) {
    filo.invia({ t: "pew", n: spari(audio, sfx, 0.9) }); if (!preso) return true;
    effetti.scoppia(preso.p); effetti.piccioni[preso.i].visible = false; filo.invia({ t: "pic", i: preso.i, p: preso.p.toArray().map(tre), y: 0, f: 3 }); stormo = stormo.filter((p) => p !== preso); suono(900, 1500, 0.15, 0.2, sfx);
    if (!stormo.length) { finitoDispetto("piccione"); occasioneDito("piccione", true); annuncia((S?.O.quanti || 3) === 1 ? "Preso!" : "Presi tutti!", 1800); } else annuncia(`Preso! Ne ${vivi().length === 1 ? "resta 1" : `restano ${vivi().length}`}`, 1500); return true;
  }
  // --- la fava: si prende pizzicando, si lancia spingendo la mano verso il foglio e aprendo le dita
  const presaF = { su: false, usata: false, storia: [], max: 0, chi: null, mira: 0 }, FD = new THREE.Vector3();
  function vicinoFava() { if (!disegno.foglio.visibile) return null; let m = null, best = 0.19; for (const p of vivi()) { if (p.fase === "attesa") continue; const d = Math.hypot(p.x - CUR.x, p.y - CUR.y); if (d < best) { best = d; m = p; } } return m; }
  function lanciaFava(chi, da) {
    const a = chi ? chi.p : CUR.w.clone(), dura = Math.min(0.45, Math.max(0.18, da.distanceTo(a) / 3)); soffio(audio, sfx, 0.16, 0.4, 700, 2600); vibra(mani.find((m) => m.input && m.lato === destra) || mani[0], 0.6, 35);
    filo.invia({ t: "fava", da: da.toArray().map(tre), a: a.toArray().map(tre), i: chi?.i, d: tre(dura) });
    fave.lancia(da, () => a, dura, () => { if (!chi || !vivi().includes(chi)) return annuncia("Mancato!", 900);
      const altro = vivi().filter((p) => p !== chi && p.fase !== "attesa").map((p) => [p, Math.hypot(p.x - chi.x, p.y - chi.y)]).sort((x, y) => x[1] - y[1])[0], presi = altro && altro[1] < 0.24 ? [chi, altro[0]] : [chi]; // due piccioni con una fava, se sono vicini
      for (const p of presi) { effetti.scoppia(p.p); effetti.piccioni[p.i].visible = false; disegno.foglio.ombra(p.i); filo.invia({ t: "pic", i: p.i, p: p.p.toArray().map(tre), y: 0, z: tre(p.a), f: 3 }); } stormo = stormo.filter((p) => !presi.includes(p)); suono(900, 1500, 0.15, 0.2, sfx);
      const n = vivi().length, due = presi.length === 2; if (!stormo.length) { finitoDispetto("piccione"); occasioneDito("piccione", true); } annuncia(due ? "2 piccioni con 1 fava!" : n ? `Preso! Ne ${n === 1 ? "resta 1" : `restano ${n}`}` : "Presi tutti!", due ? 2200 : 1500); }); return true;
  }
  function viviFava(penna, adesso) {
    const c = presaF, mano = penna?.input.hand, tiene = !!(mano && bersaglio() && parola && penna.premuto && penna.presa && !fuga); if (!mano || !bersaglio()) { fave.mano.visible = c.su = c.usata = false; effetti.mira(null); effetti.mirino.visible = false; return; }
    if (!penna.premuto) c.usata = false; let lancio = false;
    if (tiene && !c.usata) {
      if (!c.su) { c.su = true; c.storia = []; c.max = 0; c.chi = null; }
      if (penna.viste) { // velocità della mano verso il foglio, misurata su un decimo di secondo
        const q = FD.set(0, 0, -1).applyQuaternion(disegno.gruppo.quaternion).dot(V1.copy(penna.presa).sub(testa)), s = c.storia; s.push({ t: adesso, q }); while (s.length > 2 && adesso - s[1].t > 90) s.shift(); const v = s.length > 1 && adesso - s[0].t > 30 ? (q - s[0].q) / ((adesso - s[0].t) / 1000) : 0;
        if (v > c.max) { c.max = v; c.quando = adesso; } else if (adesso - (c.quando || 0) > 300) c.max = Math.max(0, v); if (c.max < 0.35) { const p = vicinoFava(); if (p) { c.chi = p; c.mira = adesso; } else if (adesso - c.mira > 250) c.chi = null; } // appena il lancio comincia il bersaglio resta quello
        if (c.max > 1 && v < c.max * 0.4) lancio = true; // colpo secco: parte anche se le dita restano chiuse
      }
    } else if (c.su && !penna.premuto) { lancio = c.max > 0.4 && adesso - c.quando < 400; if (!lancio) { c.su = false; if (c.max < 0.4) annuncia("Lanciala in avanti!", 1200, ""); } }
    if (c.chi && !vivi().includes(c.chi)) c.chi = null;
    if (lancio) { lanciaFava(c.chi, penna.presa || P); c.su = false; c.usata = penna.premuto; c.max = 0; }
    fave.mano.visible = c.su; effetti.mirino.visible = c.su && !!c.chi; if (!c.su) return effetti.mira(null);
    fave.mano.position.copy(penna.presa); fave.mano.quaternion.copy(disegno.gruppo.quaternion); effetti.arco(penna.presa, c.chi ? c.chi.p : CUR.w, !!c.chi); if (c.chi) { effetti.mirino.position.copy(c.chi.p); effetti.mirino.scale.setScalar(0.75); effetti.mirino.lookAt(testa); }
  }
  // i piccioni sul foglio: x, y e direzione "a" sono nelle coordinate della carta
  function viviVolo(dt) {
    zitti -= dt; const gira = (p, x, y, forza) => { let d = Math.atan2(-(x - p.x), y - p.y) - p.a; d = Math.atan2(Math.sin(d), Math.cos(d)); p.a += Math.max(-forza * dt, Math.min(forza * dt, d)); };
    for (const p of stormo) {
      if (p.via) continue; const g = effetti.piccioni[p.i]; if (p.fase === "attesa") { if ((p.tra -= dt) > 0) continue; p.fase = "arriva"; } p.t += dt; let f = 0, v = p.v; g.battito = 1;
      if (p.fase === "arriva") { if (Math.abs(p.x) > 0.4 || Math.abs(p.y) > 0.25) gira(p, 0, 0, 3.2); else p.a += Math.sin(p.t * 1.9 + p.o) * 1.5 * dt; if (p.t > p.vita) { p.fase = "sale"; p.t = 0; p.tx = (Math.random() - 0.5) * 0.5; p.ty = (Math.random() - 0.3) * 0.26; } }
      else if (p.fase === "sale") { v *= 1.3; gira(p, p.tx, p.ty, 9); if (Math.hypot(p.x - p.tx, p.y - p.ty) < 0.06 || p.t > 1.6) { p.fase = "posa"; p.t = 0; } }
      else if (p.fase === "posa") { f = 1; v = 0; if (p.t > 0.6) { for (const x of stormo) { if (x.fase === "attesa") x.via = true; x.fase = "parte"; x.t = 0; } cacca = { k: 0, t: 0, passate: 0, via: 0, inviato: 1, x: tre(Math.max(-0.28, Math.min(0.28, p.x))), y: tre(Math.max(-0.08, Math.min(0.14, p.y))) }; annuncia("Pulisci il foglio: tre passate con la mano!", 3000, ""); if (audio) cacca.suono = sporca(audio, sfx); } }
      else { f = 2; v = 0.9; p.z += dt * 0.15; if (Math.abs(p.x) < 0.5) gira(p, Math.sign(p.x || 1) * 2, 1, 4); if (p.t > 1.6) f = 4; }
      p.x -= Math.sin(p.a) * v * dt; p.y += Math.cos(p.a) * v * dt; disegno.gruppo.localToWorld(p.p.set(p.x, p.y, p.z + 0.015 * Math.sin(p.t * 5 + p.o))); g.position.copy(p.p); girato(g, disegno.gruppo, p.a); g.visible = f < 4; const ombra = f < 4 && Math.abs(p.x) < 0.42 && Math.abs(p.y) < 0.3; disegno.foglio.ombra(p.i, ombra ? p.x : null, p.y, p.a);
      let c, a; if (!f) { a = 0.32; if ((p.coo = (p.coo ?? 0) - dt) <= 0 && zitti <= 0) { c = tuba(audio, sfx, 0.7); p.coo = 2.5 + Math.random() * 3; zitti = 0.8; p.inviato = 1; } }
      if ((p.inviato += dt) > 0.05 || f === 4) { p.inviato = 0; if (a) frulla(audio, sfx, p.i, a); filo.invia({ t: "pic", i: p.i, p: p.p.toArray().map(tre), y: 0, z: tre(p.a), s: ombra ? [tre(p.x), tre(p.y)] : undefined, f, a, c }); } p.via = f === 4;
    }
    stormo = stormo.filter((p) => !p.via);
  }
  function viviDispetti(dt, ora, penna, altra, disegna, dopo) {
    const adesso = performance.now(), fermo = !!S?.pausa; corsa?.pausa(fermo);
    viviOccasione(dt);
    // colore impazzito
    if (S?.attivi?.colore > 0 && parola && !fermo) impazzisci(audio, sfx);
    if (S?.attivi?.colore > 0 && parola && !fermo && (ticTinta += dt) > 0.7) { ticTinta = 0; const l = TINTE.map((_, i) => i).filter((i) => i !== tinta && libero(i)); if (l.length) cambiaTinta(l[Math.floor(Math.random() * l.length)]); }
    // buco nel barattolo: un pieno se ne va nei secondi scelti nelle impostazioni
    if (bucato && disegna) { const c = colore; colore = Math.max(0, colore - dt / (S.O.dura_buco || 12)); if (c > 0 && !colore) { fineTratto(); finito(); } }
    perdite.forEach((g, i) => { g.visible = bucato && tanica.visible && colore > 0; if (g.visible) { const k = (ora / 550 + i / 3) % 1; g.position.copy(tanica.localToWorld(DX.set(0.014, -0.045, 0.012))); g.position.y -= k * k * 0.55; g.scale.setScalar(1 - k * 0.4); } });
    // incendio
    if (fuochi && !fermo) {
      fuochi.t += dt; effetti.forza = Math.min(1, fuochi.t / S.O.dura_incendio); if ((fuochi.inviato += dt) > 0.4) { fuochi.inviato = 0; filo.invia({ t: "forza", k: tre(effetti.forza) }); }
      if (fuochi.t >= S.O.dura_incendio) { annuncia("Bruciato!", 2000); brucia(); }
    }
    // piccioni: appena uno si posa e sgancia, gli altri se ne vanno
    if (stormo.length && !fermo && piano()) viviVolo(dt);
    else if (stormo.length && !fermo) {
      zitti -= dt;
      for (const pic of stormo) {
        if (pic.via) continue;
        if (pic.fase === "attesa") { // compare solo quando tocca a lui, davanti a dove si guarda in quel momento
          if ((pic.tra -= dt) > 0) continue; pic.fase = "arriva"; pic.d.set(0, 0, -1).applyQuaternion(testaQ).setY(0).normalize().applyAxisAngle(ALTO, pic.lato); pic.p.copy(testa).addScaledVector(pic.d, 5.8 + Math.random() * 2).y += 0.4 + Math.random() * 1.6;
        }
        pic.t += dt; const g = effetti.piccioni[pic.i]; DP.copy(pic.p); g.battito = 1; let f = 0;
        if (pic.fase === "arriva") { DX.copy(testa).addScaledVector(pic.d, 0.9).y += 0.4; const manca = DX.distanceTo(pic.p); pic.p.addScaledVector(DX.sub(pic.p).normalize(), Math.min(manca, dt * pic.v)); { // vola a zig zag, sempre meno man mano che arriva
            const z = Math.min(1, Math.max(0, (manca - 0.6) / 1.5)) * pic.v; pic.p.x -= pic.d.z * Math.cos(pic.t * 4.2 + pic.o) * z * 0.8 * dt; pic.p.z += pic.d.x * Math.cos(pic.t * 4.2 + pic.o) * z * 0.8 * dt; pic.p.y += Math.sin(pic.t * 5.3 + pic.o * 2) * z * 0.45 * dt; } if (manca < 0.08) { pic.fase = "sale"; pic.t = 0; } }
        else if (pic.fase === "sale") { DX.copy(testa).y += 0.24; pic.p.lerp(DX, 1 - Math.exp(-dt * 5)); if (pic.t > 1) { pic.fase = "posa"; pic.t = 0; } }
        else if (pic.fase === "posa") { f = 1; g.battito = 0; DX.copy(testa).y += 0.24; pic.p.lerp(DX, 1 - Math.exp(-dt * 16)); if (pic.t > 0.9) { for (const x of stormo) { if (x.fase === "attesa") x.via = true; x.fase = "parte"; x.t = 0; } cacca = { k: 0, t: 0, passate: 0, via: 0, inviato: 1 }; annuncia("Pulisciti: tre passate con la mano!", 3000, ""); if (audio) cacca.suono = sporca(audio, sfx); } }
        else { f = 2; pic.p.addScaledVector(pic.d, -dt * 1.8).y += dt * 1.1; if (pic.t > 2.5) f = 4; }
        DX.copy(pic.p).sub(DP); if (DX.x * DX.x + DX.z * DX.z > 1e-7 && pic.fase !== "posa") pic.y = Math.atan2(DX.x, DX.z); else if (pic.fase === "posa") pic.y = Math.atan2(pic.d.x, pic.d.z);
        g.position.copy(pic.p); girato(g, null, null, pic.y); g.visible = f < 4; let c, a; if (f === 0) { // in arrivo: le ali si sentono sempre di più, e ogni tanto tuba
          a = tre(0.75 / (1 + Math.max(0, pic.p.distanceTo(testa) - 0.4) * 0.7)); if ((pic.coo = (pic.coo ?? 0) - dt) <= 0 && zitti <= 0) { c = tuba(audio, sfx, 0.45 + a * 0.6); pic.coo = 2.5 + Math.random() * 3; zitti = 0.8; pic.inviato = 1; }
        }
        if ((pic.inviato += dt) > 0.06 || f === 4) { pic.inviato = 0; if (a) frulla(audio, sfx, pic.i, a); filo.invia({ t: "pic", i: pic.i, p: pic.p.toArray().map(tre), y: tre(pic.y), f, a, c }); } pic.via = f === 4;
      }
      stormo = stormo.filter((p) => !p.via);
    }
    if (piano()) { if (!fermo) viviFava(penna, adesso); }
    else { // mira: una fila di puntini parte dall'indice e diventa gialla sul bersaglio
      let preso = null, vista = false; const c = colpoPistola;
      if (bersaglio() && penna && !fermo) {
        if (penna.input.hand) {
          const s = penna.viste ? pistola(penna) : PG; if (!penna.viste) s.ok = false;
          if (s.ok) {
            vista = true; (c.dir ??= s.dir.clone()).lerp(s.dir, c.max ? 1 - Math.exp(-dt * 16) : 1).normalize(); DY.copy(c.dir); DP.copy(s.da); preso = mirato(s.da, c.dir); if (preso) { c.mira = adesso; c.chi = preso; }
            c.max = Math.max(c.max * Math.exp(-dt * 0.25), s.pollice); if (s.pollice > c.max * 0.92 && s.pollice > 0.055) c.pronto = true;
            if (c.pronto && s.pollice < c.max * 0.8) { c.pronto = false; spara(adesso - c.mira < 350 && vivi().includes(c.chi) ? c.chi : null); } // conta la mira di un attimo prima: abbassando il pollice la mano si muove
          } else { c.pronto = false; c.max = 0; }
        } else { vista = true; penna.raggio.getWorldPosition(DP); preso = mirato(DP, DY.set(0, 0, -1).applyQuaternion(penna.raggio.getWorldQuaternion(IQ))); }
      } else c.max = 0;
      if (preso && !vivi().includes(preso)) preso = null;
      vista &&= !!S?.O.mirino; effetti.mira(vista ? DP : null, DY, preso ? preso.p.distanceTo(DP) - 0.15 : 6, !!preso); effetti.mirino.visible = vista && !!preso; if (preso) { effetti.mirino.scale.setScalar(1); effetti.mirino.position.copy(preso.p); effetti.mirino.lookAt(testa); }
    }
    // la fuga
    if (fuga && !disegno.tratti.size) fineFuga();
    if (fuga && !fermo) {
      const g = fuga, corre = g.fase === "via" && g.t > 0.9; g.t += dt; g.k = Math.min(1, g.t / 0.5); let y = Math.atan2(g.dir.x, g.dir.z) - (g.fase === "via" ? Math.cos(g.t * 2.1) * 0.75 * Math.min(1, g.t) : 0);
      if (corre) { g.s += dt * Math.min(3.6, 0.8 + (g.t - 0.9) * 2.6) * [0.45, 0.7, 1, 1.4, 1.9][(S.O.corsa_fuga || 3) - 1] * Math.max(0, 1 - g.s / 7.6); g.f += dt * 15; } else if (g.fase === "via") g.f += dt * 5;
      if (g.fase === "torna") { y += Math.PI; g.f += dt * 17; g.s = Math.max(0, g.s - dt * 7); }
      if (g.fase === "tirato") { // resta dov'è e scalcia: ogni volta che la mano si avvicina al corpo, il filo si accorcia
        g.f += dt * 9; const p = penna && (penna.input.hand ? (penna.telaio?.ok ? DY.copy(penna.telaio.C) : null) : penna.raggio.getWorldPosition(DY));
        if (p) { const q = p.sub(testa).dot(g.dir); g.capo ??= q; if (q > g.capo) g.capo = q; else if (q < g.capo - 0.025) { g.meta -= (g.capo - 0.025 - q) * g.forza; g.capo = q + 0.025; if (g.meta < g.suono - 0.35) { g.suono = g.meta; soffio(audio, sfx, 0.08, 0.2, 900, 1700); vibra(penna, 0.5, 30); } } }
        if (g.meta < 0.12) g.meta = 0; g.s = Math.max(0, g.s + (g.meta - g.s) * (1 - Math.exp(-dt * 10))); if (!g.meta && g.s < 0.03) g.s = 0;
      }
      const zig = g.fase === "via" ? Math.sin(g.t * 2.1) * Math.min(0.5, g.s * 0.12) : 0, salto = Math.abs(Math.sin(g.f)) * 0.045 * g.k; DX.copy(g.da).addScaledVector(g.dir, g.s); DX.x += -g.dir.z * zig; DX.z += g.dir.x * zig; DX.y += g.q ? Math.min(0.5, g.s * 0.1) + 0.05 * Math.sin(g.t * 3) * g.k : salto;
      if (g.q) { const fine = g.fase === "via" || g.fase === "lancio" ? g.k : Math.min(1, g.s / 0.6); g.vento = (g.vento ?? 0) + (fine * (g.fase === "tirato" ? 0.45 : 1) - (g.vento ?? 0)) * (1 - Math.exp(-dt * 7)); disegno.foglio.vento(g.vento); QM.setFromEuler(EF.set((-0.4 + 0.15 * Math.sin(g.t * 2.3)) * g.vento, (0.35 * Math.sin(g.t * 1.4)) * g.vento, (0.2 + 0.2 * Math.sin(g.t * 1.8)) * g.vento)).premultiply(g.q); } // il foglio sale, sventola e si inclina
      disegno.poni(DX.x, DX.y, DX.z, g.q && QM); mosso = true;
      DP.copy(g.c).add(DX).sub(g.da); const dati = { x: tre(DP.x), z: tre(DP.z), h: tre(g.sotto + salto), l: g.largo, y: tre(y), f: tre(g.f), k: tre(g.k) }; if (!g.q) effetti.corri(dati); // DP: centro del disegno adesso
      // la ragnatela: mano da ragno scossa avanti e indietro
      const nuda = penna?.input.hand, su = g.fase === "via" && penna && (nuda ? penna.viste && penna.telaio?.ok && ragno(penna, g.verso !== 0) : false);
      if (su) {
        const q = DY.copy(penna.telaio.C).sub(testa).dot(g.dir); g.estremo ??= q; g.ultima ||= adesso; const passo = q - g.estremo; if (g.verso >= 0 ? passo > 0 : passo < 0) g.estremo = q;
        if (g.verso >= 0 ? passo < -0.018 : passo > 0.018) { g.verso = passo < 0 ? -1 : 1; g.estremo = q; g.ultima = adesso; g.scosse++; soffio(audio, sfx, 0.05, 0.15, 1800, 900); } if (adesso - g.ultima > 900) { g.scosse = 0; g.verso = 0; g.estremo = q; g.ultima = adesso; }
      } else if (g.fase === "via" && g.ultima && adesso - g.ultima > 900) { g.scosse = 0; g.verso = 0; g.estremo = null; g.ultima = 0; }
      if (g.fase === "via" && (g.scosse >= 4 || (penna && !nuda && penna.input.gamepad?.buttons[1]?.pressed)) && g.t > 0.6) { g.fase = "lancio"; g.t2 = 0; if (audio) thwip(audio, sfx, 0.6); }
      if (g.fase === "lancio" || g.fase === "tirato") {
        g.t2 += dt; const k = Math.min(1, g.t2 / 0.35); if (nuda && penna?.telaio?.ok) DY.copy(penna.telaio.C); else if (penna) penna.raggio.getWorldPosition(DY); effetti.tessi(DY, DP, k, g.raggio * 1.15); if (k === 1 && g.fase === "lancio") { g.fase = "tirato"; g.meta = g.suono = g.s; g.forza = Math.max(1, g.s / 0.4); annuncia("Preso! Ora tiralo a te", 6000, "Preso!"); } // in tutto 40 cm di mano, anche in più strattoni
        if (g.inviato + dt > 0.05) filo.invia({ t: "tela", da: DY.toArray().map(tre), a: DP.toArray().map(tre), k: tre(k), r: tre(g.raggio * 1.15) });
      }
      if ((g.inviato += dt) > 0.05) { g.inviato = 0; filo.invia(g.q ? { t: "vento", k: Math.max(0.03, tre(g.vento)) } : { t: "gambe", d: dati }); }
      if (g.fase === "via" && g.t > S.O.dura_fuga) { g.fase = "torna"; annuncia(g.q ? "Il vento lo riporta indietro…" : "Torna indietro da solo…", 1800); }
      if ((g.fase === "torna" || g.fase === "tirato") && g.s <= 0) { const preso = g.fase === "tirato"; if (preso) annuncia("Recuperato!", 1500); fineFuga(); occasioneDito("fuga", preso); }
    }
    // la popò: cola, poi svanisce da sola o si pulisce passando la mano davanti agli occhi
    if (cacca && !fermo) {
      cacca.t += dt; cacca.k = Math.min(1, cacca.t / 1.6); IQ.copy(testaQ).invert();
      for (const m of mani) {
        const q = m.input && (m.input.hand ? punto(m, "middle-finger-phalanx-proximal", DP) : m.raggio.getWorldPosition(DP)); if (!q) { passate.delete(m); continue; }
        q.sub(testa).applyQuaternion(IQ); const davanti = piano() ? q.z < -0.06 && q.z > -0.9 && Math.abs(q.x) < 0.5 && Math.abs(q.y) < 0.45 : q.z < -0.06 && q.z > -0.5 && Math.abs(q.x) < 0.34 && Math.abs(q.y) < 0.24, p = passate.get(m);
        // una passata = almeno 20 cm nello stesso verso; per la successiva si torna indietro o si toglie la mano
        if (!davanti) { passate.delete(m); continue; } if (!p || attivo) { passate.set(m, { x: q.x, da: q.x, verso: 0, fatta: false }); continue; }
        const dx = q.x - p.x; p.x = q.x; if (Math.abs(dx) > 0.001 && Math.sign(dx) !== p.verso) { p.torna = (p.torna || 0) + Math.abs(dx); if (!p.verso || p.torna > 0.03) { p.verso = Math.sign(dx); p.da = q.x; p.fatta = false; p.torna = 0; } } else p.torna = 0;
        if (!p.fatta && Math.abs(q.x - p.da) > 0.2) { p.fatta = true; cacca.passate++; suono(300, 700, 0.12, 0.15, sfx); }
      }
      cacca.via += (cacca.passate / 3 - cacca.via) * (1 - Math.exp(-dt * 9)); if (cacca.passate >= 3 && cacca.via > 0.97) cacca.via = 1; const dura = S.O.dura_piccione, a = Math.max(0, Math.min(1 - cacca.via, (dura - cacca.t) / 0.8)); if (cacca.x != null) disegno.foglio.guano(cacca.k, Math.min(1, a), cacca.x, cacca.y); else { effetti.sporco.k = cacca.k; effetti.sporco.a = Math.min(1, a); }
      if ((cacca.inviato += dt) > 0.08 || a <= 0) { cacca.inviato = 0; filo.invia({ t: "cacca", k: a > 0 ? tre(cacca.k) : 0, a: tre(Math.min(1, a)), x: cacca.x, y: cacca.y }); }
      if (a <= 0) { effetti.sporco.k = 0; disegno.foglio.guano(0); cacca.suono?.ferma(); cacca = null; finitoDispetto("piccione"); occasioneDito("piccione", false); }
    }
    // entrambi i pollici in su = indovinata, in giù = passa: vanno tenuti mezzo secondo
    const pp = penna?.input.hand && altra?.input.hand && puoDisegnare() && S.O.pollici && !attivo ? [pollice(penna), pollice(altra)] : [0, 0], v = pp[0] === pp[1] ? pp[0] : 0;
    if (!v) { verdetto.v = 0; verdetto.t = 0; verdetto.fatto = false; } else { if (v !== verdetto.v) { verdetto.t = 0; verdetto.fatto = false; } verdetto.v = v; verdetto.t += dt; if (verdetto.t > 0.5 && !verdetto.fatto) { verdetto.fatto = true; filo.invia({ t: "verdetto", ok: v > 0 }); } }
    // scritte: avviso davanti agli occhi e, dopo il fulmine, la parola sopra il polso
    const gesto2 = verdetto.v && verdetto.t > 0.1 && !verdetto.fatto, testoA = gesto2 ? (verdetto.v > 0 ? "Indovinata…" : "Passo…") : adesso < avvisoFino && parola ? avvisoT : ""; avviso.mesh.visible = !!testoA;
    if (testoA) {
      DX.set(0, -0.31, -0.8).applyQuaternion(testaQ).add(testa); if (avviso.nuovo !== testoA) { avviso.nuovo = testoA; if (!avviso.prima) avviso.mesh.position.copy(DX); } avviso.prima = true; avviso.mesh.position.lerp(DX, 1 - Math.exp(-dt * 7)); avviso.mesh.lookAt(testa);
      const k = gesto2 ? Math.round(Math.min(1, verdetto.t / 0.5) * 20) / 20 : 0; avviso.disegna(testoA + k, () => { avviso.riquadro(0, 0, 1040, 180, 60, "#ffd23f"); avviso.riquadro(9, 9, 1022, 162, 52, "#3a2d5c"); if (k) avviso.riquadro(9, 9, Math.max(104, 1022 * k), 162, 52, verdetto.v > 0 ? "#1f8f7d" : "#8c2f3c"); if (testoA === POLLICI) { pollici(avviso, 130, 90, false, "#3fce6a"); avviso.scritta("Indovinata", 252, 94, 50, "#fff1dc", 600, 260, "left"); avviso.riquadro(535, 40, 5, 100, 2, "#7c69ad"); pollici(avviso, 675, 90, true, "#f0605c"); avviso.scritta("Passo", 797, 94, 50, "#fff1dc", 600, 210, "left"); } else avviso.scritta(testoA, 520, 94, 66, "#fff1dc", 600, 960); });
    } else { avviso.prima = false; avviso.nuovo = ""; }
    etichetta.mesh.visible = !!altra && !!parola && dopo > 2000;
    if (etichetta.mesh.visible) {
      if (altra.input.hand) DX.copy(orologio.position); else altra.raggio.getWorldPosition(DX); DX.y += 0.23; DX.addScaledVector(DY.copy(DX).sub(testa).setY(0).normalize(), 0.08); etichetta.mesh.position.lerp(DX, etichetta.mesh.position.distanceTo(DX) > 0.4 ? 1 : 1 - Math.exp(-dt * 14)); etichetta.mesh.lookAt(testa);
      etichetta.disegna([parola.p, tempo(), !colore, bucato, aiuti(), regge].join(), () => { etichetta.riquadro(0, 0, 544, 180, 44, "#3a2d5c"); etichetta.scritta(parola.p, 272, 62, 62, "#fff1dc", 600, 500); etichetta.scritta(bucato && aiuti() ? "Buco! Tappalo" : !colore && aiuti() ? (regge ? "Intingi l'indice!" : "Chiudi l'altra mano!") : tempo(), 272, 132, 40, aiuti() && (!colore || bucato) ? "#ffd23f" : "#cfc3ea", 500, 500); });
    }
  }
  const tre = (n) => Math.round(n * 1000) / 1000;

  app.onclick = async (e) => {
    const c = e.target.closest("button")?.dataset.c;
    if (c === "codice") { filo.chiudi(); render.setAnimationLoop(null); app.onclick = null; return chiediCodice("visore"); }
    if (c === "vr") try {
      try { audio ??= new AudioContext(); if (!sfx) { sfx = audio.createGain(); sfx.connect(audio.destination); seguiSuoni(); } audio.resume(); musica ??= new Musica(() => audio); } catch {}
      const s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking"] });
      s.addEventListener("end", () => { fineTratto(); gesto = null; pagina(); inVR = false; seguiMusica(); }); await render.xr.setSession(s); posa = true; inVR = true; seguiMusica();
      s.addEventListener("visibilitychange", () => { musica?.pausa(s.visibilityState === "hidden"); if (s.visibilityState === "hidden") corsa?.pausa(true); if (s.visibilityState === "visible") posa = true; }); render.xr.getReferenceSpace()?.addEventListener("reset", () => { posa = posaF = true; });
    } catch (err) { app.querySelector("p").textContent = "Non riesco ad aprire la VR: " + err.message; }
  };
  pagina();
}
