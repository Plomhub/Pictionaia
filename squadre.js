// Nomi e colori delle squadre, uguali su TV, telefono e visore.
export const COLORI = ["#ff7a59", "#35d0ba", "#b6e34a", "#6aa8ff"];
export const NOMI = ["Squadra Corallo", "Squadra Turchese", "Squadra Lime", "Squadra Cielo"];
// Articoli giusti per i nomi plurali: "ai Panda", "agli Squali". Per gli altri nomi non serve articolo.
const gli = (n) => /^(?:[aeiouàèéìòùxy]|z|gn|ps|pn|s[^aeiouàèéìòù])/i.test(n.trim());
export const conA = (s) => (s.plurale ? (gli(s.nome) ? "agli " : "ai ") : "a ") + s.nome;
export const conArticolo = (s) => (s.plurale ? (gli(s.nome) ? "gli " : "i ") : "") + s.nome;
