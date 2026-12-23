/** Quelqu'un qui occupe un ou plusieurs sièges entre deux étapes du trajet. */
export interface Occupant {
  etapeMontee: number;
  etapeDescente: number;
  nbPlaces: number;
}

export interface Placement<T> {
  occupant: T;
  /** Le numéro du siège : 0, 1, 2… */
  siege: number;
}

/**
 * Donne un siège à chaque passager, en réutilisant les sièges libérés en route.
 *
 * C'est un problème de coloration de graphe : deux passagers sont reliés s'ils sont dans la
 * voiture en même temps, et une « couleur » est un siège. Comme ce sont des intervalles, la
 * méthode simple suffit : on prend les passagers dans l'ordre de montée, et on leur donne le
 * premier siège libre. Le nombre de sièges utilisés est alors le plus petit possible.
 */
export function placerSurLesSieges<T extends Occupant>(occupants: T[], nbSieges: number): Placement<T>[] {
  const libreAPartirDe = new Array<number>(nbSieges).fill(0);
  const placements: Placement<T>[] = [];

  for (const occupant of [...occupants].sort((a, b) => a.etapeMontee - b.etapeMontee)) {
    for (let i = 0; i < occupant.nbPlaces; i++) {
      const siege = libreAPartirDe.findIndex((etape) => etape <= occupant.etapeMontee);
      if (siege === -1) break;
      libreAPartirDe[siege] = occupant.etapeDescente;
      placements.push({ occupant, siege });
    }
  }
  return placements;
}

/**
 * Le nombre de places libres entre deux étapes : c'est le morceau de route le plus rempli qui compte.
 * (Même calcul que la fonction SQL fn_places_libres.)
 */
export const placesLibresSur = (etapes: { placesLibres: number }[], montee: number, descente: number) =>
  Math.max(0, Math.min(...etapes.slice(montee, descente).map((etape) => etape.placesLibres)));
