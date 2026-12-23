import type { ReactNode } from 'react';

const LETTRE = 'A-Za-zÀ-ÖØ-öø-ÿœŒ';
const INSECABLE = '\u00a0';

/** Les règles de la typographie française : l'espace insécable évite un « ? » ou un « DH » seul au début d'une ligne. */
export const typographie = (texte: string) =>
  texte
    .replace(new RegExp(`([${LETTRE}])'(?=[${LETTRE}])`, 'g'), '$1’')
    .replace(/ (?=[?!:;»%؟])/g, INSECABLE)
    .replace(/« /g, `«${INSECABLE}`)
    .replace(/(\d) (?=(DH|km|kg|min|h|places?)\b)/g, `$1${INSECABLE}`);

/**
 * Applique ces règles au contenu d'un <Texte>.
 * React envoie « {prix} DH » en deux morceaux, 16 et « DH » : on les recolle d'abord.
 */
export function mettreEnForme(contenu: ReactNode): ReactNode {
  if (typeof contenu === 'string') return typographie(contenu);
  if (!Array.isArray(contenu)) return contenu;

  const morceaux: ReactNode[] = [];
  for (const morceau of contenu as ReactNode[]) {
    const estTexte = typeof morceau === 'string' || typeof morceau === 'number';
    const dernier = morceaux.at(-1);
    if (estTexte && typeof dernier === 'string') morceaux[morceaux.length - 1] = dernier + morceau;
    else morceaux.push(estTexte ? String(morceau) : morceau);
  }
  return morceaux.map((morceau) => (typeof morceau === 'string' ? typographie(morceau) : morceau));
}
