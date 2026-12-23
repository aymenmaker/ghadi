/** De la latitude et la longitude aux pixels de l'écran, pour les cartes dessinées par l'application. */

export interface Position {
  latitude: number;
  longitude: number;
}
export interface Point {
  x: number;
  y: number;
}

interface Taille {
  largeur: number;
  hauteur: number;
  margeX: number;
  margeY: number;
}

/**
 * Cadre la carte sur ces lieux, et renvoie la fonction qui place n'importe quel lieu dessus.
 * Un degré de longitude est plus court qu'un degré de latitude : on corrige avec le cosinus.
 */
export function cadrer(lieux: Position[], { largeur, hauteur, margeX, margeY }: Taille): (lieu: Position) => Point {
  const milieu = (lieux.reduce((somme, lieu) => somme + lieu.latitude, 0) / lieux.length) * (Math.PI / 180);
  const enX = (longitude: number) => longitude * Math.cos(milieu);
  const xs = lieux.map((lieu) => enX(lieu.longitude));
  const ys = lieux.map((lieu) => lieu.latitude);
  const [xMin, xMax, yMin, yMax] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const echelle = Math.min(
    (largeur - 2 * margeX) / Math.max(xMax - xMin, 0.35),
    (hauteur - 2 * margeY) / Math.max(yMax - yMin, 0.35),
  );
  return (lieu) => ({
    x: largeur / 2 + (enX(lieu.longitude) - (xMin + xMax) / 2) * echelle,
    y: hauteur / 2 - (lieu.latitude - (yMin + yMax) / 2) * echelle,
  });
}

/** Le rectangle occupé par un nom sur la carte. */
export interface Cadre {
  gauche: number;
  droite: number;
  haut: number;
  bas: number;
}

/**
 * Deux noms ne doivent jamais se toucher. On demande une place pour chaque nom, du plus important
 * au moins important : la réponse est « non » s'il n'y a plus de place.
 */
export function placerNoms(largeur: number, hauteur: number) {
  const occupes: Cadre[] = [];
  return (cadre: Cadre, obligatoire = false): boolean => {
    const dedans = cadre.gauche > 0 && cadre.droite < largeur && cadre.haut > 0 && cadre.bas < hauteur;
    const libre = occupes.every(
      (o) => cadre.droite < o.gauche || cadre.gauche > o.droite || cadre.bas < o.haut || cadre.haut > o.bas,
    );
    if (!obligatoire && !(dedans && libre)) return false;
    occupes.push(cadre);
    return true;
  };
}
