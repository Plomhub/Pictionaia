// La musica: un brano alla volta, su TV e visore. Sfuma sempre prima di fermarsi, di cambiare o di ricominciare da capo.
// Musica di Clement Panchout, www.clementpanchout.com, licenza CC BY 4.0
export const BRANI = { gioia: "musica-gioia.mp3", settanta: "musica-settanta.mp3", festa: "musica-festa.mp3" };
export const SCELTE = [null, "gioia", "settanta"]; // i valori delle impostazioni: 0 nessuna, 1 e 2 i due brani
const VIA = 1.4, CODA = 3; // secondi di dissolvenza: quando si ferma o cambia, e in fondo al brano prima di ripartire

export class Musica {
  // audio: restituisce l'AudioContext (o niente, se non c'è ancora); partita: avvisa quando un brano comincia
  constructor(audio, partita) { Object.assign(this, { audio, partita, voci: {}, vuole: null, da: null, quando: 0, attiva: null, forza: 1, riprova: 0, sospesa: false }); setInterval(() => this.giro(), 100); }
  carica(nome) { // il file si scarica una volta sola e poi resta in memoria, ancora compresso
    if (!nome) return; return this.voci[nome] ??= (() => { const v = { nome, el: null, g: null, via: 0, coda: false }; fetch(new URL(BRANI[nome] + new URL(import.meta.url).search, import.meta.url)).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => { const el = new Audio(); el.preload = "auto"; el.src = URL.createObjectURL(b); v.el = el; this.giro(); }).catch(() => { setTimeout(() => { if (this.voci[nome] === v) delete this.voci[nome]; }, 5000); }); return v; })();
  }
  pronta(nome) { return !!this.voci[nome]?.el && this.forza > 0; }
  volume(f) { if (f === this.forza) return; this.forza = f; const a = this.audio(); if (a && this.uscita) this.uscita.gain.setTargetAtTime(f, a.currentTime, 0.1); }
  // nome del brano voluto, o niente per sfumare e fermarsi; da: a che secondo si trova già sull'altro dispositivo
  suona(nome, da) {
    nome = nome || null; const adesso = performance.now(); if (nome !== this.vuole) { this.vuole = nome; this.da = da ?? null; this.quando = adesso; this.carica(nome); }
    else if (nome && da != null) { // il visore si rimette al passo con la TV, se sono sfasati
      this.da = da; this.quando = adesso; const a = this.attiva; if (a?.nome === nome && !a.via && !a.coda && !a.el.paused && da > 0.5 && da < a.el.duration - CODA - 1 && Math.abs(a.el.currentTime - da) > 0.25) a.el.currentTime = da;
    }
    this.giro();
  }
  dove() { const a = this.attiva; return a && !a.via && a.nome === this.vuole ? Math.round(a.el.currentTime * 100) / 100 : null; }
  // visore tolto dalla testa, o musica fermata a mano: riprende da dov'era, se nel frattempo il brano voluto non è cambiato
  pausa(si) {
    if (si === this.sospesa) return; this.sospesa = si; const a = this.attiva; if (!a) return;
    if (si) a.el.pause(); else if (a.via || a.nome !== this.vuole) { a.via = 0; this.attiva = null; } else a.el.play().catch(() => { this.attiva = null; });
  }
  livello(v, a, dura) { const t = this.audio().currentTime, p = v.g.gain; p.cancelScheduledValues(t); p.setValueAtTime(a ? 0 : p.value, t); p.linearRampToValueAtTime(a, t + Math.max(0.03, dura)); }
  giro() {
    const ctx = this.audio(), adesso = performance.now(); if (!ctx || ctx.state !== "running" || this.sospesa) return; const a = this.attiva;
    if (a) {
      if (a.via) { if (adesso - a.via > VIA * 1000 + 100) { a.el.pause(); a.via = 0; this.attiva = null; this.da = null; } }
      else if (a.nome !== this.vuole) { a.via = adesso; this.livello(a, 0, VIA); }
      else if (a.el.ended) { a.coda = false; a.el.currentTime = 0; this.livello(a, 1, 0.03); a.el.play().catch(() => { this.attiva = null; }); }
      else if (!a.coda) { const resta = a.el.duration - a.el.currentTime; if (resta < CODA) { a.coda = true; this.livello(a, 0, resta - 0.1); } }
      if (this.attiva) return;
    }
    const v = this.vuole && this.carica(this.vuole); if (!v?.el?.readyState || adesso < this.riprova) return;
    if (!this.uscita) { this.uscita = ctx.createGain(); this.uscita.gain.value = this.forza; this.uscita.connect(ctx.destination); }
    if (!v.g) { v.g = ctx.createGain(); v.g.gain.value = 0; ctx.createMediaElementSource(v.el).connect(v.g).connect(this.uscita); }
    const da = this.da != null ? this.da + (adesso - this.quando) / 1000 : 0; v.via = 0; v.coda = false; v.el.currentTime = da < (v.el.duration || 0) - CODA - 1 ? da : 0; this.attiva = v; this.livello(v, 1, da ? 0.4 : 0.03);
    v.el.play().then(() => this.partita?.(v.nome)).catch(() => { if (this.attiva === v) this.attiva = null; this.riprova = performance.now() + 1000; });
  }
}
