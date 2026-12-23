import { describe, expect, it } from 'vitest';
import { plusCourtChemin, type Graphe } from '../src/modules/reseau/dijkstra.ts';

/** Construit un petit graphe à partir de [ville, ville, km, minutes]. */
function graphe(...routes: [number, number, number, number][]): Graphe {
  const g: Graphe = new Map();
  for (const [a, b, km, minutes] of routes) {
    g.set(a, [...(g.get(a) ?? []), { vers: b, km, minutes, route: `R${a}${b}` }]);
    g.set(b, [...(g.get(b) ?? []), { vers: a, km, minutes, route: `R${a}${b}` }]);
  }
  return g;
}

describe('Dijkstra', () => {
  it('choisit le chemin le plus rapide, même s’il est plus long en kilomètres', () => {
    // Direct : 50 km en 90 min. Par la ville 2 : 70 km en 60 min.
    const g = graphe([1, 3, 50, 90], [1, 2, 40, 35], [2, 3, 30, 25]);
    expect(plusCourtChemin(g, 1, 3)).toEqual([
      { villeId: 1, km: 0, minutes: 0, route: null },
      { villeId: 2, km: 40, minutes: 35, route: 'R12' },
      { villeId: 3, km: 70, minutes: 60, route: 'R23' },
    ]);
  });

  it('corrige une durée déjà trouvée quand un meilleur chemin apparaît', () => {
    // La ville 4 est d'abord atteinte en 100 min, puis en 30 min par 2 et 3.
    const g = graphe([1, 4, 10, 100], [1, 2, 10, 10], [2, 3, 10, 10], [3, 4, 10, 10]);
    const chemin = plusCourtChemin(g, 1, 4)!;
    expect(chemin.map((p) => p.villeId)).toEqual([1, 2, 3, 4]);
    expect(chemin.at(-1)!.minutes).toBe(30);
  });

  it('marche dans les deux sens', () => {
    const g = graphe([1, 2, 38, 40], [2, 3, 33, 26]);
    const aller = plusCourtChemin(g, 1, 3)!;
    const retour = plusCourtChemin(g, 3, 1)!;
    expect(retour.map((p) => p.villeId)).toEqual(aller.map((p) => p.villeId).reverse());
    expect(retour.at(-1)!.km).toBe(aller.at(-1)!.km);
  });

  it('renvoie null si aucune route ne relie les villes', () => {
    expect(plusCourtChemin(graphe([1, 2, 10, 10], [3, 4, 10, 10]), 1, 4)).toBeNull();
  });
});
