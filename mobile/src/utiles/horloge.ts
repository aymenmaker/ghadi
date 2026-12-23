import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { dansCombien, ilYA, jourCourt, jourEnClair } from './dates';

/**
 * Une seule horloge pour toute l'application.
 *
 * Sans elle, « dans 25 min » resterait affiché jusqu'au prochain chargement : React ne redessine
 * un composant que si une donnée change, et l'heure qui passe n'en est pas une.
 */
const INTERVALLE_MS = 30_000;

let maintenant = new Date();
let minuterie: ReturnType<typeof setInterval> | undefined;
const abonnes = new Set<() => void>();

function avancer() {
  maintenant = new Date();
  abonnes.forEach((prevenir) => prevenir());
}

/** La minuterie ne tourne que si au moins un composant affiche l'heure. */
function abonner(prevenir: () => void) {
  if (abonnes.size === 0) {
    maintenant = new Date();
    minuterie = setInterval(avancer, INTERVALLE_MS);
  }
  abonnes.add(prevenir);
  return () => {
    abonnes.delete(prevenir);
    if (abonnes.size === 0) clearInterval(minuterie);
  };
}

// Au retour dans l'application, l'heure a pu beaucoup avancer.
AppState.addEventListener('change', (etat) => {
  if (etat === 'active') avancer();
});

const lire = () => maintenant;

/** L'heure actuelle, et les textes qui en dépendent. */
export function useTemps() {
  const instant = useSyncExternalStore(abonner, lire, lire);
  return {
    maintenant: instant,
    /** « Aujourd'hui », « Demain », « Jeudi 24 décembre » */
    jourEnClair: (texte: string) => jourEnClair(texte, instant),
    /** « Demain », « Jeu 24 », ou rien si c'est aujourd'hui */
    jourCourt: (texte: string) => jourCourt(texte, instant),
    /** « dans 25 min », ou null si l'heure est passée */
    dansCombien: (texte: string) => dansCombien(texte, instant),
    /** « il y a 5 min » */
    ilYA: (texte: string) => ilYA(texte, instant),
  };
}
