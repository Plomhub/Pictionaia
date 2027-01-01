// Il gran finale sulla TV: suspense, vincitori, fuochi d'artificio, piccioni sugli ultimi, premi speciali e galleria dei disegni.
import * as THREE from "./three.min.js";
import { creaTratto, stendi } from "./tratti.js";
import { Foglio, copiaBuchi } from "./foglio.js";
import { creaPiccione } from "./effetti.js";
import { COLORI, conArticolo } from "./squadre.js";
import { ICONE } from "./opzioni.js";

const testo = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const virgola = (n) => String(n).replace(".", ","), elenco = (v) => v.length < 2 ? v.join("") : v.slice(0, -1).join(", ") + " e " + v.at(-1);
const caso = (a, b) => a + Math.random() * (b - a), uno = (v) => v[Math.floor(Math.random() * v.length)], dolce = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const SCINTILLE = 7000, CORIANDOLI = 420, ALTO = 10 * Math.tan(20 * Math.PI / 180); // metà altezza dello schermo alla profondità dei disegni
// la macchia nasce piccola dove cade la goccia, si allarga e poi i rivoli scendono piano, ognuno con la sua velocità
const macchia = () => { const riv = [[-34, 11], [-14, 15], [6, 10], [22, 14], [38, 9]].map(([x, w]) => { const l = caso(38, 105), d = caso(0.15, 0.7), t = caso(1.6, 3.4); return `<path d="M${100 + x + caso(-3, 3)} 46q${caso(-4, 4)} ${l / 2} 0 ${l}" pathLength="1" stroke-width="${w}" style="--d:${d}s;--t:${t}s"/>`; }).join("");
  return `<svg viewBox="0 0 200 190" aria-hidden="true"><g class="rivoli" fill="none" stroke="#dcd9c0" stroke-linecap="round">${riv}</g><g class="chiazza"><g transform="${Math.random() < 0.5 ? "" : "translate(200) scale(-1 1)"}"><path d="M40 42Q36 22 62 24 78 8 100 18 124 6 140 24 166 24 160 44 166 62 140 60 122 72 100 62 76 72 62 60 38 62 40 42Z" fill="#e8e5d2"/><path d="M52 50Q66 40 80 52 98 44 112 56 100 64 84 60 64 66 52 50Z" fill="#c3c08f"/>${Array.from({ length: 7 }, () => `<circle cx="${caso(56, 150)}" cy="${caso(28, 58)}" r="${caso(1.5, 4.5)}" fill="${uno(["#8a8752", "#6f6c3e", "#b4b282"])}"/>`).join("")}<path d="M58 31q12-6 22-3M112 25q12-3 20 3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g></g></svg>`; };

export class Finale {
  constructor({ app, tela, audio, nota, rumore, coo, splat, musica }) {
    Object.assign(this, { musica, app, audio, nota, rumore, coo, splat, attivo: false, t: 0, coda: [], suonano: [] });
    this.div = document.createElement("div"); this.div.id = "finale"; this.div.hidden = true; tela.after(this.div);
    this.vetro = document.createElement("canvas"); this.vetro.id = "vetro"; this.vetro.hidden = true; this.div.after(this.vetro);
    // cielo, fuochi e disegni
    this.scena = new THREE.Scene(); this.cielo = new THREE.Color("#1f1733"); this.scena.background = this.cielo.clone(); this.cam = new THREE.PerspectiveCamera(40, 1, 0.1, 60); this.cam.position.z = 10;
    this.scena.add(new THREE.HemisphereLight("#fff6e6", "#6a5a94", 2.3)); const s = new THREE.DirectionalLight("#ffffff", 1.7); s.position.set(2, 4, 5); this.scena.add(s);
    const st = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) { st[i * 3] = caso(-26, 26); st[i * 3 + 1] = caso(-9, 16); st[i * 3 + 2] = -22; } this.scena.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(st, 3)), new THREE.PointsMaterial({ color: "#cfc3ea", size: 0.07, transparent: true, opacity: 0.6 })));
    this.creaScintille(); this.quadri = new THREE.Group(); this.scena.add(this.quadri);
  }
  // ogni scintilla è una striscia luminosa che si spegne verso la coda, più un punto in testa
  creaScintille() {
    const N = SCINTILLE; this.sc = { p: new Float32Array(N * 3), v: new Float32Array(N * 3), c: new Float32Array(N * 3), eta: new Float32Array(N), vita: new Float32Array(N), peso: new Float32Array(N), aria: new Float32Array(N), coda: new Float32Array(N), brilla: new Uint8Array(N), giro: 0 };
    const gl = this.gl = new THREE.BufferGeometry(); gl.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3)); gl.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const gp = this.gp = new THREE.BufferGeometry(); gp.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); gp.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(0.3, "rgba(255,255,255,.7)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    const base = { vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
    this.linee = new THREE.LineSegments(gl, new THREE.LineBasicMaterial(base)); this.punti = new THREE.Points(gp, new THREE.PointsMaterial({ ...base, size: 0.36, map: new THREE.CanvasTexture(c) }));
    // la stessa striscia ridisegnata appena spostata: i fuochi si vedono bene anche dal divano
    this.linee2 = new THREE.LineSegments(gl, this.linee.material); this.linee2.position.set(0.022, 0.012, 0);
    for (const o of [this.linee, this.linee2, this.punti]) { o.frustumCulled = false; o.renderOrder = -1; this.scena.add(o); } this.razzi = [];
  }
  scintilla(x, y, z, vx, vy, vz, col, vita, peso, aria, coda, brilla) {
    const s = this.sc, i = s.giro = (s.giro + 1) % SCINTILLE, k = i * 3; s.p[k] = x; s.p[k + 1] = y; s.p[k + 2] = z; s.v[k] = vx; s.v[k + 1] = vy; s.v[k + 2] = vz; s.c[k] = col.r; s.c[k + 1] = col.g; s.c[k + 2] = col.b; s.eta[i] = 0; s.vita[i] = vita; s.peso[i] = peso; s.aria[i] = aria; s.coda[i] = coda; s.brilla[i] = brilla ? 1 : 0;
  }
  razzo(forte = 1) {
    const L = 6.55 * this.cam.aspect, x = caso(-L * 0.85, L * 0.85), meta = caso(0.5, 5.2), salita = caso(0.75, 1.1); this.razzi.push({ x, y: -7.5, z: caso(-10, -6), da: x + caso(-1.5, 1.5), meta, t: 0, salita, tipo: uno(["sfera", "sfera", "salice", "anello", "doppia", "stella"]), col: new THREE.Color(Math.random() < 0.55 ? uno(this.tinte) : uno(["#ffd23f", "#fff1dc", "#ff7ec8", "#4fd8ff", "#b6e34a", "#ff5a4a"])), forte });
    if (Math.random() < 0.6) this.fischio(salita, 0.05 * forte);
  }
  scoppia(r) {
    const oro = new THREE.Color("#ffc65a"), bianco = new THREE.Color("#ffffff"), n = { sfera: 260, salice: 230, anello: 130, doppia: 300, stella: 190 }[r.tipo], asse = new THREE.Vector3().randomDirection(), v = new THREE.Vector3(), c = new THREE.Color(), altro = new THREE.Color(uno(this.tinte)), F = caso(4.6, 6.6);
    for (let i = 0; i < n; i++) {
      v.randomDirection(); let f = F * caso(0.86, 1.05), vita = caso(1.3, 2), peso = 1.5, coda = 0.09, brilla = Math.random() < 0.3; c.copy(r.col);
      if (r.tipo === "anello") { v.addScaledVector(asse, -v.dot(asse)).normalize(); f = F; } else if (r.tipo === "salice") { c.copy(oro); f *= 0.72; vita = caso(2.2, 3.1); peso = 1.7; coda = 0.2; brilla = false; }
      else if (r.tipo === "doppia") { if (i % 2) { c.copy(altro); f *= 0.52; } } else if (r.tipo === "stella") { const a = i / n * Math.PI * 2, k = Math.abs(((a * 5 / Math.PI) % 2) - 1); v.set(Math.cos(a), Math.sin(a), 0); f = F * (0.45 + 0.55 * k); }
      this.scintilla(r.x, r.y, r.z, v.x * f, v.y * f, v.z * f, c, vita, peso, 1.5, coda, brilla);
    }
    for (let i = 0; i < 26; i++) { v.randomDirection().multiplyScalar(caso(0.5, 2)); this.scintilla(r.x, r.y, r.z, v.x, v.y, v.z, bianco, 0.35, 0, 2, 0.05, 0); }
    this.luce = Math.min(1, (this.luce || 0) + 0.5 * r.forte); this.tintaLuce = r.col; this.botto(r.forte * caso(0.7, 1), r.tipo === "salice" || Math.random() < 0.3);
  }
  muoviFuochi(dt) {
    for (const r of this.razzi) {
      r.t += dt; const k = Math.min(1, r.t / r.salita), e = 1 - (1 - k) ** 2; r.y = -7.5 + (r.meta + 7.5) * e; const x = r.da + (r.x - r.da) * e;
      if (k < 1) for (let i = 0; i < 2; i++) this.scintilla(x + caso(-0.03, 0.03), r.y, r.z, caso(-0.2, 0.2), caso(-1.4, -0.4), 0, r.brace ??= new THREE.Color("#ffb85a"), caso(0.25, 0.5), 1, 1, 0.08, 1); else { this.scoppia(r); r.fatto = true; }
    }
    this.razzi = this.razzi.filter((r) => !r.fatto);
    const s = this.sc, A = this.gl.attributes.position.array, C = this.gl.attributes.color.array, P = this.gp.attributes.position.array, K = this.gp.attributes.color.array;
    for (let i = 0; i < SCINTILLE; i++) {
      const k = i * 3, l = i * 6; if (s.vita[i] <= 0) continue; s.eta[i] += dt; let a = 1 - s.eta[i] / s.vita[i]; if (a <= 0) { s.vita[i] = 0; for (let j = 0; j < 6; j++) C[l + j] = 0; K[k] = K[k + 1] = K[k + 2] = 0; continue; }
      const fr = Math.exp(-s.aria[i] * dt); s.v[k] *= fr; s.v[k + 1] = s.v[k + 1] * fr - s.peso[i] * dt; s.v[k + 2] *= fr;
      for (let j = 0; j < 3; j++) { s.p[k + j] += s.v[k + j] * dt; A[l + j] = P[k + j] = s.p[k + j]; A[l + 3 + j] = s.p[k + j] - s.v[k + j] * s.coda[i]; }
      a = Math.min(1, a * 1.7); if (s.brilla[i] && s.eta[i] > s.vita[i] * 0.45) a *= Math.random() < 0.45 ? 0.1 : 1.25; const caldo = Math.max(0, 1 - s.eta[i] * 4); // appena esplode è quasi bianca
      for (let j = 0; j < 3; j++) { const q = (s.c[k + j] + (1 - s.c[k + j]) * caldo) * a; C[l + j] = K[k + j] = q; C[l + 3 + j] = 0; }
    }
    for (const g of [this.gl, this.gp]) { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; }
    this.luce = (this.luce || 0) * Math.exp(-dt * 3.5); this.scena.background.copy(this.cielo).lerp(this.sfondo || this.cielo, this.tinge || 0); if (this.tintaLuce) this.scena.background.lerp(this.tintaLuce, this.luce * 0.025);
  }

  // --- davanti a tutto: coriandoli e piccioni, su un secondo vetro trasparente
  creaVetro() {
    if (this.rv) return; this.rv = new THREE.WebGLRenderer({ canvas: this.vetro, antialias: true, alpha: true }); this.sv = new THREE.Scene(); this.sv.add(new THREE.HemisphereLight("#ffffff", "#8a7ab4", 2.4)); const l = new THREE.DirectionalLight("#ffffff", 1.8); l.position.set(-2, 4, 6); this.sv.add(l);
    this.foglietti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), CORIANDOLI); this.foglietti.frustumCulled = false; this.sv.add(this.foglietti); this.fogli = Array(CORIANDOLI).fill(null); this.giroF = 0; this.foglietti.setColorAt(0, new THREE.Color("#fff"));
    this.piccioni = [0, 1, 2].map((i) => { const p = creaPiccione(); p.scale.setScalar(5.2); p.tingi("#ffd23f"); p.sfasa = i * 1.7; this.sv.add(p); return p; });
  }
  coriandolo(x, y, vx, vy) {
    const i = this.giroF = (this.giroF + 1) % CORIANDOLI; this.fogli[i] = { p: new THREE.Vector3(x, y, caso(-1, 1.5)), v: new THREE.Vector3(vx, vy, caso(-0.5, 0.5)), a: new THREE.Vector3().randomDirection(), g: caso(3, 9), o: caso(0, 6), t: 0 };
    this.foglietti.setColorAt(i, new THREE.Color(Math.random() < 0.5 ? uno(this.tinte) : uno(["#ffd23f", "#fff1dc", "#ff7ec8", "#6aa8ff", "#b6e34a"]))); this.foglietti.instanceColor.needsUpdate = true;
  }
  cannonata() { const L = ALTO * this.cam.aspect; for (const s of [-1, 1]) for (let i = 0; i < 62; i++) { const f = caso(5, 13), a = caso(0.85, 1.35); this.coriandolo(s * (L + 0.2), -ALTO - 0.2, -s * Math.cos(a) * f, Math.sin(a) * f); } this.rumore(0.35, 0.5, 900, 120, 0, "lowpass"); this.rumore(0.5, 0.12, 3000, 6000, 0.05); }
  muoviVetro(dt) {
    const m = this.mat ??= new THREE.Matrix4(), q = this.qt ??= new THREE.Quaternion(), u = this.uv ??= new THREE.Vector3(), L = ALTO * this.cam.aspect;
    if (this.pioggia > 0) { this.pioggia -= dt; if (Math.random() < dt * 34) this.coriandolo(caso(-L, L), ALTO + 0.3, caso(-0.4, 0.4), -1); }
    this.fogli.forEach((f, i) => {
      if (f) { f.t += dt; const k = Math.exp(-dt * 1.5); f.v.multiplyScalar(k); f.v.y -= 2.9 * dt; f.p.addScaledVector(f.v, dt); f.p.x += Math.sin(f.t * 2.4 + f.o) * dt * 0.7; if (f.p.y < -ALTO - 0.6 && f.t > 1) this.fogli[i] = f = null; }
      if (f) m.compose(f.p, q.setFromAxisAngle(f.a, f.o + f.t * f.g), u.setScalar(1)); else m.makeScale(0, 0, 0); this.foglietti.setMatrixAt(i, m);
    }); this.foglietti.instanceMatrix.needsUpdate = true;
    this.piccioni.forEach((p) => {
      const w = p.rotta; p.visible = !!w && w.t > 0; if (!w) return; w.t += dt; if (w.t <= 0) return; const x = w.da + w.t * 3.4; p.position.set(x, w.y + Math.sin(w.t * 3 + p.sfasa) * 0.12, 1); p.rotation.set(0, Math.PI / 2 - 0.35, 0.06 * Math.sin(w.t * 3)); const a = Math.sin(this.t * 19 + p.sfasa) * 0.85; p.ali[0].rotation.z = -a; p.ali[1].rotation.z = a;
      if (!w.fatto && x - 0.75 >= w.mira - 0.35) { w.fatto = true; this.sgancia(p, w.su); } if (x > L + 2) p.rotta = null;
    });
  }
  stormo() {
    const ultimi = [...this.div.querySelectorAll(".fila .ultimo")]; if (!ultimi.length) return; const L = ALTO * this.cam.aspect, R = this.div.getBoundingClientRect(); this.coo();
    const quanti = ultimi.map((_, u) => [0, 1, 2].filter((i) => i % ultimi.length === u).length), fatti = ultimi.map(() => 0);
    this.piccioni.forEach((p, i) => { const u = i % ultimi.length, su = ultimi[u], r = su.getBoundingClientRect(), largo = [[], [0.5], [0.28, 0.74], [0.16, 0.5, 0.84]][quanti[u]][fatti[u]++], x = (r.left + r.width * largo - R.left) / R.width; p.rotta = { t: -i * 0.75, da: -L - 1.4, y: -0.55 + (i % 2) * 0.5, mira: (x * 2 - 1) * L + 0.35, su: { el: su, x: largo } }; });
  }
  // la goccia si gonfia sotto la coda, si stacca e cade dritta sul nome
  sgancia(p, su) {
    const R = this.div.getBoundingClientRect(), L = ALTO * this.cam.aspect, y = (1 - (p.position.y - 0.35) / ALTO) / 2 * R.height, r = su.el.getBoundingClientRect(), g = document.createElement("i"), x = r.left - R.left + r.width * su.x, giu = r.top - R.top + r.height * 0.12 - y; g.className = "goccia"; g.style.left = x + "px"; g.style.top = y + "px"; this.div.append(g); this.cade();
    g.animate([{ transform: "translate(-50%,0) scale(.1)", easing: "ease-out" }, { transform: "translate(-50%,1vh) scale(1.1,1)", offset: 0.24, easing: "cubic-bezier(.55,0,.9,.6)" }, { transform: `translate(-50%, calc(${giu}px - 100%)) scale(.82,1.35)` }], { duration: 1150, fill: "forwards" }).onfinish = () => {
      g.remove(); if (!this.attivo) return; const m = document.createElement("div"); m.className = "macchia"; m.style.left = su.x * 100 + "%"; m.innerHTML = macchia(); su.el.append(m); this.splat();
      for (let i = 0; i < 7; i++) { const s = document.createElement("i"); s.className = "goccia schizzo"; s.style.left = x + "px"; s.style.top = giu + y + "px"; this.div.append(s); const a = caso(-1, 1); s.animate([{ transform: "translate(-50%,-50%)" }, { transform: `translate(calc(-50% + ${a * 6}vh), -${caso(3, 8)}vh)`, offset: 0.4, easing: "ease-in" }, { transform: `translate(calc(-50% + ${a * 9}vh), ${caso(2, 6)}vh) scale(.4)` }], { duration: caso(450, 700), easing: "ease-out" }).onfinish = () => s.remove(); }
    };
  }
  cade() { const a = this.audio(); if (!a) return; const t = a.ctx.currentTime + 0.27, o = a.ctx.createOscillator(), g = a.ctx.createGain(); o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(330, t + 0.85); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.1); g.gain.linearRampToValueAtTime(0.0001, t + 0.88); o.connect(g).connect(a.out); o.start(t); o.stop(t + 0.9); }

  // --- suoni
  tampone(dura, scrivi, vol, filtro, quando = 0) {
    const a = this.audio(); if (!a) return; const n = Math.ceil(a.ctx.sampleRate * dura), b = a.ctx.createBuffer(1, n, a.ctx.sampleRate), s = a.ctx.createBufferSource(), g = a.ctx.createGain(); scrivi(b.getChannelData(0), a.ctx.sampleRate); s.buffer = b; g.gain.value = vol; let u = s;
    if (filtro) { const f = a.ctx.createBiquadFilter(); f.type = filtro[0]; f.frequency.value = filtro[1]; f.Q.value = filtro[2] || 0.7; s.connect(f); u = f; } u.connect(g).connect(a.out); s.start(a.ctx.currentTime + quando); this.suonano.push(s); s.onended = () => { this.suonano = this.suonano.filter((x) => x !== s); };
  }
  rullo(T) { this.tampone(T + 0.15, (d, sr) => { let t = 0; while (t < T) { const k = t / T, amp = (0.25 + 0.75 * k * k) * caso(0.75, 1), da = Math.floor(t * sr), n = Math.floor(sr * 0.1); for (let i = 0; i < n && da + i < d.length; i++) d[da + i] += amp * ((Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.022)) * 0.5 + Math.sin(i / sr * 6.283 * 185) * Math.exp(-i / (sr * 0.035)) * 0.45); t += 0.062 - 0.024 * k; } }, 0.55, ["lowpass", 4200]); }
  piatto(vol = 0.35) { this.rumore(1.5, vol, 7000, 2500, 0, "highpass"); this.nota(70, 0, 0.35, 0.8, "sine"); }
  applauso(T = 5) { this.tampone(T, (d, sr) => { for (let c = 0; c < T * 210; c++) { const t = Math.random() * T, env = Math.min(1, t * 2.2) * Math.min(1, (T - t) / 1.8), da = Math.floor(t * sr), n = Math.floor(sr * 0.014), a = env * caso(0.15, 0.6); for (let i = 0; i < n && da + i < d.length; i++) d[da + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (sr * 0.0035)); } }, 0.5, ["bandpass", 1500, 0.6]); }
  ottone(f, quando, dura, vol) {
    const a = this.audio(); if (!a) return; const t = a.ctx.currentTime + quando, g = a.ctx.createGain(), l = a.ctx.createBiquadFilter(); l.type = "lowpass"; l.frequency.setValueAtTime(f * 1.5, t); l.frequency.linearRampToValueAtTime(f * 5, t + 0.05); l.frequency.exponentialRampToValueAtTime(f * 2.2, t + dura);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.025); g.gain.setValueAtTime(vol, t + dura * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + dura); l.connect(g).connect(a.out); for (const d of [-5, 5]) { const o = a.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; o.connect(l); o.start(t); o.stop(t + dura); this.suonano.push(o); }
  }
  fanfara() {
    const N = [[392, 0, 0.13], [392, 0.15, 0.13], [392, 0.3, 0.13], [523, 0.45, 0.42], [494, 0.92, 0.13], [523, 1.07, 0.13], [659, 1.22, 0.42], [587, 1.7, 0.16], [659, 1.88, 0.16], [784, 2.08, 1.5]];
    for (const [f, t, d] of N) { this.ottone(f, t, d, 0.13); this.ottone(f * 0.75, t, d, 0.07); } for (const [f, t, d] of [[131, 0.45, 0.4], [165, 1.22, 0.4], [196, 1.7, 0.3], [131, 2.08, 1.5], [330, 2.08, 1.5], [523, 2.08, 1.5]]) this.ottone(f, t, d, 0.08);
  }
  fischio(T, vol) { const a = this.audio(); if (!a) return; const t = a.ctx.currentTime, o = a.ctx.createOscillator(), g = a.ctx.createGain(); o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(caso(1300, 2100), t + T); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + T * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + T); o.connect(g).connect(a.out); o.start(t); o.stop(t + T); }
  botto(k, crepita) { this.rumore(0.9, 0.55 * k, 420, 60, 0, "lowpass"); this.nota(58, 0, 0.3, 0.45 * k, "sine"); if (crepita) for (let i = 0; i < 12; i++) this.rumore(0.03, 0.12 * k, 5000, 3000, 0.45 + Math.random() * 0.9); }

  // --- regia
  // dati: { squadre: [{nome, plurale, punti, i}], galleria, premi }; salta: subito la festa; festa: chiamata quando si svela il vincitore
  avvia(dati, { salta = false, festa } = {}) {
    this.ferma(); this.creaVetro(); this.misura(); this.attivo = true; this.div.hidden = this.vetro.hidden = false; this.app.classList.add("nelfinale"); this.t = 0; this.dati = dati; this.suFesta = festa; const max = Math.max(...dati.squadre.map((s) => s.punti)), min = Math.min(...dati.squadre.map((s) => s.punti));
    this.primi = dati.squadre.filter((s) => s.punti === max); this.altri = dati.squadre.filter((s) => s.punti < max).sort((a, b) => a.punti - b.punti); this.min = min < max ? min : -1; this.tinte = this.primi.map((s) => COLORI[s.i]); this.sfondo = new THREE.Color("#2b2049"); this.tinge = 0; this.ritmo = 0; this.prossimo = 0; this.pioggia = 0;
    if (salta) return this.festa(); const posto = (s) => 1 + dati.squadre.filter((x) => x.punti > s.punti).length;
    this.div.dataset.atto = "conta"; this.div.innerHTML = `<div class="conta-f"><small>Fine partita</small><h2>E adesso, la classifica…</h2><ol>${[...this.altri].reverse().map((s) => `<li data-s="${s.i}" style="--c:${COLORI[s.i]}"><em>${posto(s)}°</em><span>?</span><b></b></li>`).join("")}</ol></div>`;
    const ol = this.div.querySelector("ol"); for (const s of this.primi) ol.insertAdjacentHTML("afterbegin", `<li class="primo"><em>1°</em><span>?</span><b></b></li>`);
    let T = 1.5; for (const s of this.altri) { this.poi(T, () => { this.rullo(1.3); ol.querySelector(`[data-s="${s.i}"]`).classList.add("trema"); }); this.poi(T + 1.35, () => { const li = ol.querySelector(`[data-s="${s.i}"]`); li.className = "svelata"; li.querySelector("span").textContent = s.nome; li.querySelector("b").textContent = s.punti; this.piatto(0.2); }); T += 2.3; }
    this.poi(T + 0.1, () => { this.div.querySelector("h2").textContent = this.primi.length > 1 ? "E al primo posto…" : this.primi[0].plurale ? "E i vincitori sono…" : "E vince…"; ol.querySelectorAll(".primo").forEach((x) => x.classList.add("trema")); this.rullo(2.7); }); this.poi(T + 2.9, () => this.festa());
  }
  poi(t, f) { this.coda.push({ t, f }); }
  festa() {
    this.coda = []; const t = this.t, S = this.dati.squadre, pari = this.primi.length > 1; this.suFesta?.(); this.ritmo = 1; this.pioggia = 12; this.prossimo = 0.25;
    const nome = pari ? elenco(this.primi.map((s) => s.nome)) : conArticolo(this.primi[0]) + "!", sopra = pari ? "Pareggio! Vincono in " + (this.primi.length === 2 ? "due" : this.primi.length === 3 ? "tre" : "quattro") : this.primi[0].plurale ? "Vincono" : "Vince";
    const fila = [...S].sort((a, b) => b.punti - a.punti).map((s) => `<li class="${s.punti === this.min ? "ultimo" : ""}" style="--c:${COLORI[s.i]}"><em>${1 + S.filter((x) => x.punti > s.punti).length}°</em><span>${testo(s.nome)}</span><b>${s.punti}</b></li>`).join("");
    this.div.dataset.atto = "festa"; this.div.innerHTML = `<div class="flash"></div><header><small>${sopra}</small><h1 style="--c:${COLORI[this.primi[0].i]};--n:${Math.max(6, nome.length)}">${pari ? elenco(this.primi.map((s) => `<span style="color:${COLORI[s.i]}">${testo(s.nome)}</span>`)) : testo(nome)}</h1></header><section class="mezzo" aria-live="polite"></section><ol class="fila" style="--l:${S.reduce((a, s) => a + s.nome.length + 7, 0)}">${fila}</ol>`;
    this.piatto(0.5); if (!this.musica?.()) this.fanfara(); /* con la musica la fanfara stonerebbe */ this.poi(t + 0.4, () => this.applauso(6)); for (const q of [0, 0.4, 1, 2.1]) this.poi(t + q, () => this.cannonata());
    let T = t + 5; if (this.min >= 0) { this.poi(T, () => this.stormo()); T += 8; } else T += 3;
    for (const p of this.dati.premi) { this.poi(T, () => this.premio(p)); T += 4; } this.poi(T, () => this.apriGalleria());
  }
  // --- mezzanotte: fine è l'istante in cui scatta il nuovo anno
  capodanno(anno, fine, festa) {
    this.ferma(); this.creaVetro(); this.misura(); this.attivo = true; this.div.hidden = this.vetro.hidden = false; this.app.classList.add("nelfinale"); this.t = 0; this.tinte = [...COLORI, "#ffd23f"]; this.sfondo = new THREE.Color("#2b2049"); this.tinge = 0; this.ritmo = 0; this.prossimo = 0; this.pioggia = 0; this.conto = { anno, fine, ultimo: -1, festa }; this.div.dataset.atto = "capodanno"; this.div.innerHTML = `<div class="mezzanotte"><small></small><strong></strong></div>`;
  }
  contaAllaRovescia() {
    const c = this.conto, s = Math.max(0, Math.ceil((c.fine - Date.now()) / 1000)); if (s === c.ultimo) return; c.ultimo = s; if (!s) return this.auguri(c); const forte = s <= 10, m = this.div.querySelector(".mezzanotte");
    m.querySelector("small").textContent = forte ? "Tutti insieme!" : "Quasi mezzanotte!"; const b = m.querySelector("strong"); b.textContent = forte ? s : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; b.className = forte ? "forte" : ""; b.style.color = forte ? this.tinte[s % this.tinte.length] : "";
    if (forte) { b.animate([{ transform: "scale(1.7)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: 0.3 }, { transform: "scale(.92)", opacity: 1 }], { duration: 950, easing: "cubic-bezier(.2,1.4,.4,1)" }); this.nota(s <= 3 ? 880 : 587, 0, 0.35, 0.22); this.nota(82, 0, 0.3, 0.8, "sine"); if (s === 3) this.rullo(3); } else if (s % 10 === 0) this.nota(660, 0, 0.4, 0.12);
  }
  auguri(c) {
    this.conto = null; const t = this.t; c.festa?.(); this.ritmo = 2; this.prossimo = 0; this.pioggia = 45; this.div.innerHTML = `<div class="flash"></div><div class="mezzanotte"><small>Buon</small><strong class="anno">${c.anno}!</strong></div>`; for (let i = 0; i < 6; i++) this.razzo(0.7);
    this.piatto(0.5); this.fanfara(); this.poi(t + 0.4, () => this.applauso(8)); for (const q of [0, 0.5, 1.2, 2.4, 6, 12, 20, 30]) this.poi(t + q, () => this.cannonata()); for (let q = 3.8, i = 0; i < 12; i++, q += 0.7) this.poi(t + q, () => { for (const [f, v] of [[523, 0.16], [1046, 0.08], [1570, 0.05]]) this.nota(f, 0, 1.6, v, "sine"); }); // dodici rintocchi
    this.poi(t + 45, () => { this.ritmo = 0.7; this.pioggia = 100; });
  }
  mezzo(html) { const m = this.div.querySelector(".mezzo"); m.innerHTML = html; }
  premio(p) { this.ritmo = 0.4; this.div.dataset.atto = "premi"; this.mezzo(`<div class="premio" style="--c:${COLORI[p.i]}"><i>${ICONE[p.icona] || ICONE.moneta}</i><small>${testo(p.titolo)}</small><strong>${testo(p.chi)}</strong><p>${testo(p.come)}</p></div>`); [523, 659, 784, 1047].forEach((f, i) => this.nota(f, i * 0.07, 0.3, 0.12)); this.rumore(0.8, 0.1, 5000, 8000, 0.05, "highpass"); }

  // --- galleria
  apriGalleria() {
    this.quadriVivi = this.dati.galleria.filter((g) => g.tratti?.length).map((g) => {
      const gr = new THREE.Group(), dentro = new THREE.Group(), box = new THREE.Box3(), tt = g.tratti.map((d) => { const t = creaTratto(d); for (let i = 0; i + 2 < d.p.length; i += 3) t.aggiungi(d.p[i] / 1e4, d.p[i + 1] / 1e4, d.p[i + 2] / 1e4); t.aggiorna(); for (const p of t.punti) box.expandByPoint(p); dentro.add(t.mesh); return { t, n: t.geo.drawRange.count }; });
      if (g.foglio) { const b = copiaBuchi(g.foglio), f = new Foglio(dentro, b); f.mostra(true); f.scatola(box); for (const { t } of tt) t.vesti?.(b); } // il disegno su carta si porta dietro il suo foglio, con i buchi
      const c = box.getCenter(new THREE.Vector3()), R = Math.max(0.05, box.getSize(new THREE.Vector3()).length() / 2); dentro.position.copy(c).negate(); const giro = new THREE.Group(); giro.rotation.y = -(g.base || 0); giro.add(dentro); gr.add(giro); gr.scale.setScalar(1.95 / R); this.quadri.add(gr); return { g, gr, tt, tot: tt.reduce((a, x) => a + x.n, 0), giro, lavoro: stendi(tt.map((x) => x.t)) };
    });
    if (!this.quadriVivi.length) { this.ritmo = 0.4; this.div.dataset.atto = "festa"; this.mezzo(""); this.poi(this.t + 14, () => { this.cannonata(); this.pioggia = 6; this.poi(this.t + 14, () => this.apriGalleria()); }); return; }
    this.ritmo = 0.22; this.div.dataset.atto = "galleria"; this.ora = -1; this.posto = 0; this.quadroNuovo();
  }
  quadroNuovo() {
    this.ora++; const n = this.quadriVivi.length; if (this.ora && this.ora % n === 0) { this.cannonata(); this.pioggia = 5; for (let i = 0; i < 4; i++) this.razzo(0.4); } const x = this.quadriVivi[this.ora % n], g = x.g, s = this.dati.squadre.find((q) => q.i === g.sq); this.daQuadro = this.t; x.disegna = 0;
    this.mezzo(`<div class="targa" style="--c:${COLORI[g.sq]}"><strong>${testo(g.parola ?? "…")}</strong><p><b>${testo(s?.nome)}</b>${g.ok ? `, indovinata in ${g.tempo} second${g.tempo === 1 ? "o" : "i"}` : ": " + uno(["nessuno l'ha capita", "capolavoro incompreso", "non pervenuta"])}</p></div>`); this.rumore(0.35, 0.06, 900, 2600); this.poi(this.t + 6, () => this.quadroNuovo());
  }
  muoviGalleria(dt) {
    if (this.div.dataset.atto !== "galleria" || !this.quadriVivi) return; const n = this.quadriVivi.length; this.posto += (this.ora - this.posto) * (1 - Math.exp(-dt * 4)); const eta = this.t - this.daQuadro;
    { const x = [this.quadriVivi[this.ora % n], ...this.quadriVivi].find((x) => x.lavoro), fine = performance.now() + 4; while (x?.lavoro && performance.now() < fine) if (x.lavoro.next().done) x.lavoro = null; } // i tratti lisciati restano lisci anche qui: si preparano un po' alla volta
    this.quadriVivi.forEach((x, i) => {
      let o = ((i - this.posto) % n + n) % n; if (o > n / 2) o -= n; const v = Math.abs(o); x.gr.visible = v < 1.9; x.gr.position.set(o * 5.4, 0.35, -3.4 * Math.min(1, v)); const qui = i === this.ora % n; x.gr.rotation.y = qui ? 0.75 * Math.sin(eta * 0.95) * dolce(eta / 2.6) : x.gr.rotation.y * Math.exp(-dt * 2);
      let resta = x.tot * (qui ? dolce(eta / 2.6) : 1); for (const { t, n: q } of x.tt) { const k = Math.min(q, Math.max(0, resta)); t.geo.setDrawRange(0, Math.floor(k / 6) * 6); resta -= q; }
    });
  }
  misura() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.rv) { this.rv.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.rv.setSize(w, h, false); } }
  aggiorna(dt, render) {
    this.t += dt; for (const c of this.coda.filter((x) => x.t <= this.t).sort((a, b) => a.t - b.t)) if (this.coda.includes(c)) { this.coda = this.coda.filter((x) => x !== c); c.f(); }
    if (this.conto) this.contaAllaRovescia(); if (!this.attivo) return; this.tinge += ((this.ritmo ? this.ritmo > 0.5 ? 1 : 0.55 : 0) - this.tinge) * (1 - Math.exp(-dt * 2));
    if (this.ritmo) { this.prossimo -= dt; if (this.prossimo <= 0) { this.razzo(this.ritmo > 0.5 ? 0.6 : this.ritmo); if (this.ritmo > 0.5 && Math.random() < 0.4) this.razzo(0.45); this.prossimo = caso(0.35, 0.75) / this.ritmo; } }
    this.muoviFuochi(dt); this.muoviGalleria(dt); this.muoviVetro(dt); render.render(this.scena, this.cam); this.rv.render(this.sv, this.cam);
  }
  ferma() {
    this.attivo = false; this.conto = null; this.coda = []; for (const s of this.suonano) try { s.stop(); } catch {} this.suonano = []; this.div.hidden = this.vetro.hidden = true; this.div.innerHTML = ""; this.app.classList.remove("nelfinale"); this.razzi = []; this.sc.vita.fill(0); this.gl.attributes.color.array.fill(0); this.gp.attributes.color.array.fill(0); this.luce = 0;
    for (const x of this.quadriVivi || []) for (const { t } of x.tt) t.geo.dispose(); this.quadri.clear(); this.quadriVivi = null; if (this.fogli) this.fogli.fill(null); for (const p of this.piccioni || []) p.rotta = null;
  }
}

// I premi speciali escono da soli da quello che è successo in partita; se manca il materiale, il premio salta
export function calcolaPremi(galleria, lanci, squadre) {
  const premi = [], nome = (i) => squadre.find((s) => s.i === i)?.nome ?? "", metri = (g) => (g.tratti || []).reduce((a, d) => { for (let i = 3; i + 2 < d.p.length; i += 3) a += Math.hypot(d.p[i] - d.p[i - 3], d.p[i + 1] - d.p[i - 2], d.p[i + 2] - d.p[i - 1]) / 1e4; return a; }, 0);
  const prese = galleria.filter((g) => g.ok && g.parola).sort((a, b) => a.tempo - b.tempo), perse = galleria.filter((g) => !g.ok && g.parola && metri(g) > 0.5).sort((a, b) => metri(b) - metri(a)), lunghi = galleria.filter((g) => g.parola && metri(g) > 1).sort((a, b) => metri(b) - metri(a));
  if (prese.length > 1) premi.push({ icona: "fulmine", titolo: "Parola più veloce", chi: `«${prese[0].parola}»`, come: `${nome(prese[0].sq)}, in ${prese[0].tempo} second${prese[0].tempo === 1 ? "o" : "i"}`, i: prese[0].sq });
  const per = Object.values(lanci.chi || {}).sort((a, b) => b.n - a.n)[0]; if (per && per.n > 1) premi.push({ icona: "piccione", titolo: "Più cancheri lanciati", chi: per.nome, come: `${nome(per.sq)}, ${per.n} cancheri`, i: per.sq });
  const su = Object.entries(lanci.su || {}).map(([i, n]) => ({ i: +i, n })).sort((a, b) => b.n - a.n)[0]; if (su && su.n > 1) premi.push({ icona: "incendio", titolo: "Bersaglio preferito", chi: nome(su.i), come: `Ha subìto ${su.n} cancheri`, i: su.i });
  if (lunghi.length > 1) premi.push({ icona: "colore", titolo: "Pennello infinito", chi: `«${lunghi[0].parola}»`, come: `${nome(lunghi[0].sq)}, ${virgola(metri(lunghi[0]).toFixed(1))} metri di tratto`, i: lunghi[0].sq });
  if (perse.length) premi.push({ icona: "fuga", titolo: "Il grande incompreso", chi: `«${perse[0].parola}»`, come: `${nome(perse[0].sq)}: tanta fatica, zero punti`, i: perse[0].sq });
  return premi;
}

// Dati finti per l'anteprima dalle impostazioni
export function esempio() {
  const tratto = (c, w, punti, chiuso) => { const v = chiuso ? [...punti, punti[0]] : punti, p = []; let d = 0; v.forEach((q, i) => { const a = v[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1], (q[2] || 0) - (a[2] || 0)) / 0.012)) : 1; for (let k = 1; k <= n; k++) { const t = k / n; d++; p.push(...[0, 1, 2].map((j) => Math.round(((a[j] || 0) + ((q[j] || 0) - (a[j] || 0)) * t + Math.sin(d * 1.3 + j) * 0.0008) * 1e4))); } }); return { t: "s", id: "e" + Math.random().toString(36).slice(2), g: "g" + Math.random(), c, w, p }; };
  const arco = (x, y, rx, ry, da = 0, a = 6.283, z = 0, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const t = da + (a - da) * i / n; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry, z]; });
  const gatto = [tratto("#ff9a3c", 0.009, arco(0, 0.1, 0.13, 0.11)), tratto("#ff9a3c", 0.009, [[-0.11, 0.16], [-0.12, 0.28], [-0.04, 0.2]]), tratto("#ff9a3c", 0.009, [[0.04, 0.2], [0.12, 0.28], [0.11, 0.16]]), tratto("#3fce6a", 0.009, arco(-0.05, 0.12, 0.018, 0.022, 0, 6.283, 0.02, 10)), tratto("#3fce6a", 0.009, arco(0.05, 0.12, 0.018, 0.022, 0, 6.283, 0.02, 10)), tratto("#ff7ec8", 0.009, [[-0.012, 0.085, 0.03], [0.012, 0.085, 0.03], [0, 0.07, 0.03], [-0.012, 0.085, 0.03]]), tratto("#ffffff", 0.004, [[-0.06, 0.08, 0.03], [-0.2, 0.1, 0.05]]), tratto("#ffffff", 0.004, [[-0.06, 0.065, 0.03], [-0.2, 0.05, 0.05]]), tratto("#ffffff", 0.004, [[0.06, 0.08, 0.03], [0.2, 0.1, 0.05]]), tratto("#ffffff", 0.004, [[0.06, 0.065, 0.03], [0.2, 0.05, 0.05]]), tratto("#ff9a3c", 0.02, arco(0, -0.13, 0.12, 0.13, 2, 7.5, -0.02)), tratto("#ff9a3c", 0.009, [[0.11, -0.2, -0.03], [0.2, -0.2, -0.08], [0.25, -0.1, -0.12], [0.21, 0, -0.14], [0.26, 0.05, -0.14]])];
  const albero = [tratto("#9a6238", 0.02, [[0, -0.27], [0, -0.18]]), tratto("#3fce6a", 0.02, Array.from({ length: 90 }, (_, i) => { const k = i / 89, r = 0.2 * (1 - k) + 0.01, a = k * 34; return [Math.cos(a) * r, -0.17 + k * 0.4, Math.sin(a) * r]; })), tratto("#ffd23f", 0.009, Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.024 : 0.055; return [Math.cos(a) * r, 0.28 + Math.sin(a) * r]; })), ...[["#f0413e", 0.13, -0.1, 1], ["#4fd8ff", 0.1, -0.02, 2.6], ["#ff7ec8", 0.12, -0.08, 4.2], ["#ffd23f", 0.07, 0.07, 5.4], ["#f0413e", 0.06, 0.1, 0.6]].map(([c, r, y, a]) => tratto(c, 0.02, [[Math.cos(a) * r * 1.35, y, Math.sin(a) * r * 1.35], [Math.cos(a) * r * 1.35 + 0.004, y, Math.sin(a) * r * 1.35]]))];
  const q = (z) => [[-0.15, -0.2, z], [0.15, -0.2, z], [0.15, 0.05, z], [-0.15, 0.05, z]], casa = [tratto("#fff1dc", 0.009, q(0.1), true), tratto("#fff1dc", 0.009, q(-0.1), true), ...q(0).map(([x, y]) => tratto("#fff1dc", 0.009, [[x, y, 0.1], [x, y, -0.1]])), tratto("#f0413e", 0.02, [[-0.19, 0.05, 0.1], [0, 0.23, 0.1], [0.19, 0.05, 0.1]]), tratto("#f0413e", 0.02, [[-0.19, 0.05, -0.1], [0, 0.23, -0.1], [0.19, 0.05, -0.1]]), tratto("#f0413e", 0.02, [[0, 0.23, 0.1], [0, 0.23, -0.1]]), tratto("#9a6238", 0.009, [[-0.04, -0.2, 0.1], [-0.04, -0.07, 0.1], [0.04, -0.07, 0.1], [0.04, -0.2, 0.1]]), tratto("#cfc3ea", 0.009, Array.from({ length: 30 }, (_, i) => [0.1 + Math.sin(i * 0.5) * 0.02 + i * 0.003, 0.18 + i * 0.006, 0]))];
  const vulcano = [tratto("#9a6238", 0.02, [[-0.28, -0.2], [-0.08, 0.08], [0.08, 0.08], [0.28, -0.2]]), tratto("#9a6238", 0.009, arco(0, -0.2, 0.28, 0.05, 0, 6.283).map(([x, y]) => [x, -0.2, (y + 0.2) * 5])), ...[-0.05, 0.01, 0.06].map((x, i) => tratto(["#f0413e", "#ff9a3c", "#ffd23f"][i], 0.02, [[x, 0.08, 0.02], [x * 1.7, -0.02 - i * 0.03, 0.08], [x * 2.1, -0.12, 0.14]])), ...[-1, 0, 1].map((k) => tratto(["#ffd23f", "#f0413e", "#ff9a3c"][k + 1], 0.009, Array.from({ length: 16 }, (_, i) => [k * i * 0.011, 0.1 + 0.2 * Math.sin(i / 15 * 2.1), k * 0.03])))];
  const giraffa = [tratto("#ffd23f", 0.009, [[-0.16, -0.05], [-0.02, 0.0], [0.05, 0.02], [0.13, 0.27], [0.2, 0.25], [0.19, 0.2], [0.13, 0.2], [0.09, -0.06], [-0.12, -0.1], [-0.17, -0.04]]), ...[[-0.14, -0.02], [-0.08, 0.03], [0.02, 0.03], [0.07, -0.02]].map(([x, z]) => tratto("#ffd23f", 0.009, [[x, -0.08, z], [x + 0.02, -0.17, z], [x - 0.015, -0.27, z]])), tratto("#9a6238", 0.02, [[-0.08, -0.04, 0.02], [-0.06, -0.05, 0.02]]), tratto("#9a6238", 0.02, [[0.08, 0.08, 0.02], [0.09, 0.1, 0.02]]), tratto("#0d0a14", 0.009, [[0.15, 0.24, 0.02], [0.152, 0.24, 0.02]])];
  const squadre = [{ nome: "Panda", plurale: true, punti: 11, i: 0 }, { nome: "Unicorni", plurale: true, punti: 16, i: 1 }, { nome: "Bradipi", plurale: true, punti: 5, i: 2 }];
  const galleria = [{ sq: 1, ok: true, tempo: 9, parola: "gatto", tratti: gatto }, { sq: 0, ok: true, tempo: 31, parola: "albero di Natale", tratti: albero }, { sq: 2, ok: false, tempo: 60, parola: "giraffa", tratti: giraffa }, { sq: 1, ok: true, tempo: 22, parola: "vulcano", tratti: vulcano }, { sq: 0, ok: true, tempo: 17, parola: "casa", tratti: casa }];
  return { squadre, galleria, premi: calcolaPremi(galleria, { chi: { a: { nome: "Gigi", sq: 0, n: 7 }, b: { nome: "Marta", sq: 1, n: 4 } }, su: { 2: 6, 0: 3 } }, squadre) };
}
