// Coriandoli e fuochi d'artificio sul telefono di chi vince: un disegno 2D leggero sopra la pagina, che si toglie da solo.
export function festeggia(tinte, durata = 14) {
  const c = document.createElement("canvas"), x = c.getContext("2d"); c.className = "coriandoli"; document.body.append(c); const k = Math.min(2, devicePixelRatio || 1); let W, H, vivo = true, prima = performance.now(), t = 0, razzo = 0.3, pezzi = [];
  const misura = () => { W = innerWidth; H = innerHeight; c.width = W * k; c.height = H * k; }; misura(); addEventListener("resize", misura);
  const caso = (a, b) => a + Math.random() * (b - a), colore = () => Math.random() < 0.5 ? tinte[Math.floor(Math.random() * tinte.length)] : ["#ffd23f", "#fff1dc", "#ff7ec8", "#6aa8ff"][Math.floor(Math.random() * 4)];
  const spara = () => { for (const s of [0, 1]) for (let i = 0; i < 45; i++) { const a = caso(0.9, 1.4), f = caso(0.6, 1.5) * H; pezzi.push({ tipo: 0, x: s ? W + 5 : -5, y: H * 0.9, vx: (s ? -1 : 1) * Math.cos(a) * f, vy: -Math.sin(a) * f, c: colore(), r: caso(0, 6), g: caso(4, 11), eta: 0, vita: 9 }); } };
  spara(); const bis = setTimeout(spara, 900), smetti = () => { if (!vivo) return; vivo = false; clearTimeout(bis); removeEventListener("resize", misura); c.remove(); };
  const passo = (ora) => {
    if (!vivo) return; const dt = Math.min(0.05, (ora - prima) / 1000); prima = ora; t += dt; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
    if (t < durata) { if (Math.random() < dt * 22) pezzi.push({ tipo: 0, x: caso(0, W), y: -10, vx: caso(-20, 20), vy: 40, c: colore(), r: caso(0, 6), g: caso(3, 8), eta: 0, vita: 9 });
      if ((razzo -= dt) < 0) { razzo = caso(0.8, 1.5); const px = caso(W * 0.12, W * 0.88), py = caso(H * 0.08, H * 0.4), col = colore(); for (let i = 0; i < 54; i++) { const a = i / 54 * 6.283, f = caso(0.75, 1) * W * 0.55; pezzi.push({ tipo: 1, x: px, y: py, vx: Math.cos(a) * f, vy: Math.sin(a) * f, c: col, eta: 0, vita: caso(0.9, 1.5) }); } } }
    for (const p of pezzi) {
      p.eta += dt; const fr = Math.exp(-dt * (p.tipo ? 2.4 : 1.6)); p.vx *= fr; p.vy = p.vy * fr + (p.tipo ? 90 : 330) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.tipo) { x.globalAlpha = Math.max(0, 1 - p.eta / p.vita); x.strokeStyle = p.c; x.lineWidth = 2.4; x.lineCap = "round"; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07); x.stroke(); }
      else { x.globalAlpha = 1; x.save(); x.translate(p.x + Math.sin(p.eta * 3 + p.r) * 8, p.y); x.rotate(p.r + p.eta * 2); x.scale(1, Math.cos(p.eta * p.g)); x.fillStyle = p.c; x.fillRect(-4.5, -7, 9, 14); x.restore(); }
    }
    x.globalAlpha = 1; pezzi = pezzi.filter((p) => p.eta < p.vita && p.y < H + 30); if (t > durata && !pezzi.length) return smetti(); requestAnimationFrame(passo);
  }; requestAnimationFrame(passo); return smetti;
}
