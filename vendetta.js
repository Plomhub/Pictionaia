// La vendetta del disegnatore, sul telefono di chi ha lanciato il canchero: piccioni da schiacciare o mani che vanno a rubare una moneta.
const TAU = Math.PI * 2, caso = (a, b) => a + Math.random() * (b - a), lim = (x, a, b) => Math.max(a, Math.min(b, x));
let audio, suoni = {}, attiva = null; const coda = [];
// i suoni partono solo dopo un tocco sulla pagina: è una regola dei telefoni
addEventListener("pointerdown", () => { try { audio ??= new AudioContext(); audio.resume(); } catch {} });
const carica = (nome) => !audio ? null : suoni[nome] ??= fetch(new URL(nome + ".mp3" + new URL(import.meta.url).search, import.meta.url)).then((r) => r.ok ? r.arrayBuffer() : null).then((x) => x && audio.decodeAudioData(x)).catch(() => null);
async function suona(nome, vol = 0.8, tono = 1) {
  if (audio?.state !== "running") return; const b = await carica(nome); if (!b) return;
  const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = b; s.playbackRate.value = tono; g.gain.value = vol; s.connect(g).connect(audio.destination); s.start();
}
function tonfo(da, a, dura, vol = 0.3) {
  if (audio?.state !== "running") return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = "triangle";
  o.frequency.setValueAtTime(da, t); o.frequency.exponentialRampToValueAtTime(a, t + dura); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura); o.connect(g).connect(audio.destination); o.start(); o.stop(t + dura);
}
const vibra = (x) => { try { navigator.vibrate?.(x); } catch {} };

// v: { tipo: "piccioni" | "mani", n, s: secondi, colore: maniche } ; persa: chiamata se il giocatore non ce la fa
export function vendetta(v, persa) { if (document.hidden) return; coda.push([v, persa]); if (!attiva) prossima(); }
function prossima() { const x = coda.shift(); attiva = x ? avvia(...x) : null; }

function avvia(v, persa) {
  const tela = document.createElement("canvas"), c = tela.getContext("2d"); tela.className = "vendetta"; document.body.append(tela);
  const L = innerWidth, A = innerHeight, D = Math.min(2, devicePixelRatio || 1); tela.width = L * D; tela.height = A * D; c.scale(D, D);
  const U = lim(Math.min(L, A) / 390, 0.8, 1.5), mani = v.tipo === "mani", T = v.s; let t = 0, prima = performance.now(), fase = "caccia", tf = 0, titolo = mani ? "Ferma le mani!" : "Schiacciali tutti!", brutto = false, chiusa = false;
  const penne = [], botti = []; vibra(60);
  // la moneta è quella vera della pagina, se si vede
  const r = document.querySelector(".tel .monete svg")?.getBoundingClientRect(), M = r && r.top > 0 && r.bottom < A * 0.5 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: L - 46, y: 60 }; let portata = null;

  // --- i piccioni, visti di fronte ---
  const meta = () => ({ x: caso(0.14, 0.86) * L, y: caso(0.16, 0.88) * A }), vola = Math.hypot(L, A) * 0.42;
  const uccelli = mani ? [] : Array.from({ length: v.n }, (_, i) => { const lato = i % 4, p = lato === 0 ? { x: -60, y: caso(0.2, 0.8) * A } : lato === 1 ? { x: L + 60, y: caso(0.2, 0.8) * A } : lato === 2 ? { x: caso(0.2, 0.8) * L, y: -60 } : { x: caso(0.2, 0.8) * L, y: A + 60 }; const m = meta(); return { ...p, m, a: Math.atan2(m.y - p.y, m.x - p.x), v: vola * caso(0.8, 1.2), tra: i * Math.min(0.35, T * 0.4 / v.n), o: caso(0, TAU), preso: 0, k: caso(0.95, 1.15) * U }; });
  const BORDO = "#1f1733", pieno = (c, col) => { c.fillStyle = col; c.fill(); c.stroke(); };
  function piccione(p) { // di fronte, grasso e con gli occhi storti
    c.save(); c.translate(p.x + 9 * p.k, p.y + 24 * p.k); c.scale(p.k, p.k); c.fillStyle = "#1f173355"; c.beginPath(); c.ellipse(0, 0, 24, 24, 0, 0, TAU); c.fill(); c.restore();
    const sciarpa = v.colore || "#35d0ba";
    const f = Math.sin(t * 12 + p.o); c.save(); c.translate(p.x, p.y); c.scale(p.k, p.k); c.rotate(Math.cos(p.a) * 0.22); c.lineJoin = c.lineCap = "round"; c.strokeStyle = BORDO; c.lineWidth = 2.6; c.translate(0, -f * 3);
    for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.translate(17, -4); c.rotate(-0.15 - f * 0.55);
      const forma = () => { c.beginPath(); c.moveTo(0, -9); c.bezierCurveTo(14, -20, 32, -18, 42, -9); c.quadraticCurveTo(46, -1, 37, 1); c.quadraticCurveTo(37, 9, 28, 8); c.quadraticCurveTo(26, 15, 17, 12); c.quadraticCurveTo(8, 17, 0, 9); c.closePath(); }; forma(); pieno(c, "#c6d0e6"); c.save(); c.clip(); c.strokeStyle = "#66718f"; c.lineWidth = 13; c.beginPath(); c.moveTo(47, -12); c.quadraticCurveTo(36, 12, 8, 17); c.stroke(); c.strokeStyle = "#3d4562"; c.lineWidth = 4; c.beginPath(); c.moveTo(26, -20); c.quadraticCurveTo(26, -4, 12, 6); c.stroke(); c.restore(); forma(); c.stroke(); c.restore(); }
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 8, 22); c.lineTo(s * 9, 31); for (const d of [-6, 0, 6]) { c.moveTo(s * 9, 31); c.lineTo(s * 9 + d, 36); } c.strokeStyle = BORDO; c.lineWidth = 7; c.stroke(); c.strokeStyle = "#ff6f7d"; c.lineWidth = 3.4; c.stroke(); } c.strokeStyle = BORDO; c.lineWidth = 2.6;
    const corpo = () => { c.beginPath(); c.moveTo(0, -43); c.bezierCurveTo(17, -43, 17, -26, 16, -18); c.bezierCurveTo(32, -8, 30, 26, 0, 26); c.bezierCurveTo(-30, 26, -32, -8, -16, -18); c.bezierCurveTo(-17, -26, -17, -43, 0, -43); c.closePath(); };
    corpo(); pieno(c, "#a9b5d0"); c.save(); c.clip(); c.fillStyle = "#7a86a6"; c.fillRect(-40, -50, 80, 30); c.fillStyle = "#2fbf8f"; c.fillRect(-40, -21, 80, 8); c.fillStyle = "#b06fd0"; c.beginPath(); c.ellipse(0, -8, 27, 11, 0, 0, TAU); c.fill(); c.restore(); corpo(); c.stroke();
    c.save(); c.translate(6, -11); c.rotate(-0.25 + 0.12 * Math.sin(t * 9 + p.o)); c.beginPath(); c.roundRect(-4.5, 0, 9, 20, 4); pieno(c, sciarpa); c.restore(); c.beginPath(); c.roundRect(-18.5, -17, 37, 9, 4.5); pieno(c, sciarpa);
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 9.5, -34, 7.6, 0, TAU); pieno(c, "#ffb03a"); c.fillStyle = BORDO; c.beginPath(); c.arc(s * 9.5 + s * 2 , -34 + s * 1.4, 3.2, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(-5, -30); c.quadraticCurveTo(0, -34, 5, -30); c.quadraticCurveTo(3, -21, 0, -18); c.quadraticCurveTo(-3, -21, -5, -30); c.closePath(); pieno(c, "#ff8c42"); c.lineWidth = 1.8; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 2.6, -31.5, 3.2, 2.6, 0, 0, TAU); pieno(c, "#fff1dc"); } c.restore();
  }

  // --- le mani, viste da sopra, con il braccio che si allunga dal bordo ---
  const PELLI = [["#f3cfa6", "#c98f5e"], ["#e0a878", "#a86d40"], ["#a86d45", "#74452a"], ["#7a4b32", "#4d2c1b"]];
  const braccia = !mani ? [] : Array.from({ length: v.n }, (_, i) => {
    const q = i % 3, da = q === 0 ? { x: -40, y: caso(0.45, 0.85) * A } : q === 1 ? { x: L + 40, y: caso(0.5, 0.9) * A } : { x: caso(0.2, 0.8) * L, y: A + 40 }, parte = v.n > 1 ? T * 0.38 * i / (v.n - 1) : 0;
    return { da, via: { x: lim((da.x + M.x) / 2 + caso(-0.3, 0.3) * L, 30, L - 30), y: (da.y + M.y) / 2 + caso(-0.05, 0.14) * A }, parte, dura: (T - parte) * caso(0.9, 1), k: 0, preso: 0, o: caso(0, TAU), pelle: PELLI[(i + (Math.random() * 4 | 0)) % 4] };
  });
  const su = (b, k) => { const j = 1 - k; return { x: j * j * b.da.x + 2 * j * k * b.via.x + k * k * M.x, y: j * j * b.da.y + 2 * j * k * b.via.y + k * k * M.y }; };
  function braccio(b) {
    if (b.k <= 0) return; const p = su(b, b.k), q = su(b, Math.max(0, b.k - 0.04)), a = Math.atan2(p.y - q.y, p.x - q.x), tratto = (fino, largo, colore) => { c.strokeStyle = colore; c.lineWidth = largo * U; c.beginPath(); for (let i = 0; i <= 24; i++) { const z = su(b, fino * i / 24); i ? c.lineTo(z.x, z.y) : c.moveTo(z.x, z.y); } c.stroke(); };
    const lung = Math.hypot(p.x - b.da.x, p.y - b.da.y) || 1, polso = b.k * lim(1 - 52 * U / lung, 0, 1);
    c.lineCap = "butt"; c.lineJoin = "round"; tratto(b.k, 32, b.pelle[1]); tratto(b.k, 27, b.pelle[0]); tratto(polso, 52, "#1f1733"); tratto(polso, 46, v.colore || "#ff7ec8"); b.p = p;
    c.save(); c.translate(p.x, p.y); c.rotate(a + Math.PI / 2); c.scale(U * 1.1, U * 1.1); c.lineCap = "round"; const g = Math.sin(t * 13 + b.o) * 3;
    // prima tutto il bordo scuro, poi tutta la pelle: così palmo, dita e polso sono un pezzo solo
    for (const [z, w] of [[1, 15], [0, 11]]) {
      c.strokeStyle = c.fillStyle = b.pelle[z]; c.beginPath(); c.roundRect(-18 - z * 2, -13 - z * 2, 36 + z * 4, 32 + z * 4, 12 + z * 2); c.fill(); if (!z) c.fillRect(-12.3, 8, 24.6, 20);
      c.lineWidth = w; c.beginPath(); for (const [x, y, x2, y2] of [[-13, -8, -17, -30 + g], [-5, -12, -6, -38 - g], [5, -12, 6, -37 + g], [13, -8, 17, -28 - g], [-13, 8, -27, -5 + g / 2]]) { c.moveTo(x, y); c.lineTo(x2, y2); } c.stroke();
    }
    c.restore();
  }
  function moneta(x, y, k = 1) { c.save(); c.translate(x, y); c.scale(k * U, k * U); for (const [q, z, w] of [["#e2a400", 1, 19], ["#ffd23f", 0, 18]]) { c.fillStyle = q; c.beginPath(); c.arc(0, z, w, 0, TAU); c.fill(); } c.strokeStyle = "#e2a400"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 12.5, 0, TAU); c.stroke(); c.restore(); }

  // --- il guano: copre tutto, poi si toglie con il dito ---
  let strato, g, celle, pulite = 0; const NX = 9, NY = Math.round(9 * A / L), macchie = [];
  function macchia(x, y, R) {
    const n = 5 + Math.floor(Math.random() * 3), o = caso(0, TAU), lobi = Array.from({ length: n * 2 }, (_, i) => ({ a: o + i / (n * 2) * TAU, r: R * (i % 2 ? caso(0.72, 0.84) : caso(0.95, 1.12)) })), pt = (l, k) => [x + Math.cos(l.a) * l.r * k, y + Math.sin(l.a) * l.r * k];
    for (const [col, k, dy] of [["#c3bd9c", 1.03, 4 * U], ["#f3f0e2", 1, 0]]) { g.save(); g.translate(0, dy); g.fillStyle = col; g.beginPath(); for (let i = 0; i <= lobi.length; i++) { const p = pt(lobi[i % lobi.length], k), q = pt(lobi[(i + 1) % lobi.length], k), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? g.quadraticCurveTo(p[0], p[1], m[0], m[1]) : g.moveTo(m[0], m[1]); } g.fill(); g.restore(); }
    for (const [col, k, dx, dy] of [["#a9ad7a", 0.4, 0.05, 0.05], ["#7f8456", 0.22, 0.1, 0.1]]) { const f = g.createRadialGradient(x + dx * R, y + dy * R, 0, x + dx * R, y + dy * R, R * k); f.addColorStop(0, col); f.addColorStop(1, col + "00"); g.fillStyle = f; g.beginPath(); g.arc(x + dx * R, y + dy * R, R * k, 0, TAU); g.fill(); }
    g.strokeStyle = "#ffffff"; g.lineWidth = 5 * U; g.beginPath(); g.arc(x, y, R * 0.62, 3.5, 4.4); g.stroke(); g.fillStyle = "#5f5c3a"; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + caso(-0.5, 0.5) * R, y + caso(-0.5, 0.5) * R, caso(1.5, 4) * U, 0, TAU); g.fill(); }
    for (let i = 0; i < 3; i++) macchie.push({ x: x + caso(-0.7, 0.7) * R, y: y + R * 0.6, r: caso(6, 14) * U, v: caso(60, 190), l: caso(0.3, 1.1) * R * 1.6 });
  }
  let daFare = [];
  function sgancia(chi) {
    strato = document.createElement("canvas"); strato.width = tela.width; strato.height = tela.height; g = strato.getContext("2d"); g.scale(D, D); g.lineCap = "round"; celle = new Uint8Array(NX * NY);
    const R = L / 3.1; daFare = chi.map((p) => ({ x: p.x, y: p.y, R: R * 0.9, q: caso(0, 0.12) })); const righe = Math.ceil(A / (R * 1.05)); for (let j = 0; j <= righe; j++) for (let i = 0; i <= 3; i++) daFare.push({ x: (i + (j % 2) * 0.5 - 0.2) * R * 1.02, y: j * R * 1.02, R: R * caso(0.88, 1.05), q: caso(0.1, 0.9) });
    fase = "guano"; tf = 0; titolo = "Pulisci con il dito!"; brutto = true; suona("guano-schizzo", 0.9); setTimeout(() => suona("guano-cola", 0.6), 280); vibra([120, 60, 400]); persa?.();
  }
  const dita = new Map();
  function strofina(id, x, y) {
    const d = dita.get(id) || { x, y }, w = 84 * U; g.globalCompositeOperation = "destination-out"; g.lineWidth = w; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(x + 0.1, y); g.stroke(); g.globalCompositeOperation = "source-over"; dita.set(id, { x, y });
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (celle[k]) continue; const px = (i + 0.5) / NX * L, py = (j + 0.5) / NY * A, dx = x - d.x, dy = y - d.y, s = lim(((px - d.x) * dx + (py - d.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(px - d.x - dx * s, py - d.y - dy * s) < w * 0.5) { celle[k] = 1; pulite++; } }
  }

  tela.addEventListener("pointerdown", (e) => {
    e.preventDefault(); const { clientX: x, clientY: y } = e;
    if (fase === "guano") { if (tf > 0.6) { tela.setPointerCapture(e.pointerId); dita.delete(e.pointerId); strofina(e.pointerId, x, y); } return; } if (fase !== "caccia") return;
    let meglio = null, dd = 58 * U; for (const p of uccelli) if (!p.preso && t > p.tra) { const d = Math.hypot(p.x - x, p.y - y); if (d < dd) { dd = d; meglio = p; } } for (const b of braccia) if (!b.preso && b.p) { const d = Math.hypot(b.p.x - x, b.p.y - y); if (d < dd) { dd = d; meglio = b; } }
    botti.push({ x, y, t: 0, bene: !!meglio }); if (!meglio) return; meglio.preso = 0.001; vibra(35); tonfo(mani ? 220 : 520, 70, 0.16);
    if (!mani) for (let i = 0; i < 9; i++) penne.push({ x: meglio.x, y: meglio.y, vx: caso(-220, 220), vy: caso(-260, 120), a: caso(0, 6), va: caso(-8, 8), t: 0 });
  });
  tela.addEventListener("pointermove", (e) => { if (fase === "guano" && dita.has(e.pointerId)) strofina(e.pointerId, e.clientX, e.clientY); });
  for (const n of ["pointerup", "pointercancel"]) tela.addEventListener(n, (e) => dita.delete(e.pointerId));

  const fine = (testo) => { fase = "saluto"; tf = 0; titolo = testo; };
  function chiudi() { if (chiusa) return; chiusa = true; clearTimeout(sicura); tela.remove(); prossima(); }
  const sicura = setTimeout(chiudi, (T + 25) * 1000); // se il telefono si addormenta a metà, non resta coperto
  if (mani) carica("ladro-colori"); else for (const n of ["guano-schizzo", "guano-cola"]) carica(n); // già pronti quando servono
  if (!mani) for (let i = 0; i < Math.min(3, v.n); i++) setTimeout(() => !chiusa && suona("piccione-" + (1 + (i + v.n) % 3), 0.6, caso(0.95, 1.1)), i * 650);

  function passo(ora) {
    if (chiusa) return; const dt = Math.min(0.05, (ora - prima) / 1000); prima = ora; t += dt; tf += dt; c.clearRect(0, 0, L, A);
    c.globalAlpha = fase === "saluto" ? lim(1.1 - tf, 0, 1) : 1; c.fillStyle = "#1f173399"; c.fillRect(0, 0, L, A);
    if (mani) {
      if (!portata && !(brutto && fase === "saluto")) moneta(M.x, M.y, 1 + 0.08 * Math.sin(t * 8));
      for (const b of braccia) {
        if (b.preso) b.k = Math.max(0, b.k - dt * 3.2); else if (fase === "caccia") { const k = lim((t - b.parte) / b.dura, 0, 1); b.k = k; if (k >= 1) { portata = b; fase = "scappa"; tf = 0; brutto = true; titolo = "Moneta rubata!"; vibra([120, 60, 400]); suona("ladro-colori", 0.9); persa?.(); } }
        else b.k = Math.max(0, b.k - dt * (b === portata ? 1.3 : 2.4)); braccio(b);
      }
      if (portata?.k > 0) { const p = su(portata, portata.k); moneta(p.x, p.y, 1); braccio(portata); }
      if (fase === "caccia" && braccia.every((b) => b.preso)) { fine("Moneta salva!"); tonfo(500, 900, 0.25); } if (fase === "scappa" && tf > 1.3) fine("Moneta rubata!");
    } else {
      for (const p of uccelli) {
        if (t < p.tra) continue; if (p.preso) { p.preso += dt; if (p.preso < 0.3) { c.save(); c.globalAlpha *= 1 - p.preso / 0.3; p.k *= 1 - dt * 3; piccione(p); c.restore(); } continue; }
        if (fase === "caccia" || fase === "guano") { if (Math.hypot(p.m.x - p.x, p.m.y - p.y) < 50 * U) p.m = meta(); if (fase === "guano") p.m = { x: p.x, y: -400 }; let d = Math.atan2(p.m.y - p.y, p.m.x - p.x) - p.a; d = Math.atan2(Math.sin(d), Math.cos(d)); p.a += lim(d, -5 * dt, 5 * dt); p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt; }
        piccione(p);
      }
      const vivi = uccelli.filter((p) => !p.preso); if (fase === "caccia") { if (!vivi.length) { fine("Presi tutti!"); tonfo(500, 900, 0.25); } else if (t > T) sgancia(vivi); }
      if (strato) {
        daFare = daFare.filter((m) => { if (m.q > tf) return true; macchia(m.x, m.y, m.R); return false; });
        if (pulite < 6) for (const m of macchie) if (m.l > 0) { const s = Math.min(m.l, m.v * dt); for (const [col, dx] of [["#c3bd9c", 2.5 * U], ["#f8f6ec", 0]]) { g.fillStyle = col; g.beginPath(); g.arc(m.x + dx, m.y + s + dx, m.r, 0, TAU); g.fill(); } m.y += s; m.l -= s; }
        if (fase === "guano" && (pulite > NX * NY * 0.72 || tf > 14)) fine("Pulito!"); c.save(); if (fase === "saluto") c.globalAlpha = lim(1 - tf * 3, 0, 1); c.drawImage(strato, 0, 0, L, A); c.restore();
      }
    }
    for (const p of penne) { p.t += dt; p.vy += 260 * dt; p.vx *= 1 - dt * 2; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.t > 0.9) continue; c.save(); c.globalAlpha *= 1 - p.t / 0.9; c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = "#d5cdf5"; c.beginPath(); c.ellipse(0, 0, 3 * U, 11 * U, 0, 0, TAU); c.fill(); c.restore(); }
    for (const b of botti) { b.t += dt; if (b.t > 0.35) continue; c.save(); c.globalAlpha *= 1 - b.t / 0.35; c.strokeStyle = b.bene ? "#ffd23f" : "#cfc3ea"; c.lineWidth = (b.bene ? 7 : 3) * U; c.beginPath(); c.arc(b.x, b.y, (18 + b.t * 150) * U, 0, TAU); c.stroke(); c.restore(); }
    // titolo e, durante la caccia, il tempo che resta
    c.font = `600 ${Math.round(27 * U)}px Fredoka, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; const w = c.measureText(titolo).width + 44 * U, y = A * 0.17 + 20; c.fillStyle = brutto ? "#f0413e" : "#ffd23f"; c.beginPath(); c.roundRect(L / 2 - w / 2, y - 26 * U, w, 52 * U, 26 * U); c.fill(); c.fillStyle = brutto ? "#fff" : "#1f1733"; c.fillText(titolo, L / 2, y + 1);
    if (fase === "caccia") { c.fillStyle = "#1f1733"; c.beginPath(); c.roundRect(L / 2 - 80 * U, y + 34 * U, 160 * U, 10 * U, 5 * U); c.fill(); c.fillStyle = "#ffd23f"; c.beginPath(); c.roundRect(L / 2 - 80 * U, y + 34 * U, Math.max(10 * U, 160 * U * lim(1 - t / T, 0, 1)), 10 * U, 5 * U); c.fill(); }
    if (fase === "saluto" && tf > 1.1) return chiudi(); requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo); return { chiudi };
}
