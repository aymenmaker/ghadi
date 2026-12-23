/** « 1 place », « 3 places » */
export const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

/** ['Adam', 'Aya', 'Omar'] devient « Adam, Aya et Omar ». */
export const enumerer = (mots: string[]) =>
  mots.length < 2 ? (mots[0] ?? '') : `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`;

/** « Fès » et « fes » deviennent tous les deux « fes » : la recherche ignore les accents. */
export const sansAccent = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** 4.6 devient « 4,6 ». */
export const note = (valeur: number) => valeur.toFixed(1).replace('.', ',');

/** 12750 devient « 12 750 ». */
export const nombre = (valeur: number) => String(Math.round(valeur)).replace(/\B(?=(\d{3})+$)/g, '\u202f');

/** « 0612345678 » devient « 06 12 34 56 78 ». */
export const telephone = (numero: string) => numero.replace(/(\d{2})(?=\d)/g, '$1 ');
