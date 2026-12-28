// Il pennello e la gomma che si vedono in TV al posto della mano di chi disegna.
import * as THREE from "./three.min.js";
const SU = new THREE.Vector3(0, 1, 0);
const M = (c, s = 40, sp = "#444444") => new THREE.MeshPhongMaterial({ color: c, shininess: s, specular: sp });
const tinge = (m, c) => { m.color.set(c); m.emissive.set(c).multiplyScalar(0.28); };
const tornito = (punti, mat, n = 28) => new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(punti.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(40).map((p) => new THREE.Vector2(Math.max(0.00001, p.x), p.y)), n), mat);
const cerchio = (r, w, y, mat) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 28), mat); t.rotation.x = Math.PI / 2; t.position.y = y; return t; };
// un mattoncino con gli spigoli tondi, da y = 0 in su
function mattone(x, y, z, r, mat) {
  const g = new THREE.BoxGeometry(x, y, z, 10, 14, 10), p = g.attributes.position, v = new THREE.Vector3(), d = new THREE.Vector3(), l = new THREE.Vector3(x / 2 - r, y / 2 - r, z / 2 - r);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); d.copy(v).clamp(l.clone().negate(), l); v.sub(d); if (v.lengthSq()) v.setLength(r); v.add(d); p.setXYZ(i, v.x, v.y + y / 2, v.z); } g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
// la punta di tutti e due sta nell'origine e il manico sale lungo +Y
export class Attrezzo {
  constructor() {
    this.gruppo = new THREE.Group(); this.tinta = M("#ffffff", 70, "#666666"); this.smalto = M("#ff7a59", 90, "#888888"); this.dir = new THREE.Vector3(0, 1, 0); this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.chiave = "";
    const p = this.pennello = new THREE.Group(), metallo = M("#c9cedb", 120, "#ffffff"), scuro = M("#8d94a8", 120, "#ffffff");
    const intinta = tornito([[0, 0], [0.0035, 0.004], [0.0085, 0.013], [0.0132, 0.026], [0.0142, 0.037]], this.tinta), a = intinta.geometry.attributes.position; // il bordo del colore è ondulato
    for (let i = 0; i < a.count; i++) { const y = a.getY(i), g = Math.atan2(a.getZ(i), a.getX(i)); a.setY(i, y + Math.max(0, (y - 0.02) / 0.017) * (0.0045 * Math.sin(g * 5) + 0.002 * Math.sin(g * 3 + 1))); } intinta.geometry.computeVertexNormals();
    p.add(intinta, tornito([[0.0065, 0.022], [0.0125, 0.034], [0.0125, 0.048], [0.0098, 0.062]], M("#e9c792", 10)), tornito([[0.0102, 0.058], [0.0112, 0.062], [0.0108, 0.075], [0.0112, 0.088], [0.0104, 0.094]], metallo), cerchio(0.0112, 0.0013, 0.066, scuro), cerchio(0.0112, 0.0013, 0.084, scuro),
      tornito([[0.0098, 0.093], [0.0125, 0.115], [0.0138, 0.135], [0.0108, 0.175], [0.0075, 0.225], [0.0058, 0.262]], this.smalto), tornito([[0.0058, 0.261], [0.0068, 0.272], [0.0062, 0.286], [0.003, 0.294], [0, 0.295]], M("#fff1dc", 90)), cerchio(0.0062, 0.0016, 0.262, M("#ffd23f", 100, "#ffffff")));
    p.scale.set(0.88, 0.2 / 0.295, 0.88); // 20 cm in tutto
    const g = this.gomma = new THREE.Group(), corpo = mattone(0.034, 0.088, 0.02, 0.006, M("#ff9db5", 15)), fascia = mattone(0.0365, 0.05, 0.0225, 0.004, this.smalto), riga = mattone(0.0369, 0.009, 0.0229, 0.003, M("#fff1dc", 20)); tinge(corpo.material, "#ff9db5"); fascia.position.y = 0.03; riga.position.y = 0.05; g.add(corpo, fascia, riga);
    this.gruppo.add(p, g);
  }
  // colore di pittura, colore della squadra, gomma sì o no
  colora(c, squadra, gomma) { const k = c + squadra + gomma; if (k === this.chiave) return; this.chiave = k; tinge(this.tinta, c); tinge(this.smalto, squadra); this.pennello.visible = !gomma; this.gomma.visible = !!gomma; }
  // il manico resta sempre ben visibile, in alto e verso il lato della mano, e segue solo un po' i movimenti del polso
  orienta(testa, polso, sinistra, f) {
    this.v.set(0, 0, -1).applyQuaternion(testa).setY(0).normalize(); const { x, z } = this.v, s = sinistra ? -1 : 1; this.v.set(-z * 0.6 * s - x * 0.25, 0.75, x * 0.6 * s - z * 0.25).normalize();
    this.w.set(0, 0, 1).applyQuaternion(polso); this.v.addScaledVector(this.w, 0.35).normalize(); if (this.v.y < 0.25) this.v.setY(0.25).normalize(); this.dir.lerp(this.v, f).normalize(); this.gruppo.quaternion.setFromUnitVectors(SU, this.dir);
  }
}
