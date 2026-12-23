/**
 * Une police faite de points, comme sur les panneaux lumineux des autoroutes.
 *
 * Une lettre fait 5 points de large et 7 de haut. Chaque nombre est une ligne de points écrite en binaire :
 * pour le A, 0b01110 allume les trois points du milieu, puis 0b10001 les deux points des bords, etc.
 */
const LETTRES: Record<string, number[]> = {
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  D: [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
  G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01110],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  J: [0b00111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
  K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  N: [0b10001, 0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001],
  O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
  Q: [0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b10101, 0b01010],
  X: [0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
  Z: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111],
  0: [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
  1: [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  2: [0b01110, 0b10001, 0b00001, 0b00010, 0b00100, 0b01000, 0b11111],
  3: [0b11111, 0b00010, 0b00100, 0b00010, 0b00001, 0b10001, 0b01110],
  4: [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
  5: [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
  6: [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
  7: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
  8: [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
  9: [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
};

/** Les accents se placent dans les trois lignes au-dessus de la lettre. */
const ACCENTS: Record<string, number[]> = {
  '\u0301': [0b00010, 0b00100], // aigu : É
  '\u0300': [0b01000, 0b00100], // grave : È
  '\u0302': [0b00100, 0b01010], // circonflexe : Ê
};
const LIGNES_ACCENT = 3;

/** La hauteur d'une ligne de texte, en points, accents compris. */
export const HAUTEUR_POINTS = LIGNES_ACCENT + 7;
/** Une lettre et l'espace qui la suit. */
export const LARGEUR_LETTRE = 6;

/**
 * Le dessin SVG des points allumés, à partir de la colonne donnée.
 * Chaque point est un trait presque vide : ses bouts ronds (strokeLinecap) font un petit disque.
 */
export function pointsAllumes(texte: string, premiereColonne: number, pas: number): string {
  let dessin = '';
  const allumer = (colonne: number, ligne: number) => {
    dessin += `M${((colonne + 0.5) * pas).toFixed(2)} ${((ligne + 0.5) * pas).toFixed(2)}h0.01`;
  };
  const rangee = (motif: number, gauche: number, ligne: number) => {
    for (let x = 0; x < 5; x++) if (motif & (0b10000 >> x)) allumer(gauche + x, ligne);
  };

  // NFD sépare une lettre de son accent : « É » devient « E » puis « ´ ».
  let gauche = premiereColonne;
  for (const signe of texte.toUpperCase().normalize('NFD')) {
    const accent = ACCENTS[signe];
    if (accent) {
      accent.forEach((motif, y) => rangee(motif, gauche - LARGEUR_LETTRE, y));
      continue;
    }
    LETTRES[signe]?.forEach((motif, y) => rangee(motif, gauche, LIGNES_ACCENT + y));
    gauche += LARGEUR_LETTRE;
  }
  return dessin;
}
