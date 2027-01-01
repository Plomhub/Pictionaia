// La modalità su foglio: la carta, i pastelli, la fava, il guano, il vento e i buchi delle bruciature. Usato da visore, TV e finale.
// Il foglio sta nel gruppo del disegno: le coordinate sono in metri dal suo centro, con z = 0 sulla carta e z positivo verso chi disegna.
import * as THREE from "./three.min.js";
export const LARGO = 1, ALTO = 0.7, NERO = 11;
export const LISCIO = { value: 0 }, TEMPO = { value: 0 }; // quanto si è lisciato e quanto si è sciolto: li muove tratti.js
const VENTO = { value: 0 }, ORA = { value: 0 }, MASSIMI = 12, MAX = 300, TESSERA = 0.32;
const vuote = () => ({ uB: { value: Array.from({ length: MASSIMI }, () => new THREE.Vector3()) }, uN: { value: 0 } }), VIVE = vuote(); // i buchi del foglio in gioco: x, y, raggio
const dolce = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// la grana della carta si calcola una volta sola e diventa una figura: nel visore costa molto meno che rifarla a ogni punto
let trama;
function grana() {
  if (trama) return trama; const N = 512, d = new Uint8Array(N * N * 4); let s = 7; const caso = () => (s = s * 16807 % 2147483647) / 2147483647;
  const rete = (nx, ny = nx) => { const v = Float32Array.from({ length: nx * ny }, caso), ax = [], ay = []; for (const [n, l] of [[nx, ax], [ny, ay]]) for (let i = 0; i < N; i++) { const x = i / N * n, k = Math.floor(x), f = x - k; l.push(k, (k + 1) % n, f * f * (3 - 2 * f)); }
    return (x, y) => { const a = ax[x * 3], b = ax[x * 3 + 1], f = ax[x * 3 + 2], c = ay[y * 3] * nx, e = ay[y * 3 + 1] * nx, g = ay[y * 3 + 2], p = v[c + a] + (v[c + b] - v[c + a]) * f, q = v[e + a] + (v[e + b] - v[e + a]) * f; return p + (q - p) * g; }; };
  const r = [[rete(106), 0.5], [rete(224), 0.3], [rete(51), 0.2]], g = [[rete(9, 134), 0.5], [rete(125, 8), 0.5]], b = [[rete(5), 0.67], [rete(19), 0.23], [rete(60), 0.1]], a = [[rete(24), 1]];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++) for (const l of [r, g, b, a]) { let t = 0; for (const [f, k] of l) t += f(x, y) * k; d[i++] = t * 255; }
  trama = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); trama.wrapS = trama.wrapT = THREE.RepeatWrapping; trama.magFilter = THREE.LinearFilter; trama.minFilter = THREE.LinearMipmapLinearFilter; trama.generateMipmaps = true; trama.anisotropy = 4; trama.needsUpdate = true; return trama;
}
const PIEGA = `uniform float uV; uniform float uA; float piega(vec2 q){ return uV * (0.075 * sin(6.2 * (q.x * 0.88 + q.y * 0.48) - uA * 7.0) + 0.035 * sin(q.y * 7.0 - uA * 5.0) + 0.2 * q.x * q.x * sin(uA * 1.3)); }\n`;
// distanza dal bordo del buco più vicino: negativa dentro
const BUCHI = `uniform sampler2D uT; uniform vec3 uB[${MASSIMI}]; uniform int uN; float buchi(vec2 q){ float d = 9.0; if (uN == 0) return d; float n = 0.76 + 0.54 * texture2D(uT, q / ${TESSERA}).b; for (int i = 0; i < ${MASSIMI}; i++) { if (i >= uN) break; d = min(d, length(q - uB[i].xy) - uB[i].z * n); } return d; }\n`;
const COMUNI = (b) => ({ uT: { value: grana() }, uV: VENTO, uA: ORA, uB: b.uB, uN: b.uN });
const carta = (b) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: COMUNI(b),
  vertexShader: PIEGA + `varying vec2 vQ; varying float vL; void main(){ vQ = position.xy; float z = piega(vQ); vec3 n = normalize(vec3(z - piega(vQ + vec2(0.01, 0.0)), z - piega(vQ + vec2(0.0, 0.01)), 0.01)); vL = 0.8 + 0.2 * n.z + 0.22 * n.x + 0.18 * n.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, z, 1.0); }`,
  fragmentShader: BUCHI + `varying vec2 vQ; varying float vL; void main(){ float d = buchi(vQ); if (d < 0.0) discard; vec4 g = texture2D(uT, vQ / ${TESSERA}); float a = g.r;
    vec3 c = vec3(0.985, 0.945, 0.862) * (0.93 + 0.085 * a + 0.035 * g.g); vec2 b = vec2(${LARGO / 2}, ${ALTO / 2}) - abs(vQ); c *= 0.94 + 0.06 * smoothstep(0.0, 0.02, min(b.x, b.y));
    if (d < 0.09) { c = mix(vec3(0.80, 0.56, 0.30) * (0.8 + 0.3 * a), c, smoothstep(0.006, 0.055, d + 0.03 * (a - 0.5))); c = mix(vec3(0.11, 0.07, 0.06) * (0.7 + 0.6 * a), c, smoothstep(0.006, 0.019, d + 0.01 * (a - 0.5))); c = mix(vec3(1.0, 0.55, 0.14), c, max(smoothstep(0.0012, 0.0035, d), step(0.5, g.a))); } // carta ingiallita, orlo nero e qualche filo di brace
    gl_FragColor = vec4(pow(c * min(vL, 1.06), vec3(2.2)), 1.0);
    #include <colorspace_fragment>
  }` });
// --- i pastelli: un nastro piatto che prende la grana della carta ---
const mazzo = new Map();
function pastello(c, tipo = "", b = VIVE) { // tipo: "" con la grana, "passa" mentre si liscia, "liscio", "sciolto" quando arriva l'acqua
  const k = c + tipo; let m = mazzo.get(b); if (!m) mazzo.set(b, m = new Map()); if (m.has(k)) return m.get(k); const sciolto = tipo === "sciolto";
  const x = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...COMUNI(sciolto ? vuote() : b), uC: { value: new THREE.Color(c) }, uL: tipo === "passa" ? LISCIO : { value: tipo === "liscio" ? 1 : 0 }, uS: sciolto ? TEMPO : { value: 0 } },
    vertexShader: PIEGA + `attribute vec2 k; uniform float uS; varying vec2 vQ; varying vec2 vK; void main(){ vQ = position.xy; vK = k; vec3 p = vec3(vQ, piega(vQ) + 0.0016);
      if (uS > 0.0) { float g = pow(max(0.0, sin(vQ.x * 70.0 + vQ.y * 3.0)), 3.0); p += vec3((0.05 * sin(vQ.y * 5.0 + 1.0) + 0.24 * vQ.x) * uS, -(0.05 + 0.5 * g) * uS * uS + 0.02 * sin(vQ.x * 9.0) * uS, 0.10 * uS + 0.35 * uS * uS); } // si stacca dalla carta, cola e vola via
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: BUCHI + `uniform vec3 uC; uniform float uL; uniform float uS; varying vec2 vQ; varying vec2 vK; void main(){ float d = buchi(vQ); if (d < 0.004) discard; float a = texture2D(uT, vQ / ${TESSERA}).r, e = abs(vK.y), st = texture2D(uT, vec2(vK.x * 1.04, vK.y * 0.29)).a;
      float s = mix(0.30, 0.20, uL) + 0.10 * (1.0 - st) + 0.55 * smoothstep(0.62, 1.02, e + 0.18 * (texture2D(uT, vQ * 10.8).a - 0.5)), cop = smoothstep(s - 0.10, s + 0.10, a); cop = mix(cop, smoothstep(1.0, 0.72, e), uL * 0.9);
      vec3 c = uC * mix(0.86 + 0.30 * a * st, 1.0, uL * 0.8) + 0.03 * (1.0 - a); c = mix(vec3(0.05, 0.03, 0.025), c, smoothstep(0.006, 0.035, d)); gl_FragColor = vec4(c, cop * 0.94 * (1.0 - smoothstep(0.55, 1.0, uS)));
      #include <colorspace_fragment>
    }` });
  m.set(k, x); return x;
}
const T = new THREE.Vector2(), A = new THREE.Vector2(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3(), D = new THREE.Vector3();
const TAPPO = [1, 0.95, 0.8, 0.5];
// stessa forma esterna di Tratto (tratti.js), ma piatto: così gomma, colore, TV e finale non si accorgono della differenza
export class Pastello {
  constructor({ id, g, c, w, k = 0, v = 0, o = 0 }) {
    Object.assign(this, { id, g, c, w, piano: true, punti: [], morbidi: [], arco: [0], ritmo: [v], inizio: o, lungo: 0, sporco: false, steso: true, passa: 0, volta: 0, buchi: VIVE, posti: 0 });
    this.segue = !!(k & 1); this.prosegue = !!(k & 2); this.liscio = !!(k & 4); this.geo = new THREE.BufferGeometry(); this.allarga(64);
    this.mesh = new THREE.Mesh(this.geo, pastello(c, this.liscio ? "liscio" : "")); this.mesh.frustumCulled = false;
  }
  allarga(n) { // ogni sezione ha 4 punti e 3 riquadri
    const ix = new Uint16Array((n - 1) * 18); for (let i = 0, q = 0; i < n - 1; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; for (const b of [a, a + 1, a + 4, a + 1, a + 5, a + 4]) ix[q++] = b; }
    if (this.posti) this.geo.dispose(); this.posti = n; this.pos = new Float32Array(n * 12); this.ka = new Float32Array(n * 8);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute("k", new THREE.BufferAttribute(this.ka, 2)); this.geo.setIndex(new THREE.BufferAttribute(ix, 1));
  }
  vesti(b) { this.buchi = b; this.mesh.material = pastello(this.c, this.liscio ? "liscio" : "", b); } // nel finale ogni foglio ha i suoi buchi
  aggiungi(x, y) { if (this.punti.length < MAX) { this.punti.push(new THREE.Vector3(x, y, 0)); this.sporco = true; } }
  aggiorna() {
    if (!this.sporco) return; this.sporco = false; const p = this.punti, n = p.length, q = this.morbidi, w = this.w; if (!n) return; this.volta++;
    for (let i = 0; i < n; i++) { const v = q[i] ??= new THREE.Vector3(), m = Math.min(i, n - 1 - i, 2); // toglie il tremolio della mano
      if (!m) v.copy(p[i]); else if (m === 1) v.copy(p[i]).multiplyScalar(0.5).addScaledVector(p[i - 1], 0.25).addScaledVector(p[i + 1], 0.25); else v.copy(p[i]).multiplyScalar(0.375).addScaledVector(p[i - 1], 0.25).addScaledVector(p[i + 1], 0.25).addScaledVector(p[i - 2], 0.0625).addScaledVector(p[i + 2], 0.0625);
      if (i) { this.arco[i] = this.arco[i - 1] + v.distanceTo(q[i - 1]); this.ritmo[i] = this.arco[i] - this.arco[i - 1]; } }
    this.lungo = this.arco[n - 1]; let serve = 8; for (let i = 1; i < n; i++) serve += this.tagli(i); serve++; if (serve > this.posti) this.allarga(Math.max(serve, Math.min(this.posti * 2, MAX * 5)));
    let k = 0; const sez = (x, y, r, s) => { for (let j = 0; j < 4; j++) { const l = (j - 1.5) / 1.5, a = k * 12 + j * 3, b = k * 8 + j * 2; this.pos[a] = x - T.y * l * r; this.pos[a + 1] = y + T.x * l * r; this.ka[b] = s + this.inizio; this.ka[b + 1] = l; } k++; };
    const verso = (i, v) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)]; v.set(b.x - a.x, b.y - a.y); const l = v.length(); return l > 1e-6 ? v.divideScalar(l) : v.set(1, 0); }, largo = (s) => w * (0.95 + 0.08 * Math.sin((s + this.inizio) * 60 + w * 900));
    verso(0, T); if (!this.segue) for (const c of TAPPO) sez(q[0].x - T.x * w * c, q[0].y - T.y * w * c, w * Math.sqrt(1 - c * c), -w * c); sez(q[0].x, q[0].y, largo(0), 0);
    for (let i = 1; i < n; i++) { // curva senza spigoli tra un punto e l'altro
      const a = q[i - 1], b = q[i], h = this.arco[i] - this.arco[i - 1], t = this.tagli(i), m0 = verso(i - 1, new THREE.Vector2()), m1 = verso(i, new THREE.Vector2());
      for (let c = 1; c <= t; c++) { const u = c / t, u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = (u3 - 2 * u2 + u) * h, h2 = 3 * u2 - 2 * u3, h3 = (u3 - u2) * h; A.copy(m0).lerp(m1, u); if (A.lengthSq() > 1e-6) T.copy(A).normalize(); const s = this.arco[i - 1] + h * u; sez(a.x * h0 + m0.x * h1 + b.x * h2 + m1.x * h3, a.y * h0 + m0.y * h1 + b.y * h2 + m1.y * h3, largo(s), s); }
    }
    if (!this.prosegue) { const e = q[n - 1]; verso(n - 1, T); for (let i = 3; i >= 0; i--) { const c = TAPPO[i]; sez(e.x + T.x * w * c, e.y + T.y * w * c, w * Math.sqrt(1 - c * c), this.lungo + w * c); } }
    this.geo.setDrawRange(0, (k - 1) * 18); for (const x of [this.geo.attributes.position, this.geo.attributes.k]) { x.clearUpdateRanges(); x.addUpdateRange(0, k * 4 * x.itemSize); x.needsUpdate = true; }
  }
  tagli(i) { return Math.min(4, Math.max(1, Math.ceil((this.arco[i] - this.arco[i - 1]) / 0.006))); }
  unisci(t) { if (!this.punti.length || !t.punti.length || this.punti.at(-1).distanceToSquared(t.punti[0]) > 1e-7) return; this.prosegue = t.segue = true; this.sporco = t.sporco = true; }
  liscia() { this.aggiorna(); this.liscio = true; this.passa = 1; this.mesh.material = pastello(this.c, "passa", this.buchi); }
  arriva() { if (!this.passa) return; this.passa = 0; this.mesh.material = pastello(this.c, "liscio", this.buchi); }
  sciogli() { return pastello(this.c, "sciolto"); }
  dati() { const i = (n) => Math.round(n * 1e4); return { t: "s", f: 1, id: this.id, g: this.g, c: this.c, w: this.w, k: (this.segue ? 1 : 0) | (this.prosegue ? 2 : 0) | (this.liscio ? 4 : 0), o: Math.round(this.inizio * 1e3) / 1e3, p: this.punti.flatMap((p) => [i(p.x), i(p.y), 0]) }; }
}
const tela = (w, h, f) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); f(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const piano = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
// un nastro sottile (vento o fumo) che compare e scorre lungo la sua curva
class Nastro {
  constructor(punti, r, c, forza) {
    const cu = new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p))), n = 70, g = new THREE.TubeGeometry(cu, n, r, 6), a = g.attributes.position; for (let i = 0; i <= n; i++) { cu.getPointAt(i / n, X); const k = Math.sin(Math.PI * i / n) ** 0.7; for (let j = 0; j <= 6; j++) { const q = i * 7 + j; P.fromBufferAttribute(a, q).sub(X).multiplyScalar(k).add(X); a.setXYZ(q, P.x, P.y, P.z); } }
    this.u = { uF: { value: 0 }, uO: { value: 0 }, uC: { value: new THREE.Color(c) } }; this.forza = forza;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: "varying float vX; void main(){ vX = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float vX; uniform float uF; uniform float uO; uniform vec3 uC; void main(){ float d = vX - uF; gl_FragColor = vec4(uC, uO * smoothstep(-0.75, -0.25, d) * (1.0 - smoothstep(0.0, 0.12, d)));\n#include <colorspace_fragment>\n}" })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3;
  }
  metti(fase, forza) { this.mesh.visible = forza > 0.01; this.u.uF.value = fase * 1.9 - 0.1; this.u.uO.value = forza * this.forza; }
}
export class Foglio {
  constructor(gruppo, buchi = VIVE) {
    this.b = buchi; this.gruppo = gruppo; this.buchi = []; this.fumo = 0; const g = this.radice = new THREE.Group(); g.visible = false; gruppo.add(g);
    this.carta = new THREE.Mesh(new THREE.PlaneGeometry(LARGO, ALTO, 48, 34), carta(buchi)); this.carta.frustumCulled = false; g.add(this.carta);
    this.alone = piano(LARGO * 1.28, ALTO * 1.39, tela(256, 200, (x) => { x.filter = "blur(9px)"; x.fillStyle = "rgba(8,4,18,.75)"; x.fillRect(28, 28, 200, 144); })); this.alone.position.set(0.01, -0.02, -0.02); this.alone.renderOrder = -2; g.add(this.alone);
  }
  // quello che serve solo durante il gioco, non nel finale
  attrezza(scena) {
    const g = this.radice; this.punta = new THREE.Group(); this.disco = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })); this.anello = new THREE.Mesh(new THREE.RingGeometry(1, 1.28, 32), new THREE.MeshBasicMaterial({ color: "#1f1733", transparent: true, opacity: 0.75, depthWrite: false, fog: false })); this.punta.add(this.disco, this.anello); this.punta.visible = false; this.punta.position.z = 0.004; this.disco.renderOrder = this.anello.renderOrder = 2; g.add(this.punta);
    const mOmbra = tela(128, 128, (q) => { q.filter = "blur(3px)"; q.fillStyle = "rgba(40,25,60,.36)"; q.beginPath(); q.ellipse(64, 66, 13, 28, 0, 0, 7); q.ellipse(64, 64, 54, 13, 0, 0, 7); q.fill(); }); this.ombre = Array.from({ length: 6 }, () => { const o = piano(0.37, 0.37, mOmbra); o.visible = false; o.renderOrder = 1; g.add(o); return o; });
    this.uG = { uK: { value: 0 }, uA: { value: 0 }, uT: { value: grana() } };
    this.macchia = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.86).translate(0, -0.1, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uG, vertexShader: "varying vec2 vP; void main(){ vP = position.xy / 0.21; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vP; uniform float uK; uniform float uA; uniform sampler2D uT; float unisci(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
        float giro(vec2 p, float s){ float a = atan(p.y, p.x); return 0.8 + 0.07 * sin(a * 5.0 + s) + 0.05 * sin(a * 9.0 + 2.0 * s) + 0.03 * sin(a * 3.0 + 1.0); }
        float colata(vec2 p, float x, float l, float r, float k){ p -= vec2(x, -0.2); p.y += clamp(-p.y, 0.0, l * k); return length(p) - r * (0.85 + 0.3 * smoothstep(0.0, 1.0, k)); }
        void main(){ float cresce = smoothstep(0.0, 0.16, uK), k = smoothstep(0.1, 1.0, uK); vec2 p = vP / max(0.05, cresce); float r = length(p), d = r - giro(p, 0.0) * 1.05;
          d = unisci(d, colata(p, -0.56, 0.95, 0.10, k), 0.12); d = unisci(d, colata(p, -0.27, 1.5, 0.13, k), 0.12); d = unisci(d, colata(p, 0.06, 1.05, 0.09, k), 0.12); d = unisci(d, colata(p, 0.33, 1.75, 0.12, k), 0.12); d = unisci(d, colata(p, 0.58, 0.85, 0.08, k), 0.12);
          for (int i = 0; i < 9; i++) { float f = float(i), a = f * 2.4, q = 1.2 + 0.07 * mod(f * 5.0, 7.0); d = min(d, length(p - q * vec2(cos(a), sin(a))) - 0.05 - 0.025 * mod(f * 3.0, 5.0)); }
          float w = max(fwidth(d), 1e-4), pulito = (texture2D(uT, vP * 0.12).b - 1.25 * (1.0 - uA) + 0.12) * 4.0; d = max(d, -pulito * 0.4); // pulendo si aprono i buchi
          vec3 c = vec3(0.88, 0.85, 0.72); c = mix(c, vec3(0.65, 0.64, 0.42), smoothstep(w, -w, r - giro(p, 1.3) * 0.42)); c = mix(c, vec3(0.42, 0.43, 0.21), smoothstep(w, -w, r - giro(p, 1.3) * 0.24)); vec2 l = p - vec2(-0.42, 0.45); c = mix(c, vec3(1.0), smoothstep(w, -w, length(l * vec2(1.0, 1.9)) - 0.15));
          c = mix(c, vec3(0.36, 0.33, 0.19), smoothstep(-0.055 - w, -0.055, d)); float a = smoothstep(w, -w, d); if (a < 0.01) discard; gl_FragColor = vec4(pow(c, vec3(2.2)), a);
          #include <colorspace_fragment>
        }` })); this.macchia.visible = false; this.macchia.position.z = 0.007; this.macchia.renderOrder = 1.5; g.add(this.macchia);
    this.aria = new THREE.Group(); scena.add(this.aria); this.nastri = [[-0.95, -0.1, 0.35, 0, 1], [-0.75, 0.42, -0.1, 1.5, 0.8], [-0.35, -0.42, 0.2, 2.4, 0.9], [-1.1, 0.2, -0.4, 3.3, 1.1], [-0.2, 0.62, 0.3, 4.1, 0.7]].map(([x, y, z, s, k]) => { const pp = []; for (let i = 0; i <= 7; i++) pp.push([x + 1.25 * i / 7, y + 0.1 * k * Math.sin(i * 1.1 + s), z - i * 0.07]); const e = pp.at(-1); for (let i = 1; i <= 9; i++) { const a = i * 0.62, r = 0.18 * k * (1 - i * 0.075); pp.push([e[0] + 0.1 + Math.sin(a) * r * 1.1, e[1] + 0.17 * k - Math.cos(a) * r, e[2] - 0.02 * i]); } const n = new Nastro(pp, 0.010, "#e9e2ff", 0.85); this.aria.add(n.mesh); return n; });
    this.fumi = Array.from({ length: 10 }, (_, j) => { const n = new Nastro(Array.from({ length: 9 }, (_, i) => [0.022 * Math.sin(i * 1.15 + j * 2.1) * (1 + i * 0.25), i * 0.032, 0.01 + 0.004 * i]), 0.006, "#6d6580", 0.6); g.add(n.mesh); return n; });
  }
  get visibile() { return this.radice.visible; }
  mostra(si) { if (this.radice.visible === si) return; this.radice.visible = si; if (!si) { this.pulisci(); this.fumo = 0; } }
  pulisci() { if (!this.punta) return; this.vento(0); this.guano(0); this.punta.visible = false; for (const o of this.ombre) o.visible = false; } // via gli effetti, i buchi restano
  nuovo() { this.buchi = []; this.b.uN.value = 0; this.fumo = 0; for (const f of this.fumi || []) f.mesh.visible = false; } // un foglio intatto
  brucia(l, fuma = true) { for (const b of l) { if (this.buchi.length >= MASSIMI) { this.buchi.shift(); } this.buchi.push(b); } this.buchi.forEach((b, i) => this.b.uB.value[i].set(...b)); this.b.uN.value = this.buchi.length; if (!fuma || !l.length || !this.fumi) return;
    this.fumo = 4.5; this.fumi.forEach((f, i) => { const b = l[(i >> 1) % l.length]; f.attivo = i < l.length * 2; f.mesh.position.set(b[0] + (i % 2 ? 0.05 : -0.03), b[1] + b[2] * (i % 2 ? 0.3 : 0.55), 0.01); }); }
  dentro(x, y) { return Math.abs(x) < LARGO / 2 - 0.008 && Math.abs(y) < ALTO / 2 - 0.008 && !this.buchi.some((b) => (x - b[0]) ** 2 + (y - b[1]) ** 2 < (b[2] * 1.02) ** 2); }
  scatola(b) { b.min.set(-LARGO / 2, -ALTO / 2, 0); b.max.set(LARGO / 2, ALTO / 2, 0); return b; }
  cursore(x, y, r, c) { this.punta.visible = x != null; if (x == null) return; this.punta.position.set(x, y, 0.004); r = Math.max(0.006, r); this.disco.visible = !!c; if (c) this.disco.material.color.set(c); this.punta.scale.setScalar(r); }
  ombra(i, x, y, a) { const o = this.ombre[i]; if (!o) return; o.visible = x != null; if (x == null) return; o.position.set(x + 0.035, y - 0.05, 0.005); o.rotation.z = a; }
  guano(k, a = 1, x, y) { this.macchia.visible = k > 0 && a > 0; this.uG.uK.value = k; this.uG.uA.value = a; if (x != null) { this.macchia.position.x = x; this.macchia.position.y = y; } }
  vento(k) { VENTO.value = k; this.alone.visible = k < 0.02; }
  get soffia() { return VENTO.value > 0.02; }
  aggiorna(dt) {
    if (!this.nastri) return; ORA.value = (ORA.value + dt) % 1000; const k = this.visibile ? VENTO.value : 0; this.aria.visible = k > 0.02; if (this.aria.visible) { this.gruppo.getWorldPosition(this.aria.position); this.nastri.forEach((n, i) => n.metti((ORA.value * 0.75 + i * 0.37) % 1, k)); }
    if (this.fumo > 0) { this.fumo -= dt; this.fumi.forEach((f, i) => f.metti(((4.5 - this.fumo) * 0.42 + i * 0.13) % 1, f.attivo ? Math.min(1, this.fumo) : 0)); }
  }
}
// un piccione visto dall'alto: la schiena guarda chi disegna e il becco va nella direzione "a" del foglio. Senza "a" torna quello di sempre, che vola nella stanza
export function girato(p, gruppo, a, y = 0) {
  if (a == null) { p.rotation.set(0, y, 0); p.scale.setScalar(1.25); return; }
  Z.set(-Math.sin(a), Math.cos(a), 0); D.set(0, 0, 1); X.crossVectors(D, Z); p.quaternion.setFromRotationMatrix(M.makeBasis(X, D, Z)).premultiply(gruppo.getWorldQuaternion(Q)); p.scale.set(0.62, 0.37, 0.62);
}
// --- la fava: una in mano e fino a quattro in volo ---
export class Fave {
  constructor(scena) { const s = new THREE.SphereGeometry(1, 24, 18), a = s.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setXYZ(i, x * 0.034, a.getY(i) * 0.0165 * (1 + 0.15 * x) + 0.016 * (1 - x * x), a.getZ(i) * 0.0125); } s.computeVertexNormals();
    const f = s.clone(), b = f.attributes.position, n = s.attributes.normal; for (let i = 0; i < b.count; i++) b.setXYZ(i, b.getX(i) + n.getX(i) * 0.0028, b.getY(i) + n.getY(i) * 0.0028, b.getZ(i) + n.getZ(i) * 0.001);
    const verde = new THREE.MeshPhongMaterial({ color: "#a9cf52", emissive: "#3f5a14", shininess: 60 }), scuro = new THREE.MeshBasicMaterial({ color: "#1f1733", side: THREE.BackSide }), occhio = new THREE.MeshBasicMaterial({ color: "#2e2a14" }), og = new THREE.CapsuleGeometry(0.0026, 0.016, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.006, 0.0115);
    const crea = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(s, verde), new THREE.Mesh(f, scuro), new THREE.Mesh(og, occhio)); g.visible = false; scena.add(g); return g; }; this.mano = crea(); this.volo = Array.from({ length: 4 }, () => ({ g: crea(), t: -1 })); }
  // verso: funzione che dice dov'è il bersaglio adesso, così la fava lo segue anche se si sposta
  lancia(da, verso, dura, fine) { const v = this.volo.find((x) => x.t < 0) || this.volo[0]; Object.assign(v, { da: da.clone(), verso, dura, fine, t: 0, cade: null }); v.g.visible = true; v.g.position.copy(da); }
  pulisci() { this.mano.visible = false; for (const v of this.volo) { v.t = -1; v.g.visible = false; } }
  aggiorna(dt) { for (const v of this.volo) { if (v.t < 0) continue; v.t += dt; v.g.rotation.z -= dt * 14; if (v.cade) { v.cade.y -= 6 * dt; v.g.position.addScaledVector(v.cade, dt); if (v.t > 0.9) { v.t = -1; v.g.visible = false; } continue; }
    const k = Math.min(1, v.t / v.dura); v.g.position.lerpVectors(v.da, v.verso(), k).y += 0.24 * k * (1 - k) * Math.min(1, v.dura * 3); if (k === 1) { v.cade = new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.9, 0); v.t = 0; v.fine?.(); } } }
}
export const copiaBuchi = (l) => { const b = vuote(); l.forEach((x, i) => b.uB.value[i].set(...x)); b.uN.value = l.length; return b; };
