/**
 * Dans Ghadi, une date est un texte « 2026-12-24T07:30:00 », en heure locale et sans fuseau.
 * Un départ à 7 h 30 reste à 7 h 30, quel que soit le réglage du téléphone ou du serveur.
 */

/** MySQL écrit « 2026-12-24 07:30:00 » : on met le T de la norme ISO. */
export const iso = (dateMysql: string) => dateMysql.replace(' ', 'T');
export const isoOuNull = (dateMysql: string | null) => (dateMysql ? iso(dateMysql) : null);

/** Ajoute des minutes à une date locale. */
export function ajouterMinutes(dateLocale: string, minutes: number): string {
  // On calcule « comme si » c'était de l'UTC : aucun changement d'heure ne peut fausser le résultat.
  const date = new Date(`${iso(dateLocale)}${dateLocale.length === 16 ? ':00' : ''}Z`);
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return date.toISOString().slice(0, 19);
}

export const ajouterJours = (dateLocale: string, jours: number) => ajouterMinutes(dateLocale, jours * 24 * 60);

/** 1 = lundi … 7 = dimanche. */
export function jourDeLaSemaine(dateLocale: string): number {
  return new Date(`${dateLocale.slice(0, 10)}T00:00:00Z`).getUTCDay() || 7;
}

const formatJour = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** « jeudi 24 décembre à 07:30 », pour les notifications. */
export function enFrancais(dateLocale: string): string {
  const date = iso(dateLocale);
  return `${formatJour.format(new Date(`${date.slice(0, 10)}T00:00:00Z`))} à ${date.slice(11, 16)}`;
}
