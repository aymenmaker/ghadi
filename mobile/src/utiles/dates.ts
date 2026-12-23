/**
 * L'API envoie des dates en heure locale, sans fuseau : « 2026-12-24T07:30:00 ».
 * On les lit morceau par morceau pour que 07:30 reste 07:30, quel que soit le réglage du téléphone.
 */
export function lireDate(texte: string): Date {
  const [annee, mois, jour, heures = 0, minutes = 0, secondes = 0] = texte.split(/[-T:]/).map(Number);
  return new Date(annee, mois - 1, jour, heures, minutes, secondes);
}

const deux = (n: number) => String(n).padStart(2, '0');

/** « 2026-12-24 » */
export const versJour = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

export function ajouterJours(d: Date, jours: number): Date {
  const copie = new Date(d);
  copie.setDate(copie.getDate() + jours);
  return copie;
}

/** Ajoute des minutes à une date de l'API, et rend le même format. */
export function ajouterMinutes(texte: string, minutes: number): string {
  const d = lireDate(texte);
  d.setMinutes(d.getMinutes() + minutes);
  return `${versJour(d)}T${deux(d.getHours())}:${deux(d.getMinutes())}:${deux(d.getSeconds())}`;
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
export const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MOIS_COURTS = ['Jan', 'Fév', 'Mars', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

export const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1);

/** « 07:30 » */
export const heure = (texte: string) => texte.slice(11, 16);

// Les fonctions suivantes dépendent de l'heure qu'il est. Dans un écran, on les prend
// dans useTemps() (voir horloge.ts) pour que le texte change tout seul quand le temps passe.

/** « Aujourd'hui », « Demain », « Jeudi 24 décembre » */
export function jourEnClair(texte: string, maintenant: Date): string {
  const jour = texte.slice(0, 10);
  if (jour === versJour(maintenant)) return "Aujourd'hui";
  if (jour === versJour(ajouterJours(maintenant, 1))) return 'Demain';
  if (jour === versJour(ajouterJours(maintenant, -1))) return 'Hier';
  const d = lireDate(jour);
  return `${majuscule(JOURS[d.getDay()])} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

/** « Hier », « Demain », « Jeu 24 » : pour une colonne étroite. Rien si c'est aujourd'hui. */
export function jourCourt(texte: string, maintenant: Date): string {
  const long = jourEnClair(texte, maintenant);
  if (long === "Aujourd'hui") return '';
  if (long === 'Demain' || long === 'Hier') return long;
  const d = lireDate(texte);
  return `${JOURS_COURTS[d.getDay()]} ${d.getDate()}`;
}

/** « 2026-07 » devient « Juil ». */
export const moisCourt = (texte: string) => MOIS_COURTS[Number(texte.slice(5, 7)) - 1];

/** « juin 2026 » */
export function moisEtAnnee(texte: string): string {
  const d = lireDate(texte);
  return `${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

/** 64 devient « 1 h 04 », 38 devient « 38 min ». */
export function duree(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return h ? `${h} h ${deux(minutes % 60)}` : `${minutes} min`;
}

/** « à l'instant », « il y a 5 min », « il y a 3 h », puis la date. */
export function ilYA(texte: string, maintenant: Date): string {
  const minutes = Math.floor((maintenant.getTime() - lireDate(texte).getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60) return `il y a ${Math.floor(minutes / 60)} h`;
  return jourEnClair(texte, maintenant).toLowerCase();
}

/** « maintenant », « dans 25 min », « dans 3 h », « dans 2 jours » ; null si l'heure est passée. */
export function dansCombien(texte: string, maintenant: Date): string | null {
  const minutes = Math.round((lireDate(texte).getTime() - maintenant.getTime()) / 60_000);
  if (minutes < 0) return null;
  if (minutes < 1) return 'maintenant';
  if (minutes < 60) return `dans ${minutes} min`;
  if (minutes < 24 * 60) return `dans ${duree(minutes)}`;
  const jours = Math.round(minutes / (24 * 60));
  return `dans ${jours} jour${jours > 1 ? 's' : ''}`;
}
