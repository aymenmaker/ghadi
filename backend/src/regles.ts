/**
 * Les règles métier de Ghadi.
 * Elles sont toutes ici : pour changer une règle, on ne touche qu'à ce fichier.
 */
export const REGLES = {
  /** Prix proposé au conducteur, en dirhams par kilomètre et par place. */
  prixConseilleParKm: 0.4,
  /** Plafond : on partage les frais, on ne fait pas de bénéfice. */
  prixMaximumParKm: 0.7,

  /**
   * Hypothèse : une petite voiture émet environ 120 g de CO₂ par kilomètre.
   * Un passager transporté = une voiture de moins sur cette distance.
   */
  co2KgParKm: 0.12,

  /** Un trajet se publie au moins 5 minutes et au plus 60 jours à l'avance. */
  publicationMinutesMin: 5,
  publicationJoursMax: 60,

  /** On peut scanner les billets et démarrer 60 minutes avant l'heure prévue. */
  embarquementMinutesAvant: 60,

  /** Un trajet régulier se répète au maximum 8 semaines. */
  repetitionSemainesMax: 8,

  /** Durée de vie des jetons de connexion. */
  jetonAccesMinutes: 15,
  jetonRafraichissementJours: 30,
} as const;

/** Arrondi à 5 DH, plus pratique pour payer en espèces. */
export function prixConseille(km: number): number {
  return Math.max(5, Math.round((km * REGLES.prixConseilleParKm) / 5) * 5);
}

export function prixMaximum(km: number): number {
  return Math.max(10, Math.ceil(km * REGLES.prixMaximumParKm));
}
