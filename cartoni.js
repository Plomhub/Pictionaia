// I modelli da cartone: piccione bombardiere, gambe con le scarpe, fulmine. Ogni modello è fuso in pochissimi pezzi, perché il visore resti fluido.
import * as THREE from "./three.min.js";
const SCURO = "#1f1733", V = new THREE.Vector3(), N = new THREE.Vector3();
const smalto = (tinta) => { // colori pieni e un po' luminosi anche in ombra
  const m = new THREE.MeshPhongMaterial({ color: tinta || "#ffffff", vertexColors: !tinta, shininess: 45, specular: "#3a3a3a" });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.28;"); }; m.customProgramCacheKey = () => "smalto"; return m;
};
const SMALTO = smalto(), bordi = {}, bordo = (c) => bordi[c] ??= new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
const palla = (r = 1, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), caps = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8), anello = (R, r) => new THREE.TorusGeometry(R, r, 8, 18), cono = (r, h) => new THREE.ConeGeometry(r, h, 12).rotateX(Math.PI / 2);
// raccoglie i pezzi e li fonde: uno strato con i colori e uno, rovesciato e un filo più grande, che fa da contorno
class Modello {
  constructor() { this.pezzi = []; }
  metti(geo, c, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], b = 0.0045, dopo } = {}) {
    geo = geo.index ? geo.clone() : geo.clone(); geo.scale(...s); if (dopo) geo.scale(...dopo); geo.computeVertexNormals();
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1))); this.pezzi.push({ geo, c, b }); return this;
  }
  fondi(gonfio) {
    const p = [], n = [], c = [], ix = [], col = new THREE.Color();
    for (const q of this.pezzi) { if (gonfio && !q.b) continue; const da = p.length / 3, P = q.geo.attributes.position, M = q.geo.attributes.normal; col.set(q.c); for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); N.fromBufferAttribute(M, i); if (gonfio) V.addScaledVector(N, q.b); p.push(V.x, V.y, V.z); n.push(N.x, N.y, N.z); c.push(col.r, col.g, col.b); } for (const i of q.geo.index.array) ix.push(da + i); }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [["position", p], ["normal", n], ["color", c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); return g;
  }
  forme() { return [this.fondi(false), this.fondi(true)]; }
}
const monta = ([colori, contorno], mat = SMALTO, c = SCURO) => { const g = new THREE.Group(); g.add(new THREE.Mesh(colori, mat), new THREE.Mesh(contorno, bordo(c))); return g; };

let stampo;
function stampaPiccione() {
  const c = new Modello(), f = new Modello(), viola = "#8a7fc4", chiaro = "#b9b0e6", scuro = "#54447f", cuoio = "#a9683c", arancio = "#ff8c42", giallo = "#ffd23f", panna = "#fff1dc";
  c.metti(palla(0.082, 28, 20), viola, { s: [0.92, 0.88, 1.36], r: [-0.16, 0, 0] }).metti(palla(0.068, 28, 20), chiaro, { p: [0, -0.014, 0.049], s: [0.94, 0.98, 1.08], b: 0 });
  for (const [a, l] of [[-0.42, 0.05], [0.42, 0.05], [0, 0.06]]) c.metti(caps(0.02, l), scuro, { p: [Math.sin(a) * -0.05, a ? 0 : 0.004, -0.09 - Math.cos(a) * 0.05], r: [Math.PI / 2 + 0.15, 0, -a], s: [1, 1, 0.38], b: 0.004 });
  for (const s of [-1, 1]) { c.metti(caps(0.0065, 0.022), arancio, { p: [s * 0.032, -0.084, 0], r: [0.5, 0, 0], b: 0.003 }); for (const a of [-0.6, 0, 0.6]) c.metti(caps(0.0052, 0.018), arancio, { p: [s * 0.032 + Math.sin(a) * 0.013, -0.104, 0.002 + Math.cos(a) * 0.012], r: [Math.PI / 2, 0, -a], b: 0.0028 }); }
  c.metti(palla(0.057, 22, 16), viola, { p: [0, 0.118, 0.092], s: [0.98, 1, 1.02] }).metti(new THREE.SphereGeometry(0.0615, 22, 11, 0, 6.2832, 0, 1.62), cuoio, { p: [0, 0.122, 0.087], r: [-0.42, 0, 0], s: [1.02, 1.02, 1.04] });
  for (const s of [-1, 1]) {
    const x = s * 0.0235, g = -s * 0.005;
    c.metti(palla(0.022), cuoio, { p: [s * 0.054, 0.1, 0.075], s: [0.45, 1.25, 0.9] }).metti(anello(0.0205, 0.0062), giallo, { p: [x, 0.163, 0.127], r: [-0.62, s * 0.22, 0], b: 0.0032 }).metti(palla(0.019), "#4fd8ff", { p: [x, 0.163, 0.126], s: [1, 1, 0.45], r: [-0.62, s * 0.22, 0], b: 0 });
    c.metti(palla(0.0185), "#fffaf0", { p: [x, 0.123, 0.137], b: 0.0035 }).metti(palla(0.0096, 10, 8), SCURO, { p: [x + g, 0.121, 0.1485], b: 0 }).metti(palla(0.0032, 8, 6), "#ffffff", { p: [x + g + 0.0033, 0.1247, 0.1573], b: 0 });
    c.metti(caps(0.0052, 0.024), scuro, { p: [s * 0.0225, 0.1395, 0.1525], r: [0, 0, Math.PI / 2 + s * 0.42], b: 0.0028 });
  }
  c.metti(cono(0.0165, 0.05), arancio, { p: [0, 0.099, 0.166], r: [0.18, 0, 0], s: [1.05, 0.9, 1] }).metti(palla(0.011), panna, { p: [0, 0.1085, 0.1505], s: [1.35, 0.75, 0.8], b: 0.003 });
  f.metti(anello(0.043, 0.0165), "#ffffff", { p: [0, 0.066, 0.074], r: [Math.PI / 2 + 0.45, 0, 0] }); for (const i of [0, 1]) f.metti(caps(0.014, 0.075), "#ffffff", { p: [0.012 - i * 0.026, 0.086 + i * 0.008, -0.011], r: [Math.PI / 2 + 0.25 + i * 0.12, 0, 0.12 - i * 0.3], s: [1, 1, 0.4] });
  const ali = [-1, 1].map((s) => { const a = new Modello(); for (const [x, z, l, w, g, y] of [[0.128, -0.012, 0.085, 0.024, 0.16, -0.002], [0.112, -0.043, 0.075, 0.023, 0.34, -0.004], [0.086, -0.066, 0.06, 0.021, 0.52, -0.006]]) a.metti(caps(w, l), scuro, { p: [s * x, y, z], r: [0, s * g, Math.PI / 2], s: [0.32, 1, 1], b: 0.004 }); a.metti(palla(1, 18, 10), chiaro, { p: [s * 0.072, 0.003, 0], s: [0.082, 0.0135, 0.05], r: [0, s * 0.12, 0], b: 0.004 }); return a.forme(); });
  return { corpo: c.forme(), sciarpa: f.forme(), ali };
}
// guarda verso +Z; ali[0] è la sinistra e ali[1] la destra; tingi() dà alla sciarpa il colore della squadra che l'ha mandato
export function creaPiccione() {
  stampo ??= stampaPiccione(); const g = new THREE.Group(), lana = smalto("#35d0ba"); g.add(monta(stampo.corpo), monta(stampo.sciarpa, lana)); g.tingi = (c) => lana.color.set(c);
  g.ali = [-1, 1].map((s, i) => { const a = new THREE.Group(), x = monta(stampo.ali[i]); x.scale.setScalar(1.06); a.add(x); a.position.set(s * 0.06, 0.03, -0.006); g.add(a); return a; }); g.scale.setScalar(1.25); g.visible = false; return g;
}

// gambe nere con il filo chiaro, calzino e scarpe da ginnastica
export function creaGambe() {
  const g = new THREE.Group(), nera = new THREE.MeshLambertMaterial({ color: "#0b0810" }), chiaro = bordo("#cfc3ea"), osso = new THREE.CapsuleGeometry(0.027, 1, 5, 14).translate(0, -0.5, 0), filo = new THREE.CapsuleGeometry(0.0325, 1, 5, 14).translate(0, -0.5, 0), tela = smalto("#ff7a59");
  const base = new Modello().metti(caps(0.042, 0.13), "#fff8ec", { p: [0, -0.03, 0.045], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.42] }).metti(palla(1), "#fff8ec", { p: [0, -0.005, 0.112], s: [0.039, 0.028, 0.034] }).metti(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 18), "#fff8ec", { p: [0, 0.052, -0.004] }).metti(new THREE.CylinderGeometry(0.0352, 0.0352, 0.012, 18), "#ffd23f", { p: [0, 0.057, -0.004], b: 0 });
  for (const i of [0, 1, 2]) base.metti(caps(0.0048, 0.034), "#fff8ec", { p: [0, 0.036 - i * 0.0085, 0.04 + i * 0.021], r: [0, 0, Math.PI / 2], b: 0.002 });
  const sopra = new Modello().metti(palla(1, 26, 18), "#ffffff", { p: [0, 0.004, 0.035], s: [0.041, 0.037, 0.082], r: [0.12, 0, 0] }).metti(palla(1), "#ffffff", { p: [0, 0.014, -0.012], s: [0.04, 0.041, 0.042] }), fB = base.forme(), fS = sopra.forme();
  g.tingi = (c) => tela.color.set(c);
  g.zampe = [-1, 1].map((s) => { const anca = new THREE.Group(), ginocchio = new THREE.Group(), pezzo = () => { const m = new THREE.Mesh(osso, nera); m.add(new THREE.Mesh(filo, chiaro)); return m; }, coscia = pezzo(), stinco = pezzo(), piede = new THREE.Group(); piede.add(monta(fB), monta(fS, tela)); piede.children.forEach((x) => { x.scale.setScalar(1.35); x.position.y = 0.012; }); anca.add(coscia, ginocchio); ginocchio.add(stinco, piede); g.add(anca); return { s, anca, coscia, ginocchio, stinco, piede }; });
  g.visible = false; return g;
}

// il fulmine dei fumetti: giallo, a zig-zag, con il bordo scuro e il botto dove cade. Piatto, girato verso chi guarda
export class Saetta {
  constructor(scena) {
    this.gruppo = new THREE.Group(); this.gruppo.visible = false; scena.add(this.gruppo);
    this.strati = [SCURO, "#ffd23f", "#fff8dc"].map((c, i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide })); m.position.z = i * 0.004; m.frustumCulled = false; this.gruppo.add(m); return m; });
  }
  forgia(dove, occhi, alto = 5) {
    const lontano = Math.hypot(occhi.x - dove.x, occhi.z - dove.z), k = Math.min(1.25, Math.max(0.3, lontano / 1.7)), g = this.gruppo; g.position.copy(dove); g.rotation.y = Math.atan2(occhi.x - dove.x, occhi.z - dove.z);
    const fuori = [], dentro = [], cuore = [], b = 0.022 * k, tri = (l, ...pp) => { for (const p of pp) l.push(p[0], p[1], 0); }, quad = (l, p) => tri(l, p[0], p[1], p[2], p[0], p[2], p[3]);
    const orlo = (p) => p.forEach((a, i) => { const c = p[(i + 1) % p.length], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * b, ny = dx / l * b; quad(fuori, [[a[0] + nx, a[1] + ny], [c[0] + nx, c[1] + ny], [c[0] - nx, c[1] - ny], [a[0] - nx, a[1] - ny]]); for (let j = 0; j < 8; j++) tri(fuori, a, [a[0] + Math.cos(j * 0.785) * b, a[1] + Math.sin(j * 0.785) * b], [a[0] + Math.cos((j + 1) * 0.785) * b, a[1] + Math.sin((j + 1) * 0.785) * b]); });
    // un nastro spigoloso lungo i punti, largo da w0 a w1: tratti lunghi inclinati e ritorni corti, come nei fumetti
    const nastro = (l, pp, w0, w1, extra) => { const lati = pp.map((p, i) => { const a = pp[i - 1] || p, c = pp[i + 1] || p, n = (u, v) => { const dx = v[0] - u[0], dy = v[1] - u[1], q = Math.hypot(dx, dy) || 1; return [-dy / q, dx / q]; }, n1 = i ? n(a, p) : n(p, c), n2 = i < pp.length - 1 ? n(p, c) : n1; let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const q = Math.hypot(mx, my) || 1; mx /= q; my /= q; const m = Math.min(2.4, 1 / Math.max(0.3, mx * n1[0] + my * n1[1])), w = (w0 + (w1 - w0) * i / (pp.length - 1)) / 2 * m + extra * m; return [[p[0] + mx * w, p[1] + my * w], [p[0] - mx * w, p[1] - my * w]]; }); for (let i = 1; i < lati.length; i++) quad(l, [lati[i - 1][0], lati[i - 1][1], lati[i][1], lati[i][0]]); };
    const ramo = (x0, y0, x1, y1, largo, n, punta) => { const verso = Math.random() < 0.5 ? 1 : -1, pp = [[x0, y0]], P = (t, s) => [x0 + (x1 - x0) * t + s * verso * largo * (1.05 + Math.random() * 0.35) * (1 - t * 0.35), y0 + (y1 - y0) * t]; for (let i = 1; i < n; i++) { const t = i / n; pp.push(P(t + 0.02, -1), P(t - 0.02 + 0.1 / n, 1)); } pp.push([x1, y1]); nastro(fuori, pp, largo, punta, b); nastro(dentro, pp, largo, punta, 0); nastro(cuore, pp, largo * 0.36, punta * 0.3, 0); };
    const cima = alto - dove.y, storta = (Math.random() - 0.5) * 0.9 * k; ramo(storta, cima, 0, 0, 0.2 * k, Math.max(4, Math.round(cima / (0.72 * k))), 0.09 * k);
    for (const s of [-1, 1]) { const t = 0.35 + Math.random() * 0.35, h = cima * (1 - t); ramo(storta * (1 - t), h, s * (0.45 + Math.random() * 0.45) * k, h - (0.7 + Math.random() * 0.5) * k, 0.11 * k, 3, 0.03 * k); }
    const giro = Math.random() * 3, stella = (R, r) => Array.from({ length: 20 }, (_, i) => { const a = giro + i / 20 * Math.PI * 2, q = i % 2 ? r : R * (i % 4 ? 0.78 : 1); return [Math.cos(a) * q, Math.sin(a) * q]; }), S = stella(0.3 * k, 0.15 * k), s = stella(0.15 * k, 0.08 * k); orlo(S); S.forEach((p, i) => tri(dentro, [0, 0], p, S[(i + 1) % 20])); s.forEach((p, i) => tri(cuore, [0, 0], p, s[(i + 1) % 20]));
    [fuori, dentro, cuore].forEach((l, i) => { const m = this.strati[i]; m.geometry.dispose(); m.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(l, 3)); });
  }
}
