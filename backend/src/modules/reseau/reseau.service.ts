import { lireTout } from '../../bd.ts';
import { introuvable, invalide } from '../../erreurs.ts';
import { prixConseille, prixMaximum } from '../../regles.ts';
import { plusCourtChemin, type Graphe } from './dijkstra.ts';

export interface Ville {
  id: number;
  nom: string;
  nomAr: string;
  region: string;
  latitude: number;
  longitude: number;
  couleur: string;
}

interface Troncon {
  a: number;
  b: number;
  km: number;
  minutes: number;
  route: string;
}

interface Reseau {
  villes: Map<number, Ville>;
  troncons: Troncon[];
  graphe: Graphe;
}

// Le réseau change très rarement : on le garde une minute en mémoire
// au lieu de le relire à chaque calcul d'itinéraire.
const DUREE_CACHE_MS = 60_000;
let cache: { reseau: Reseau; expire: number } | undefined;

export async function lireReseau(): Promise<Reseau> {
  if (cache && cache.expire > Date.now()) return cache.reseau;

  const [villes, troncons] = await Promise.all([
    lireTout<Ville>(
      'SELECT id, nom, nom_ar AS nomAr, region, latitude, longitude, couleur FROM villes ORDER BY nom',
    ),
    lireTout<Troncon>(
      'SELECT ville_a_id AS a, ville_b_id AS b, distance_km AS km, duree_min AS minutes, route FROM troncons',
    ),
  ]);

  const graphe: Graphe = new Map(villes.map((ville) => [ville.id, []]));
  for (const { a, b, km, minutes, route } of troncons) {
    // Une route se prend dans les deux sens : le graphe est non orienté.
    graphe.get(a)!.push({ vers: b, km, minutes, route });
    graphe.get(b)!.push({ vers: a, km, minutes, route });
  }

  const reseau = { villes: new Map(villes.map((ville) => [ville.id, ville])), troncons, graphe };
  cache = { reseau, expire: Date.now() + DUREE_CACHE_MS };
  return reseau;
}

export async function calculerItineraire(departId: number, arriveeId: number) {
  if (departId === arriveeId) throw invalide('Choisis deux villes différentes.');

  const { villes, graphe } = await lireReseau();
  if (!villes.has(departId) || !villes.has(arriveeId)) throw introuvable('Ville inconnue.');

  const chemin = plusCourtChemin(graphe, departId, arriveeId);
  if (!chemin) throw introuvable('Aucune route ne relie ces deux villes.');

  const { km, minutes } = chemin[chemin.length - 1];
  return {
    distanceKm: km,
    dureeMin: minutes,
    prixConseille: prixConseille(km),
    prixMaximum: prixMaximum(km),
    etapes: chemin.map((passage, ordre) => ({
      ordre,
      ville: villes.get(passage.villeId)!,
      km: passage.km,
      minutes: passage.minutes,
      route: passage.route,
    })),
  };
}

export async function listerVilles() {
  return [...(await lireReseau()).villes.values()];
}

/** Les villes et les routes, pour dessiner la carte dans l'application. */
export async function decrireReseau() {
  const { villes, troncons } = await lireReseau();
  return {
    villes: [...villes.values()],
    troncons: troncons.map(({ a, b, km, route }) => ({ a, b, km, route })),
  };
}

export const listerEtablissements = () =>
  lireTout<{ id: number; nom: string; ville: string }>(
    `SELECT e.id, e.nom, v.nom AS ville
     FROM etablissements e JOIN villes v ON v.id = e.ville_id
     ORDER BY e.nom`,
  );
