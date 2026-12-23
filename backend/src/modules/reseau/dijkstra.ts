/**
 * Algorithme de Dijkstra : le chemin le plus rapide entre deux villes.
 *
 * Le réseau routier est un graphe : les villes sont les sommets, les tronçons de route
 * sont les arêtes, et le poids d'une arête est sa durée en minutes.
 */

export interface Arete {
  vers: number;
  km: number;
  minutes: number;
  route: string;
}

/** Pour chaque ville : la liste des routes qui en partent. */
export type Graphe = Map<number, Arete[]>;

/** Une ville traversée, avec la distance et la durée depuis le départ. */
export interface Passage {
  villeId: number;
  km: number;
  minutes: number;
  /** La route prise pour arriver dans cette ville (null au départ). */
  route: string | null;
}

export function plusCourtChemin(graphe: Graphe, depart: number, arrivee: number): Passage[] | null {
  /** Meilleure durée connue pour atteindre chaque ville. */
  const duree = new Map<number, number>([[depart, 0]]);
  /** Pour chaque ville : d'où l'on vient, et par quelle route. */
  const precedent = new Map<number, { depuis: number; arete: Arete }>();
  /** Les villes dont la durée est définitive. */
  const visitees = new Set<number>();

  let ville: number | null = depart;
  while (ville !== null && ville !== arrivee) {
    visitees.add(ville);

    // Est-ce plus rapide d'aller chez les voisins en passant par cette ville ?
    for (const arete of graphe.get(ville) ?? []) {
      const nouvelleDuree = duree.get(ville)! + arete.minutes;
      if (nouvelleDuree < (duree.get(arete.vers) ?? Infinity)) {
        duree.set(arete.vers, nouvelleDuree);
        precedent.set(arete.vers, { depuis: ville, arete });
      }
    }

    ville = plusProcheNonVisitee(duree, visitees);
  }

  if (ville === null) return null; // aucune route entre les deux villes
  return remonterLeChemin(precedent, depart, arrivee);
}

function plusProcheNonVisitee(duree: Map<number, number>, visitees: Set<number>): number | null {
  let meilleure: number | null = null;
  for (const [ville, minutes] of duree) {
    if (visitees.has(ville)) continue;
    if (meilleure === null || minutes < duree.get(meilleure)!) meilleure = ville;
  }
  return meilleure;
}

function remonterLeChemin(
  precedent: Map<number, { depuis: number; arete: Arete }>,
  depart: number,
  arrivee: number,
): Passage[] {
  // On part de l'arrivée et on revient en arrière jusqu'au départ.
  const aretes: Arete[] = [];
  for (let ville = arrivee; ville !== depart; ) {
    const { depuis, arete } = precedent.get(ville)!;
    aretes.unshift(arete);
    ville = depuis;
  }

  // Puis on additionne les kilomètres et les minutes dans le bon sens.
  const chemin: Passage[] = [{ villeId: depart, km: 0, minutes: 0, route: null }];
  for (const arete of aretes) {
    const avant = chemin[chemin.length - 1];
    chemin.push({
      villeId: arete.vers,
      km: avant.km + arete.km,
      minutes: avant.minutes + arete.minutes,
      route: arete.route,
    });
  }
  return chemin;
}
