// La pagina della TV: tiene il punteggio e il tempo, e ricostruisce il disegno in 3D.
import * as THREE from "./three.min.js";
import qrcode from "./qrcode.js";
import { Centro, leggi, salva } from "./rete.js";
import { Disegno, stanza } from "./tratti.js";
import { COLORI, NOMI, conA, conArticolo } from "./squadre.js";
import { VERSIONE, DISPETTI, ICONE, TINTE, acceso, restante, batticuore, ripulisci } from "./opzioni.js";
import { Fave, girato } from "./foglio.js";
import { Attrezzo } from "./pennello.js";
import { Effetti, spari, saetta, thwip, insegui, spruzzo, slurp, ladro, tuba, frulla, impazzisci, schizzo, sporca } from "./effetti.js";
import { Musica, SCELTE } from "./musica.js";
import { Finale, calcolaPremi, esempio } from "./finale.js";

const testo = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TUTTI = TINTE.length; // colori della tavolozza; lo 0 è il bianco
const nuova = (v) => { const O = ripulisci(v?.O || leggi("opzioni") || {}); return { fase: "attesa", O, motivo: "",
  squadre: NOMI.map((nome, i) => ({ nome: v?.squadre[i]?.nome || leggi("nomi")?.[i] || nome, plurale: !!(v?.squadre[i]?.plurale ?? leggi("plurali")?.[i]), punti: 0, monete: O.monete })),
  turno: 0, resta: 0, pausa: false, iniziato: false, punti: null, parole: [], usati: {}, attivi: {}, rubati: [], fulmine: false, foglio: false, trascorso: 0, ultimo: null, svelato: false, muta: !!v?.muta }; };

export function avvia(app) {
  app.className = "tv";
  app.innerHTML = `<canvas id="tela"></canvas><div id="sopra"></div><div id="lampo" aria-live="polite"></div>
    <div id="ansia"></div><div id="colpo"></div><div id="dito"></div><div id="bagliore"></div><button id="pieno">Schermo intero</button><button id="pausa" hidden></button>`;
  const sopra = app.querySelector("#sopra"), lampo = app.querySelector("#lampo"), pieno = app.querySelector("#pieno");
  const tastoPausa = app.querySelector("#pausa"); tastoPausa.onclick = () => { tastoPausa.blur(); comando({ c: "musica" }); }; // ferma solo la musica: la partita si mette in pausa con lo spazio o dal telefono
  pieno.onclick = () => document.documentElement.requestFullscreen?.();
  document.addEventListener("fullscreenchange", () => pieno.hidden = !!document.fullscreenElement);
  const sveglio = () => navigator.wakeLock?.request("screen").catch(() => {});
  sveglio(); document.addEventListener("visibilitychange", () => !document.hidden && sveglio());

  // --- suoni ---
  let audio, uscita; const sblocca = () => { try { if (!audio) { audio = new AudioContext(); uscita = audio.createGain(); uscita.connect(audio.destination); } audio.resume(); } catch {} };
  sblocca(); addEventListener("pointerdown", sblocca); addEventListener("keydown", sblocca);
  const nota = (f, quando = 0, dura = 0.18, vol = 0.16, tipo = "triangle") => {
    if (audio?.state !== "running") return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + quando;
    o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    o.connect(g).connect(uscita); o.start(t); o.stop(t + dura);
  };
  const splash = () => {
    if (audio?.state !== "running") return; const t = audio.currentTime, b = audio.createBuffer(1, audio.sampleRate * 1.1, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); n.buffer = b; f.type = "bandpass"; f.Q.value = 0.8; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.2); f.frequency.exponentialRampToValueAtTime(380, t + 1);
    g.gain.setValueAtTime(0.02, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + 1.05); n.connect(f).connect(g).connect(uscita); n.start(t);
    [900, 700, 520, 400].forEach((x, i) => nota(x, 0.45 + i * 0.13, 0.09, 0.08, "sine"));
  };
  const rumore = (dura, vol, f0, f1, quando = 0, tipo = "bandpass") => {
    if (audio?.state !== "running") return; const t = audio.currentTime + quando, b = audio.createBuffer(1, Math.ceil(audio.sampleRate * dura), audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); n.buffer = b; f.type = tipo; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dura); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura); n.connect(f).connect(g).connect(uscita); n.start(t);
  };
  const suona = { k: 0 }; let colata = null, corsa = null; // la colata di guano e il motivo della fuga in corso
  const zittisci = () => { corsa?.ferma(); corsa = null; };
  const colpi = { colore: () => {} /* suona di continuo, vedi più sotto */, buco: () => [600, 480, 380, 300].forEach((f, i) => nota(f, i * 0.12, 0.12, 0.16, "sine")), furto: () => ladro(audio, uscita, false, () => [300, 340, 300, 250].forEach((f, i) => nota(f, i * 0.14, 0.12, 0.16, "square"))),
    furtotutto: () => ladro(audio, uscita, true, () => [300, 340, 300, 250, 180].forEach((f, i) => nota(f, i * 0.14, 0.16, 0.16, "square"))), piccione: () => {} /* tubano man mano che compaiono: lo dice il visore */,
    incendio: () => { rumore(1.2, 0.35, 500, 1600); for (let i = 0; i < 9; i++) rumore(0.05, 0.3, 2500, 1500, 0.2 + Math.random() * 1.2); }, fulmine: () => saetta(audio, uscita), fuga: () => { zittisci(); corsa = insegui(audio, uscita); }, sparo: () => [900, 1200, 1500].forEach((f, i) => nota(f, 0.12 + i * 0.05, 0.07, 0.08)), plop: () => { colata?.ferma(); colata = sporca(audio, uscita); } };
  const suoni = { ok: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.09, 0.3)), passa: () => [330, 262].forEach((f, i) => nota(f, i * 0.13, 0.25)),
    tic: () => nota(880, 0, 0.07, 0.1), fine: () => [392, 330, 262, 196].forEach((f, i) => nota(f, i * 0.16, 0.45)), via: () => [440, 660].forEach((f, i) => nota(f, i * 0.12, 0.2)) };

  // --- musica: la TV decide che cosa suona, il visore la segue
  const musica = new Musica(() => audio, () => stato()); musica.carica("festa");
  function brano() {
    if (modo === "capodanno") return null; if (modo === "prova") return anteprima?.svelato ? "festa" : null;
    if (S.fase === "finale") return S.svelato ? "festa" : null; if (S.fase === "attesa") return SCELTE[S.O.musicaInizio];
    // da «Inizia» alla prima parola, e poi a ogni cambio di turno; tra una parola e l'altra dello stesso turno resta il silenzio
    return S.fase !== "gioco" || (S.punti == null && !S.parole.length) ? SCELTE[S.O.musicaScelta] : null;
  }

  // --- partita ---
  const salvata = leggi("partita3");
  let S = salvata && Date.now() - salvata.quando < 3 * 3600e3 ? { ...salvata.S, O: ripulisci(salvata.S.O), pausa: salvata.S.fase === "gioco" && !!(salvata.S.iniziato || salvata.S.pausa) } : nuova(), giocatori = leggi("giocatoriTV") || {};
  let ultimo = Date.now(), ticPrima = 99;
  // --- gran finale: i disegni e i lanci della partita si conservano qui, per la galleria e i premi
  const vuoto = () => ({ g: [], lanci: { chi: {}, su: {} } }); let archivio = leggi("galleria") || vuoto(), finale = null, modo = null, chiaveF = "", anteprima = null;
  const conserva = () => salva("galleria", archivio), chiudiFinale = () => { finale?.ferma(); modo = anteprima = null; };
  const creaFinale = () => { finale ??= new Finale({ musica: () => !S.muta && musica.pronta("festa"), app, tela: app.querySelector("#tela"), nota, rumore, coo: () => [0, 0.75, 1.6].forEach((q) => tuba(audio, uscita, 0.8, 0, q)), splat: () => schizzo(audio, uscita), audio: () => audio?.state === "running" ? { ctx: audio, out: uscita } : null }); effetti.pulisci(); };
  function apriFinale(m, dati, op) { creaFinale(); modo = m; finale.avvia(dati, op); }
  // --- capodanno: conto alla rovescia da solo l'ultimo minuto dell'anno, oppure a comando
  let capo = null, capoFine = 0, saltato = 0, capoSec = -1;
  const mancaMezzanotte = () => { const d = new Date(); return d.getMonth() === 11 && d.getDate() === 31 ? new Date(d.getFullYear() + 1, 0, 1) - d : Infinity; };
  function avviaCapodanno(ms) {
    if (modo === "capodanno") return; const d = new Date(Date.now() + ms), anno = d.getFullYear() + (d.getMonth() > 5 ? 1 : 0); if (S.fase === "gioco" && S.iniziato) S.pausa = true; chiudiFinale(); creaFinale(); modo = "capodanno"; capoFine = Date.now() + ms; capo = { fase: "conta", resta: Math.ceil(ms / 1000), anno };
    finale.capodanno(anno, capoFine, () => { capo = { fase: "auguri", anno }; stato(); }); stato();
  }
  function fineCapodanno() { if (modo !== "capodanno") return; if (capo?.fase === "conta") saltato = capo.anno; finale.ferma(); modo = capo = null; }
  function regia() {
    if (modo === "capodanno") return;
    if (modo === "prova" && S.fase === "gioco") chiudiFinale(); if (modo === "vero" && S.fase !== "finale") chiudiFinale(); if (S.fase !== "finale" || modo === "prova") return;
    const squadre = inGioco().map((s, i) => ({ nome: s.nome, plurale: s.plurale, punti: s.punti, i })), k = JSON.stringify(squadre); if (modo === "vero" && k === chiaveF) return; chiaveF = k; // se si correggono i punti, la festa riparte aggiornata
    apriFinale("vero", { squadre, galleria: archivio.g, premi: calcolaPremi(archivio.g, archivio.lanci, squadre) }, { salta: S.svelato, festa: () => { if (!S.svelato) { S.svelato = true; stato(); } } });
  }
  const sq = () => S.turno % S.O.n, inGioco = () => S.squadre.slice(0, S.O.n);
  const presenti = () => [...centro.linee].filter((c) => c.chi && giocatori[c.chi]).map((c) => ({ id: c.chi, ...giocatori[c.chi] })).filter((g, i, t) => t.findIndex((x) => x.id === g.id) === i);
  const colpo = app.querySelector("#colpo"), bagliore = app.querySelector("#bagliore"), rilancia = (e) => { e.classList.remove("vai"); void e.offsetWidth; e.classList.add("vai"); };
  const mostraLampo = (html, c) => { lampo.innerHTML = html; lampo.style.setProperty("--c", c); lampo.classList.remove("vai"); void lampo.offsetWidth; lampo.classList.add("vai"); };

  const centro = new Centro({
    cambio: (c) => { if (c?.ruolo === "visore") { disegno.vuota(); effetti.pulisci(); zittisci(); rotazione.azzera(); } stato(); },
    messaggio: (m, c) => {
      if (c.ruolo === "visore") daVisore(m); else if (m.t === "cmd") { if (["vista", "dispetto"].includes(m.c) || giocatori[c.chi]?.org) comando(m, c.chi); } // il resto spetta all'organizzatore
      else if (m.t === "ciao" && m.id && m.nome) { c.chi = String(m.id); giocatori[c.chi] = { nome: String(m.nome).slice(0, 14), squadra: Math.min(3, Math.max(0, m.squadra | 0)), org: !!m.org }; salva("giocatoriTV", giocatori); stato(); }
    }
  });
  // perché un dispetto non si può lanciare adesso (vuoto = si può); monete e limiti di squadra li aggiunge chi chiede
  const liberi = () => [...Array(TUTTI).keys()].filter((i) => i !== restante(S) && acceso(S.O, i) && !S.rubati.includes(i)), tutti = () => [...Array(TUTTI).keys()].filter((i) => i !== restante(S)); // i colori ancora disponibili, tranne quello che resta sempre
  function impedimento(id, prova) {
    if (S.fase !== "gioco" || S.punti == null || !S.iniziato) return "Aspettate la parola"; if (S.pausa) return "Partita in pausa";
    const manca = Math.ceil(S.O.attesa - S.trascorso / 1000); if (manca > 0 && !prova) return `Tra ${manca} second${manca === 1 ? "o" : "i"}`;
    if (S.attivi[id]) return "È già in corso"; if (id === "fulmine" && S.fulmine) return "Ha già colpito";
    if (["furto", "furtotutto", "colore"].includes(id) && !liberi().length) return "È rimasto un colore solo";
    if ((id === "incendio" || id === "fuga") && !disegno.tratti.size) return "Il disegno non è ancora iniziato"; if ((id === "incendio" && S.attivi.fuga) || (id === "fuga" && S.attivi.incendio)) return "Uno alla volta: aspettate"; return "";
  }
  function stato() {
    if (uscita) uscita.gain.value = S.O.volume / 5; S.no = Object.fromEntries(DISPETTI.map((d) => [d.id, impedimento(d.id)])); S.noProva = Object.fromEntries(DISPETTI.map((d) => [d.id, impedimento(d.id, true)]));
    regia(); musica.volume(S.O.musicaVolume / 10); const br = S.O.musicaVolume ? brano() : null; musica.suona(br); musica.pausa(!!S.muta);
    centro.invia({ t: "stato", ver: VERSIONE, S, musica: br && !S.muta && S.O.musicaVisore ? { n: br, t: musica.dove() } : null, anteprima, capodanno: capo, visore: centro.quanti("visore") > 0, gioc: presenti() }); salva("partita3", { S, quando: Date.now() }); disegnaSopra();
  }
  function lanciaDispetto(id, chi, prova) { // prova: dall'ingranaggio, gratis e senza limiti
    const g = giocatori[chi], d = DISPETTI.find((x) => x.id === id); if (!g || !d || g.squadra >= S.O.n || impedimento(id, prova)) return; const s = S.squadre[g.squadra];
    if (!prova) {
      const costo = S.O["costo_" + id]; if (!S.O.dispetti || !S.O["on_" + id] || g.squadra === sq() || s.monete < costo || (S.usati[g.squadra] || 0) >= S.O.massimo) return;
      s.monete -= costo; S.usati[g.squadra] = (S.usati[g.squadra] || 0) + 1;
      const l = archivio.lanci; (l.chi[chi] ??= { nome: g.nome, sq: g.squadra, n: 0 }).n++; l.su[sq()] = (l.su[sq()] || 0) + 1; conserva();
    }
     S.ultimo = { id, nome: g.nome, da: g.squadra };
    effetti.tingi(id, COLORI[g.squadra]);
    if (id === "furto") { const l = liberi().sort(() => Math.random() - 0.5); S.rubati.push(...l.slice(0, Math.floor((l.length + 1) / 2))); } // il bianco non si ruba mai
    else if (id === "furtotutto") S.rubati = tutti();
    else if (id === "fulmine") { S.fulmine = true; S.rubati = tutti(); delete S.attivi.colore; if (avatar.dati) effetti.colpisci(v3.fromArray(avatar.dati.p).clone().add(new THREE.Vector3(0, -0.35, 0)), cam.position); rilancia(bagliore); }
    else S.attivi[id] = id === "colore" ? S.O.dura_colore * 1000 : id === "fuga" ? 120000 : id === "buco" ? 30000 + S.O.dura_buco * 1000 : 30000; // gli altri li chiude il visore; il tempo qui è solo una sicurezza
    colpi[id](); colpo.style.setProperty("--c", COLORI[g.squadra]); colpo.innerHTML = `${ICONE[id]}<div><b>${d.nome}</b><span>${testo(g.nome)}, ${testo(s.nome)}</span></div>`; rilancia(colpo);
    centro.invia({ t: "dispetto", id, da: s.nome, sq: g.squadra, contro: conArticolo(s) }, "visore");
  }
  function chiudiParola(ok, motivo = ok ? "ok" : "passa") {
    if (S.punti == null) return;
    const n = S.parole.length, s = S.squadre[sq()], O = S.O; S.parole.push({ punti: S.punti, ok, parola: null });
    archivio.g.push({ turno: S.turno, n, sq: sq(), ok, tempo: Math.max(1, Math.round(S.trascorso / 1000)), parola: null, base: S.foglio ? 0 : Math.round(vista.base * 100) / 100, foglio: S.foglio ? disegno.foglio.buchi : undefined, tratti: [...disegno.tratti.values()].map((t) => t.dati()) }); if (archivio.g.length > 60) archivio.g.shift(); conserva();
    if (ok) { s.punti += S.punti; s.monete += O.guadagno; }
    Object.assign(S, { punti: null, attivi: {}, rubati: [], fulmine: false, usati: {}, trascorso: 0, ultimo: null, motivo }); effetti.pulisci(); zittisci(); colata?.ferma(); colata = null; fermaCam = false; centro.invia({ t: "chiusa", n, motivo }, "visore");
    if (O.parole) { S.iniziato = false; S.resta = O.durata * 1000; }
    if (O.parole ? S.parole.length >= O.parole : motivo === "tempo") { S.fase = "esito"; S.iniziato = S.pausa = false; }
  }
  function comando({ c, ...m }, chi) {
    if (c === "vista") { vista.manuale = !m.auto; if (!m.auto) { vista.giro += m.dx * 0.008; vista.alto = Math.max(-0.25, Math.min(1.35, vista.alto + m.dy * 0.006)); } return; }
    if (c === "rubata") { const s = S.squadre[vendette.get(m.id)]; if (!s) return; vendette.delete(m.id); s.monete = Math.max(0, s.monete - 1); return stato(); } // basta che non ce la faccia un giocatore, e si perde una moneta sola
    if (c === "provaDito") return vendica(giocatori[chi]?.squadra ?? 0, chi, m.i ? "mani" : "piccioni");
    if (c === "inizia" && S.fase === "attesa") { chiudiFinale(); S.fase = "pronto"; archivio = vuoto(); conserva(); suoni.via(); }
    else if (c === "anteprima" && S.fase !== "gioco" && modo !== "capodanno") { const e = esempio(); apriFinale("prova", e, { festa: () => { if (anteprima) { anteprima.svelato = true; stato(); } } }); anteprima = { a: chi, svelato: false, squadre: e.squadre }; }
    else if (c === "anteprimaFine" && modo === "prova") { chiudiFinale(); }
    else if (c === "capodanno") return avviaCapodanno(10400); else if (c === "capodannoFine") fineCapodanno();
    else if (c === "salva" && m.O) {
      const O = ripulisci(m.O); if (S.fase !== "attesa") O.n = S.O.n; else S.squadre.forEach((s) => { s.monete = O.monete; }); S.O = O; salva("opzioni", O);
      (m.nomi || []).slice(0, 4).forEach((n, i) => { S.squadre[i].nome = String(n).trim().slice(0, 16) || NOMI[i]; }); (m.plurali || []).slice(0, 4).forEach((x, i) => { S.squadre[i].plurale = !!x; }); salva("nomi", S.squadre.map((s) => s.nome)); salva("plurali", S.squadre.map((s) => !!s.plurale));
    }
    else if (c === "dispetto" || c === "prova") lanciaDispetto(m.id, chi, c === "prova");
    else if (c === "ok" && S.punti != null) { chiudiParola(true); suoni.ok(); }
    else if (c === "passa" && S.punti != null) { chiudiParola(false); suoni.passa(); }
    else if (c === "pausa" && S.fase === "gioco") S.pausa = !S.pausa;
    else if (c === "musica") S.muta = !S.muta;
    else if (c === "avanti" && S.fase === "esito") {
      S.turno++; S.parole = []; S.pausa = false;
      if (S.O.bonus && S.O.dispetti && S.turno % S.O.n === 0) { const p = inGioco().map((s) => s.punti), min = Math.min(...p); if (min < Math.max(...p)) inGioco().forEach((s) => { if (s.punti === min) s.monete++; }); }
      S.fase = S.turno >= S.O.turni * S.O.n ? "finale" : "pronto"; S.svelato = false;
    }
    else if (c === "punto" || c === "moneta") { const s = S.squadre[m.i], k = c === "punto" ? "punti" : "monete"; if (s) s[k] = Math.max(0, s[k] + (m.d > 0 ? 1 : -1)); }
    else if (c === "ricentra") return centro.invia({ t: "ricentra" }, "visore");
    else if (c === "nuova") { S = nuova(S); archivio = vuoto(); conserva(); disegno.vuota(); effetti.pulisci(); zittisci(); rotazione.azzera(); }
    stato();
  }
  // il cerchio del dito medio: k è quanto resta (1-0), h quanto manca al colpo; null lo toglie
  const cerchio = app.querySelector("#dito");
  function mostraDito(m) {
    if (!m.k) { cerchio.classList.remove("su"); return; } if (!cerchio.innerHTML) cerchio.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#54447f"/><circle class="torta" cx="50" cy="50" r="24.500" fill="none" stroke="#ffd23f" stroke-width="49" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 50 50)"/><circle class="carica" cx="50" cy="50" r="46" fill="none" stroke="#f0413e" stroke-width="6" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 50 50)"/></svg>${ICONE.dito}`;
    const nuovo = !cerchio.classList.contains("su"), torta = cerchio.querySelector(".torta"); torta.style.transition = nuovo ? "none" : ""; torta.style.strokeDashoffset = -100 * (1 - m.k); cerchio.querySelector(".carica").style.strokeDasharray = `${100 * (m.h || 0)} 100`; cerchio.classList.add("su");
  }
  // la vendetta: parte sui telefoni della squadra che ha lanciato il canchero. In TV non compare niente, così si continua a disegnare
  let vendette = new Map(), contaV = 0, ultimeV = [];
  function vendica(squadra, prova, tipo) {
    const O = S.O, s = S.squadre[squadra]; if (!s) return; const quali = [O.ditoPicc && "piccioni", O.ditoMani && (s.monete > 0 || !O.ditoPicc) && "mani"].filter(Boolean); if (!tipo && quali.length) { tipo = quali[Math.floor(Math.random() * quali.length)]; if (quali.length > 1 && ultimeV[0] === tipo && ultimeV[1] === tipo) tipo = quali.find((x) => x !== tipo); ultimeV = [tipo, ultimeV[0]]; } if (!tipo) return; // a caso, ma mai più di due volte di fila lo stesso
    const id = ++contaV; if (!prova && tipo === "mani") vendette.set(id, squadra); centro.invia({ t: "vendetta", id, sq: squadra, a: prova, tipo, n: tipo === "mani" ? O.ditoQuante : O.ditoQuanti, s: tipo === "mani" ? O.ditoSecondiM : O.ditoSecondi, colore: COLORI[sq()] }, "tel");
  }
  function daVisore(m) {
    if (m.t === "dito") return mostraDito(m);
    if (m.t === "vendetta") { if (S.O.dito) vendica(m.sq); return; }
    if (m.t === "h") { avatar.dati = m; return; }
    if (m.t === "pic") { // il piccione lo muove il visore
      const p = effetti.piccioni[m.i | 0]; p.position.fromArray(m.p); girato(p, disegno.gruppo, m.z, m.y); if (m.s && m.f < 3) disegno.foglio.ombra(m.i | 0, ...m.s, m.z); else disegno.foglio.ombra(m.i | 0); p.battito = m.f === 1 ? 0 : 1; if (m.f === 3) { effetti.scoppia(v3.fromArray(m.p)); colpi.sparo(); } p.visible = m.f < 3; if (m.a) frulla(audio, uscita, m.i | 0, m.a); if (m.c) tuba(audio, uscita, 0.8, m.c); return;
    }
    if (m.t === "pew") return void spari(audio, uscita, 0.9, m.n);
    if (m.t === "fava") { const p = effetti.piccioni[m.i], a = new THREE.Vector3().fromArray(m.a); fave.lancia(new THREE.Vector3().fromArray(m.da), () => p?.visible ? p.position : a, m.d); rumore(0.16, 0.5, 700, 2600); return; }
    if (m.t === "vento") { if (m.k && !disegno.foglio.soffia) for (const q of [0, 0.9, 1.9]) rumore(1.5, 0.45, 260, 900, q); disegno.foglio.vento(m.k); fermaCam = !!m.k; if (!m.k) zittisci(); return; }
    if (m.t === "buchi") { if (m.nuovo) disegno.foglio.nuovo(); disegno.foglio.brucia(m.b, !m.zitto); return; }
    if (m.t === "gambe") { effetti.corri(m.d); if (!m.d) { fermaCam = false; zittisci(); } else fermaCam = true; return; }
    if (m.t === "tela") { if (m.da) { if (!effetti.filo.visible) thwip(audio, uscita); effetti.tessi(v3.fromArray(m.da).clone(), new THREE.Vector3().fromArray(m.a), m.k, m.r); } else effetti.tessi(null); return;
    }
    if (m.t === "cacca") { if (!effetti.sporco.k && !suona.k && m.k) colpi.plop(); if (!m.k) { colata?.ferma(); colata = null; } if (m.x != null) { disegno.foglio.guano(m.k, m.a, m.x, m.y); suona.k = m.k; return; } effetti.sporco.k = m.k; effetti.sporco.a = m.a; return; }
    if (m.t === "fuoco") { const p = []; for (let i = 0; i < m.p.length; i += 3) p.push(new THREE.Vector3(m.p[i] / 1e4, m.p[i + 1] / 1e4, m.p[i + 2] / 1e4)); effetti.grande = S.foglio ? 2.2 : 1; effetti.accendi(p); return; }
    if (m.t === "forza") { effetti.forza = m.k; return; }
    if (m.t === "getto") { effetti.smorza(m.i); disegno.spruzza(v3.fromArray(m.da).clone(), new THREE.Vector3().fromArray(m.a)); spruzzo(audio, uscita, splash); return; }
    if (m.t === "fatto") { if (S.fase === "esito" && !S.pausa && S.turno === m.turno && S.turno + 1 < S.O.turni * S.O.n) comando({ c: "avanti" }); return; }
    if (m.t === "spegni") { effetti.spegni(); if (m.da) { disegno.spruzza(v3.fromArray(m.da).clone(), m.a && new THREE.Vector3().fromArray(m.a)); spruzzo(audio, uscita, splash); } return; }
    if (m.t === "liscia") { if (disegno.liscia()) slurp(audio, uscita); return; }
    if (["s", "p", "u", "clr", "rot", "acqua"].includes(m.t)) {
      if (m.t === "acqua") { disegno.sciogli(v3.fromArray(m.da).clone()); spruzzo(audio, uscita, splash); return; }
      if (m.t === "rot") { rotazione.p.fromArray(m.p); rotazione.q.fromArray(m.q); return; }
      if (m.t === "clr") rotazione.azzera();
      if (m.t === "s" && !disegno.tratti.size) inquadra();
      return disegno.ricevi(m);
    }
    if (m.t === "pronto" && S.fase === "pronto" && !S.pausa) Object.assign(S, { fase: "gioco", iniziato: false, pausa: false, resta: S.O.durata * 1000, punti: null, parole: [], usati: {}, attivi: {}, rubati: [], fulmine: false, ultimo: null, foglio: S.O.foglio === 1 || (S.O.foglio === 2 && !!m.foglio) });
    else if (m.t === "scelta" && S.fase === "gioco" && S.punti == null) { S.punti = S.O["p" + (m.i | 0)] ?? 1; S.trascorso = 0; if (!S.iniziato) { S.iniziato = true; S.resta = S.O.durata * 1000; ultimo = Date.now(); ticPrima = 99; suoni.via(); } }
    else if (m.t === "persa" && S.fase === "gioco") { Object.assign(S, { punti: null, attivi: {}, rubati: [], fulmine: false }); effetti.pulisci(); zittisci(); if (S.O.parole) S.iniziato = false; }
    else if (m.t === "finito") delete S.attivi[m.id];
    else if (m.t === "verdetto" && S.punti != null && S.O.pollici) { chiudiParola(m.ok); (m.ok ? suoni.ok : suoni.passa)(); }
    else if (m.t === "rivela" && S.parole[m.n]) {
      const p = S.parole[m.n]; p.parola = m.parola; const q = archivio.g.findLast((x) => x.turno === S.turno && x.n === m.n); if (q) { q.parola = m.parola; conserva(); }
      if (S.fase === "gioco") mostraLampo(`<small>${p.ok ? "Indovinata!" : S.motivo === "tempo" ? "Tempo scaduto" : "Passata"}</small><strong>${testo(p.parola)}</strong>${p.ok ? `<em>+${p.punti}</em>` : ""}`, p.ok ? COLORI[sq()] : "#b9add6");
    }
    stato();
  }
  setInterval(() => {
    const ora = Date.now(), dt = ora - ultimo; ultimo = ora;
    const mm = S.O.mezzanotte ? mancaMezzanotte() : Infinity; if (mm <= 60000 && modo !== "capodanno" && saltato !== new Date().getFullYear() + 1) avviaCapodanno(mm);
    const cs = capo?.fase === "conta" ? Math.max(0, Math.ceil((capoFine - ora) / 1000)) : mm <= 900000 ? Math.ceil(mm / 1000) : -1; if (cs !== capoSec) { capoSec = cs; if (capo?.fase === "conta") { capo.resta = cs; if (cs) stato(); } else if (cs >= 0) disegnaSopra(); }
    if (capo?.fase === "auguri" && ora - capoFine > 180000) { fineCapodanno(); stato(); }
    if (corsa) S.attivi.fuga ? corsa.pausa(S.pausa) : zittisci();
    if (S.fase !== "gioco" || !S.iniziato || S.pausa) return;
    S.resta = Math.max(0, S.resta - dt); if (S.punti != null) S.trascorso += dt; if (S.attivi.colore > 0) impazzisci(audio, uscita);
    let cambia = false; for (const k in S.attivi) if ((S.attivi[k] -= dt) <= 0) { delete S.attivi[k]; cambia = true; }
    const sec = Math.ceil(S.resta / 1000);
    if (sec !== ticPrima || cambia) {
      ticPrima = sec; if (sec <= 3 && sec > 0) suoni.tic();
      if (!sec) { if (S.punti != null) chiudiParola(false, "tempo"); else { S.fase = "esito"; S.iniziato = false; S.motivo = "tempo"; } suoni.fine(); }
      stato();
    }
  }, 100);
  // tasti di riserva, se il telefono si scarica
  addEventListener("keydown", (e) => {
    if (modo === "prova" || modo === "capodanno") { if (e.key === "Escape") comando({ c: modo === "prova" ? "anteprimaFine" : "capodannoFine" }); return; }
    const c = { i: "ok", p: "passa", " ": "pausa", Enter: S.fase === "attesa" ? "inizia" : "avanti" }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (c) { e.preventDefault(); comando({ c }); }
  });

  // --- scritte ---
  let ultimoHtml = "", tingi, mat;
  function disegnaSopra() {
    const v = centro.quanti("visore"), t = centro.quanti("tel"), a = sq(), nome = testo(S.squadre[a].nome);
    const punti = inGioco().map((s, i) => `<div class="squadra ${S.fase !== "finale" && i === a ? "attiva" : ""}" style="--c:${COLORI[i]}"><span>${testo(s.nome)}</span><div class="riga"><b>${s.punti}</b>${S.O.dispetti ? `<i class="mon">${ICONE.moneta}${s.monete}</i>` : ""}</div></div>`), gioc = presenti();
    let h = ""; const qr = qrcode(0, "M"); qr.addData(location.href.split("#")[0] + "#tel=" + centro.codice); qr.make();
    if (S.fase === "attesa") {
      h = `<section class="ingresso"><div class="passi"><h1>Pictionaia</h1>
        <ol><li class="${t ? "fatto" : ""}"><b>${gioc.length ? `${gioc.length} ${gioc.length === 1 ? "giocatore dentro" : "giocatori dentro"}` : "Inquadrate il QR, tutti"}</b><span>Ognuno mette il suo nome e sceglie la squadra.</span></li>
        <li class="${v ? "fatto" : ""}"><b>${v ? "Visore collegato" : "Nel browser del visore apri"}</b><span>${v ? "Premi «Entra in VR» e indossalo." : `<i>${testo((location.host + location.pathname).replace(/index\.html$/, "").replace(/\/$/, ""))}</i> e inserisci il codice.`}</span></li>
        <li><b>L'organizzatore preme «Inizia» dall'ingranaggio</b><span>${S.O.turni} ${S.O.turni === 1 ? "turno" : "turni"} per squadra, ${S.O.parole ? `${S.O.parole} ${S.O.parole === 1 ? "parola" : "parole"} da ${S.O.durata} secondi` : `${S.O.durata} secondi a turno`}.</span></li></ol>
        <div class="rose">${inGioco().map((s, i) => `<div style="--c:${COLORI[i]}"><b>${testo(s.nome)}</b><br>${gioc.filter((g) => g.squadra === i).map((g) => testo(g.nome)).join(", ") || "…"}</div>`).join("")}</div>${S.O.musicaVolume ? `<p class="crediti">Musica: Clement Panchout, www.clementpanchout.com (CC BY 4.0)</p>` : ""}</div>
        <div class="aggancio">${centro.pronto ? `<div class="qr">${qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true })}</div><p>Codice</p><strong>${centro.codice}</strong>` : `<p>Mi collego a internet…</p>`}</div></section>`;
    } else {
      const sec = Math.ceil((S.iniziato || S.fase === "gioco" ? S.resta : 0) / 1000);
      const tempo = S.fase === "gioco" ? `<div class="tempo ${sec <= 10 && S.iniziato ? "poco" : ""}">${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}</div>` : "";
      const meta = Math.ceil(S.O.n / 2);
      h = `<header class="${S.O.n > 2 ? "tante" : ""}"><div>${punti.slice(0, meta).join("")}</div>${tempo || "<i></i>"}<div>${punti.slice(meta).join("")}</div></header>${S.fase === "gioco" ? `<div class="cornice"></div>` : ""}`;
      if (S.fase === "pronto") h += `<section class="annuncio" style="--c:${COLORI[a]}"><small>Turno ${Math.floor(S.turno / S.O.n) + 1} di ${S.O.turni}</small><h2>Tocca ${testo(conA(S.squadre[a]))}</h2><p>${v ? "Chi disegna indossa il visore e preme «Sono pronto»." : "Il visore non è collegato."}</p></section>`;
      if (S.fase === "gioco") {
        const avviso = !v ? "Visore scollegato, lo sto aspettando" : S.pausa ? "In pausa" : S.punti == null ? `${nome}: ${S.squadre[a].plurale ? "stanno" : "sta"} scegliendo la parola${S.O.parole > 1 ? ` ${S.parole.length + 1} di ${S.O.parole}` : ""}` : `Parola da ${S.punti} ${S.punti === 1 ? "punto" : "punti"}`;
        h += `<footer>${avviso}</footer>`;
      }
      if (S.fase === "esito") {
        const tot = S.parole.reduce((s, p) => s + (p.ok ? p.punti : 0), 0);
        h += `<section class="annuncio" style="--c:${COLORI[a]}"><small>${S.O.parole > 1 ? "Turno finito" : { ok: "Indovinata!", passa: "Non indovinata" }[S.motivo] || "Tempo scaduto"}</small><h2>${nome}: +${tot}</h2><ul>${S.parole.map((p) => `<li class="${p.ok ? "si" : "no"}">${testo(p.parola ?? "…")}<i>${p.ok ? "+" + p.punti : "0"}</i></li>`).join("")}</ul></section>`;
      }
      if (S.fase === "finale") {
        const max = Math.max(...inGioco().map((s) => s.punti)), prime = inGioco().filter((s) => s.punti === max), w = prime.length > 1 ? -1 : S.squadre.indexOf(prime[0]);
        const classifica = inGioco().map((s, i) => ({ ...s, i })).sort((x, y) => y.punti - x.punti);
        h += `<section class="annuncio" style="--c:${w < 0 ? "#fff1dc" : COLORI[w]}"><small>Fine partita</small><h2>${w < 0 ? "Pareggio!" : `${S.squadre[w].plurale ? "Vincono" : "Vince"} ${testo(conArticolo(S.squadre[w]))}!`}</h2>${w < 0 && S.O.n > 2 ? `<p>${prime.map((s) => testo(s.nome)).join(" e ")}</p>` : ""}<ul>${classifica.map((s) => `<li class="si" style="--c:${COLORI[s.i]}">${testo(s.nome)}<i>${s.punti}</i></li>`).join("")}</ul></section>`;
      }
    }
    // a partita iniziata il codice resta nell'angolo; se non c'è nessun telefono torna anche il QR
    if (S.fase !== "attesa" && centro.pronto) h += t ? `<div class="angolo">Codice <b>${centro.codice}</b></div>` : `<div class="angolo senza"><div class="qr">${qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true })}</div><div>Nessun telefono.<br>Inquadrate il QR<br>per riprendere.<br>Codice <b>${centro.codice}</b></div></div>`;
    const vecchi = [...new Set([...centro.linee].filter((c) => c.metadata?.ver !== VERSIONE).map((c) => c.ruolo === "visore") )].map((x) => x ? "nel visore" : "sui telefoni").join(" e ");
    if (vecchi) h += `<div class="vecchia">Pagina vecchia ${vecchi}: ricaricatela</div>`;
    const mz = S.O.mezzanotte ? mancaMezzanotte() : Infinity; if (mz <= 900000) h += `<div class="orologio">Mezzanotte tra <b>${Math.floor(mz / 60000)}:${String(Math.floor(mz / 1000) % 60).padStart(2, "0")}</b></div>`;
    if (h !== ultimoHtml) sopra.innerHTML = ultimoHtml = h;
    tastoPausa.hidden = S.fase === "finale" || !S.O.musicaVolume; if (tastoPausa.dataset.su !== String(!!S.muta)) { tastoPausa.dataset.su = String(!!S.muta); tastoPausa.innerHTML = ICONE.musica; tastoPausa.title = S.muta ? "Fai ripartire la musica" : "Ferma la musica"; tastoPausa.setAttribute("aria-label", tastoPausa.title); }
    app.dataset.fase = S.fase; const vivo = ["pronto", "gioco", "esito"].includes(S.fase);
    app.style.setProperty("--c", vivo ? COLORI[a] : "#ffd23f"); tingi?.(vivo ? COLORI[a] : null); if (vivo) mat?.color.set("#d9cff2").lerp(new THREE.Color(COLORI[a]), 0.6);
  }

  // --- disegno 3D ---
  const render = new THREE.WebGLRenderer({ canvas: app.querySelector("#tela"), antialias: true });
  const scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.05, 40); tingi = stanza(scena);
  const disegno = new Disegno(scena), effetti = new Effetti(scena, disegno.gruppo), fave = new Fave(scena);
  const misura = () => { render.setPixelRatio(Math.min(devicePixelRatio, 2)); render.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); finale?.misura(); };
  addEventListener("resize", misura); misura();
  // sagoma di chi disegna
  mat = new THREE.MeshLambertMaterial({ color: "#d9cff2", transparent: true, opacity: 0.35, depthWrite: false });
  const testa = new THREE.Group(), viso = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 14), mat), masc = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.095, 0.08), mat);
  masc.position.set(0, 0.01, -0.1); testa.add(viso, masc);
  const attrezzo = new Attrezzo(), penna = attrezzo.gruppo; scena.add(testa, penna);
  const avatar = { dati: null }, rotazione = { p: new THREE.Vector3(), q: new THREE.Quaternion(), azzera() { this.p.set(0, 0, 0); this.q.identity(); } };

  const vista = { base: 0, giro: 0, alto: 0.16, manuale: false }, centroV = new THREE.Vector3(0, 1.3, -0.6), meta = new THREE.Vector3(), box = new THREE.Box3(), v3 = new THREE.Vector3(), quat = new THREE.Quaternion();
  let fermaCam = false, dist = 2.2, giroV = 0, altoV = 0.16;
  // la telecamera parte dal lato di chi disegna, così le scritte non sono al contrario
  function inquadra() {
    if (avatar.dati) { v3.set(0, 0, -1).applyQuaternion(quat.fromArray(avatar.dati.q)); vista.base = Math.atan2(-v3.x, -v3.z); }
    Object.assign(vista, { giro: 0, alto: 0.16, manuale: false });
  }
  const ansia = app.querySelector("#ansia"); let prima = performance.now(), battito = -1;
  render.setAnimationLoop(() => {
    const ora = performance.now(), dt = Math.min(0.1, (ora - prima) / 1000), k = 1 - Math.exp(-dt * 3); prima = ora;
    if (finale?.attivo) { ansia.style.opacity = 0; finale.aggiorna(dt, render); return; }
    const carta = !!S.foglio && S.fase === "gioco" && S.punti != null; disegno.foglio.mostra(carta); if (!carta) suona.k = 0;
    disegno.aggiorna(dt); fave.aggiorna(dt);
    { const g = disegno.gruppo, f = 1 - Math.exp(-dt * 16); g.position.lerp(rotazione.p, f); g.quaternion.slerp(rotazione.q, f); disegno.livella(); }
    disegno.scatola(box);
    let raggio = 0.45;
    if (!box.isEmpty()) { disegno.gruppo.localToWorld(box.getCenter(meta)); raggio = Math.max(0.3, box.getSize(v3).length() / 2); }
    else if (avatar.dati) { v3.set(0, 0, -1).applyQuaternion(quat.fromArray(avatar.dati.q)).setY(0).normalize(); meta.fromArray(avatar.dati.p).addScaledVector(v3, 0.6); meta.y -= 0.15; }
    else meta.set(0, 1.3, -0.6);
    const vola = !carta && effetti.piccioni.some((p) => p.visible) && avatar.dati; // col piccione l'inquadratura si allarga fino alla testa di chi disegna
    if (vola) { v3.fromArray(avatar.dati.p); raggio = Math.max(raggio, meta.distanceTo(v3) / 2 + 0.55, 1.2); meta.lerp(v3, 0.5); }
    if (!disegno.tratti.size) fermaCam = false; if (carta && !fermaCam) { /* il foglio si guarda sempre di fronte */ v3.set(0, 0, 1).applyQuaternion(disegno.gruppo.quaternion); vista.base = Math.atan2(v3.x, v3.z); } if (!fermaCam) centroV.lerp(meta, k); // durante la fuga la telecamera resta ferma e il disegno si allontana davvero
    const semi = Math.min(cam.fov * Math.PI / 360, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect));
    const mezzaV = Math.tan(cam.fov * Math.PI / 360), serve = carta ? Math.max(0.35 / 0.7 / mezzaV, 0.5 / 0.9 / mezzaV / cam.aspect) : raggio / Math.sin(semi) * 1.3; if (!fermaCam) dist += (serve - dist) * k;
    const oscilla = carta || vista.manuale || !S.O.oscilla ? 0 : Math.sin(ora / 1000 * Math.PI * 2 / 14) * 0.6;
    giroV += ((carta ? 0 : vista.giro) + oscilla - giroV) * (1 - Math.exp(-dt * 6)); altoV += ((carta ? 0 : vista.alto) - altoV) * (1 - Math.exp(-dt * 6));
    const y = vista.base - giroV;
    cam.position.set(centroV.x + Math.sin(y) * Math.cos(altoV) * dist, Math.max(0.1, centroV.y + Math.sin(altoV) * dist), centroV.z + Math.cos(y) * Math.cos(altoV) * dist);
    cam.lookAt(centroV);
    const d = avatar.dati; testa.visible = !!d && centro.quanti("visore") > 0 && S.fase === "gioco"; penna.visible = testa.visible && !disegno.foglio.soffia && !effetti.gambe.visible && !effetti.piccioni.some((p) => p.visible); testa.visible &&= !!S.O.figura; // con la fuga e i piccioni la mano fa altro: niente pennello
    if (d) {
      const f = 1 - Math.exp(-dt * 14);
      testa.position.lerp(v3.fromArray(d.p), f); testa.quaternion.slerp(quat.fromArray(d.q), f);
      penna.position.lerp(v3.fromArray(d.m), f); attrezzo.orienta(testa.quaternion, quat.fromArray(d.r), d.l, 1 - Math.exp(-dt * 8)); attrezzo.colora(d.c, COLORI[sq()], d.g);
      // se la testa copre il disegno, diventa quasi invisibile
      v3.copy(centroV).sub(cam.position).normalize(); const w = meta.copy(testa.position).sub(cam.position), lungo = w.dot(v3), lato = Math.sqrt(Math.max(0, w.lengthSq() - lungo * lungo));
      mat.opacity = lungo < dist ? Math.min(0.35, Math.max(vola ? 0.3 : 0.04, (lato - 0.15) * 0.8)) : 0.35;
    }
    const cuore = S.fase === "gioco" && S.iniziato && !S.pausa ? batticuore(S.resta - (Date.now() - ultimo), S.O.allarme) : { forza: 0, battito: -1 }; ansia.style.opacity = cuore.forza;
    if (cuore.battito !== battito) { battito = cuore.battito; if (battito >= 0) { nota(62, 0, 0.16, 0.9, "sine"); nota(50, 0.2, 0.2, 0.7, "sine"); } }
    effetti.aggiorna(dt); { const alto = 2 * 0.5 * Math.tan(cam.fov * Math.PI / 360) * 1.04; effetti.davanti(cam.position, cam.quaternion, alto * cam.aspect, alto); }
    render.render(scena, cam);
  });
  stato();
}
