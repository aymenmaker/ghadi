/**
 * npm run generer-demo : fabrique database/04_donnees_demo.sql
 *
 * Tu n'as pas besoin de lancer ce script : le fichier SQL est déjà fourni.
 * Il montre comment les données de démonstration ont été créées, avec le vrai calcul
 * d'itinéraire. Toutes les dates sont écrites par rapport à aujourd'hui (@J), donc les
 * trajets « à venir » sont toujours à venir, quel que soit le jour de l'installation.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pool } from '../src/bd.ts';
import { DOSSIER_BACKEND } from '../src/config.ts';
import { calculerItineraire, listerEtablissements, listerVilles } from '../src/modules/reseau/reseau.service.ts';
import { creerCodeBillet, hacherMotDePasse } from '../src/securite.ts';

const MOT_DE_PASSE = 'Ghadi2026!';

// ----- Hasard reproductible : le même fichier à chaque lancement --------------

let graine = 20261222;
function hasard(): number {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min: number, max: number) => min + Math.floor(hasard() * (max - min + 1));
const parmi = <T>(liste: readonly T[]): T => liste[Math.floor(hasard() * liste.length)];
const melanger = <T>(liste: readonly T[]): T[] =>
  liste.map((valeur) => ({ valeur, cle: hasard() })).sort((a, b) => a.cle - b.cle).map(({ valeur }) => valeur);

// ----- SQL -------------------------------------------------------------------

type Brut = { sql: string };
const brut = (sql: string): Brut => ({ sql });
type Valeur = string | number | boolean | null | Brut;

function versSql(valeur: Valeur): string {
  if (valeur === null) return 'NULL';
  if (typeof valeur === 'object') return valeur.sql;
  if (typeof valeur === 'boolean') return valeur ? 'TRUE' : 'FALSE';
  if (typeof valeur === 'number') return String(valeur);
  return `'${valeur.replace(/'/g, "''")}'`;
}

/** « il y a 3 jours à 07:15 » devient @J - INTERVAL 3 DAY + INTERVAL 435 MINUTE. */
function moment(jours: number, minutes: number): Brut {
  const jour = jours === 0 ? '@J' : `@J ${jours < 0 ? '-' : '+'} INTERVAL ${Math.abs(jours)} DAY`;
  return brut(`${jour} + INTERVAL ${minutes} MINUTE`);
}

const sortie: string[] = [];
const titre = (texte: string) => sortie.push('', `-- ${texte}`);
function inserer(table: string, colonnes: string[], lignes: Valeur[][]) {
  // Par paquets de 40 lignes, pour garder un fichier facile à lire.
  for (let i = 0; i < lignes.length; i += 40) {
    const valeurs = lignes.slice(i, i + 40).map((ligne) => `  (${ligne.map(versSql).join(', ')})`);
    sortie.push(`INSERT INTO ${table} (${colonnes.join(', ')}) VALUES`, `${valeurs.join(',\n')};`);
  }
}

// ----- Les personnes ---------------------------------------------------------

const villes = new Map((await listerVilles()).map((v) => [v.nom, v.id]));
const ecoles = new Map((await listerEtablissements()).map((e) => [e.nom, e.id]));
const ville = (nom: string) => villes.get(nom) ?? (() => { throw new Error(`Ville inconnue : ${nom}`); })();
const ecole = (nom: string) => ecoles.get(nom) ?? (() => { throw new Error(`École inconnue : ${nom}`); })();

interface Personne {
  id: number;
  prenom: string;
  nom: string;
  genre: 'femme' | 'homme';
  ecole: string;
  bio: string | null;
}

const fiches: [string, string, 'femme' | 'homme', string, string | null][] = [
  ['Yassine', 'El Amrani', 'homme', 'EMSI Casablanca', 'Je fais Berrechid, Casablanca tous les jours. Départ à l’heure, musique douce le matin.'],
  ['Salma', 'Bennani', 'femme', 'EMSI Casablanca', 'Étudiante en 4e année. Je révise souvent pendant le trajet.'],
  ['Imane', 'Tazi', 'femme', 'Université Mohammed V Rabat', 'Conductrice prudente. Je propose des trajets entre femmes le dimanche soir.'],
  ['Omar', 'Idrissi', 'homme', 'ENSEM Casablanca', 'J’aime parler de foot et de code.'],
  ['Hajar', 'Ouazzani', 'femme', 'ENCG Settat', null],
  ['Mehdi', 'Berrada', 'homme', 'EMSI Marrakech', 'Marrakech, Casablanca presque tous les week-ends.'],
  ['Zineb', 'Chraibi', 'femme', 'ENSA Kénitra', 'Voiture propre, trajet calme.'],
  ['Anas', 'Lahlou', 'homme', 'INPT Rabat', null],
  ['Nour', 'Fassi', 'femme', 'ENSA Fès', 'Je rentre à Fès un week-end sur deux.'],
  ['Hamza', 'Sabri', 'homme', 'FST Settat', 'Toujours en avance au rendez-vous.'],
  ['Kenza', 'Alaoui', 'femme', 'EMSI Rabat', null],
  ['Ayoub', 'Naciri', 'homme', 'ENSA Tanger', 'Tanger, Rabat en 2 h 45. Pause café à Larache si vous voulez.'],
  ['Meryem', 'Kabbaj', 'femme', 'Université Hassan II Casablanca', null],
  ['Reda', 'Benjelloun', 'homme', 'ENSAM Meknès', 'Grand coffre, bagages acceptés.'],
  ['Sara', 'Mansouri', 'femme', 'FST Mohammedia', null],
  ['Ilyas', 'Zouhair', 'homme', 'ENSA El Jadida', 'El Jadida, Casablanca le lundi et le vendredi.'],
  ['Fatima Zahra', 'Rami', 'femme', 'ENSA Berrechid', 'Je cherche surtout le matin vers Casablanca.'],
  ['Soufiane', 'Hakimi', 'homme', 'ENSA Khouribga', null],
  ['Aya', 'Belkadi', 'femme', 'Université Cadi Ayyad Marrakech', null],
  ['Bilal', 'Moussaoui', 'homme', 'Université Ibn Zohr Agadir', 'Agadir, Marrakech : belle route, bonne ambiance.'],
  ['Hiba', 'Squalli', 'femme', 'Université Al Akhawayn Ifrane', null],
  ['Karim', 'Ziani', 'homme', 'ENSA Oujda', null],
  ['Douae', 'Cherkaoui', 'femme', 'ENSIAS Rabat', null],
  ['Adam', 'Filali', 'homme', 'ENCG Casablanca', 'Première année, je découvre le covoiturage.'],
];

// Le compte 1 est l'administrateur ; les étudiants commencent à 2.
const personnes: Personne[] = fiches.map(([prenom, nom, genre, nomEcole, bio], i) => ({
  id: i + 2,
  prenom,
  nom,
  genre,
  ecole: nomEcole,
  bio,
}));
const parPrenom = (prenom: string) => personnes.find((p) => p.prenom === prenom)!;
/** Deux comptes tout neufs, pour le compteur « nouveaux cette semaine » de l'administrateur. */
const inscritIlYa = (p: Personne) => (p.prenom === 'Adam' ? 4 : p.prenom === 'Douae' ? 2 : 170);

/** Inscrits cette semaine, ils voyagent aujourd'hui pour la première fois. [prénom, nom, genre, école, inscription en minutes] */
const arrivants = (
  [
    ['Ghita', 'Amrani', 'femme', 'EMSI Marrakech', 6 * 24 * 60],
    ['Walid', 'Saidi', 'homme', 'Université Cadi Ayyad Marrakech', 5 * 24 * 60 + 300],
    ['Rim', 'Haddad', 'femme', 'ENSIAS Rabat', 4 * 24 * 60 + 200],
    ['Othmane', 'Lazrak', 'homme', 'EMSI Rabat', 3 * 24 * 60 + 420],
    ['Chaimae', 'Bouzid', 'femme', 'Université Mohammed V Rabat', 2 * 24 * 60 + 90],
    ['Zakaria', 'Tahiri', 'homme', 'EMSI Marrakech', 30 * 60],
    ['Lina', 'Benkirane', 'femme', 'INPT Rabat', 9 * 60],
    ['Marouane', 'Jabri', 'homme', 'ENSA Tanger', 65],
  ] as [string, string, 'femme' | 'homme', string, number][]
).map(([prenom, nom, genre, nomEcole, minutes], i) => ({
  personne: { id: personnes.length + 2 + i, prenom, nom, genre, ecole: nomEcole, bio: null } as Personne,
  minutes,
}));
/** Cherche parmi tout le monde, nouveaux compris. */
const trouver = (prenom: string) => [...personnes, ...arrivants.map((a) => a.personne)].find((p) => p.prenom === prenom)!;
const adresse = (prenom: string) =>
  `${prenom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '.')}@ghadi.test`;

const voitures: [string, string, string, string, string, number][] = [
  ['Yassine', 'Dacia', 'Logan', 'Grise', '48213-B-6', 4],
  ['Imane', 'Renault', 'Clio', 'Blanche', '71502-A-1', 3],
  ['Omar', 'Peugeot', '208', 'Noire', '15874-D-6', 3],
  ['Hajar', 'Hyundai', 'i10', 'Rouge', '30961-A-13', 3],
  ['Mehdi', 'Dacia', 'Duster', 'Marron', '66120-B-26', 4],
  ['Zineb', 'Kia', 'Picanto', 'Bleue', '20457-A-59', 3],
  ['Nour', 'Volkswagen', 'Polo', 'Grise', '91834-A-15', 4],
  ['Hamza', 'Dacia', 'Sandero', 'Blanche', '55290-A-13', 4],
  ['Ayoub', 'Toyota', 'Yaris', 'Argent', '83316-B-40', 3],
  ['Reda', 'Citroën', 'Berlingo', 'Bleue', '12748-A-17', 4],
  ['Ilyas', 'Renault', 'Symbol', 'Noire', '39605-A-28', 4],
  ['Soufiane', 'Fiat', 'Tipo', 'Blanche', '27431-A-24', 4],
  ['Bilal', 'Dacia', 'Lodgy', 'Verte', '64088-A-33', 6],
];
const vehiculeDe = (prenom: string) => {
  const i = voitures.findIndex(([proprietaire]) => proprietaire === prenom);
  return { id: i + 1, places: voitures[i][5] };
};

// ----- Les lignes régulières -------------------------------------------------

interface Ligne {
  conducteur: string;
  de: string;
  vers: string;
  minute: number; // depuis minuit
  rdv: string;
  depose: string;
  auto?: boolean;
  femmes?: boolean;
  bagage?: boolean;
  fumeur?: boolean;
  musique?: boolean;
  commentaire?: string;
}

const h = (heures: number, minutes = 0) => heures * 60 + minutes;
const GARE = 'Devant la gare';

const lignes: Ligne[] = [
  { conducteur: 'Yassine', de: 'Berrechid', vers: 'Casablanca', minute: h(7, 15), rdv: 'Gare de Berrechid, côté parking', depose: 'EMSI, entrée principale', commentaire: 'Je pars à 07:15 précises. Cours à 08:30.' },
  { conducteur: 'Yassine', de: 'Casablanca', vers: 'Berrechid', minute: h(18, 15), rdv: 'EMSI, entrée principale', depose: 'Gare de Berrechid', auto: true },
  { conducteur: 'Hamza', de: 'Settat', vers: 'Casablanca', minute: h(6, 45), rdv: 'Université Hassan Ier, entrée principale', depose: 'Gare Casa Voyageurs', auto: true },
  { conducteur: 'Hamza', de: 'Casablanca', vers: 'Settat', minute: h(17, 30), rdv: 'Gare Casa Voyageurs', depose: 'Université Hassan Ier' },
  { conducteur: 'Omar', de: 'Casablanca', vers: 'Rabat', minute: h(8), rdv: 'Gare Casa Voyageurs', depose: 'Gare Rabat Agdal', commentaire: 'Une petite pause possible à Bouznika.' },
  { conducteur: 'Imane', de: 'Rabat', vers: 'Casablanca', minute: h(17), rdv: 'Gare Rabat Agdal', depose: 'Gare Casa Voyageurs', femmes: true, commentaire: 'Trajet entre femmes, conduite calme.' },
  { conducteur: 'Imane', de: 'Casablanca', vers: 'Rabat', minute: h(19), rdv: 'Gare Casa Voyageurs', depose: 'Gare Rabat Agdal', femmes: true },
  { conducteur: 'Mehdi', de: 'Casablanca', vers: 'Marrakech', minute: h(15, 30), rdv: 'Gare de l’Oasis', depose: 'Gare de Marrakech', bagage: true, commentaire: 'Grand coffre. Je peux m’arrêter à Settat et à Benguerir.' },
  { conducteur: 'Mehdi', de: 'Marrakech', vers: 'Casablanca', minute: h(16), rdv: 'Gare de Marrakech', depose: 'Gare de l’Oasis', bagage: true },
  { conducteur: 'Zineb', de: 'Kénitra', vers: 'Rabat', minute: h(7, 30), rdv: 'Gare de Kénitra', depose: 'Gare Rabat Ville', auto: true },
  { conducteur: 'Nour', de: 'Fès', vers: 'Rabat', minute: h(14), rdv: 'Gare de Fès', depose: 'Gare Rabat Agdal', bagage: true },
  { conducteur: 'Nour', de: 'Rabat', vers: 'Fès', minute: h(15), rdv: 'Gare Rabat Agdal', depose: 'Gare de Fès', bagage: true, commentaire: 'Je rentre pour le week-end. Une valise par personne.' },
  { conducteur: 'Ayoub', de: 'Tanger', vers: 'Rabat', minute: h(9), rdv: 'Gare de Tanger Ville', depose: 'Gare Rabat Agdal', bagage: true },
  { conducteur: 'Ayoub', de: 'Rabat', vers: 'Tanger', minute: h(16, 30), rdv: 'Gare Rabat Agdal', depose: 'Gare de Tanger Ville', bagage: true },
  { conducteur: 'Reda', de: 'Meknès', vers: 'Casablanca', minute: h(13), rdv: 'Gare de Meknès Amir Abdelkader', depose: 'Gare Casa Voyageurs', bagage: true, auto: true },
  { conducteur: 'Reda', de: 'Casablanca', vers: 'Meknès', minute: h(17), rdv: 'Gare Casa Voyageurs', depose: 'Gare de Meknès', bagage: true, auto: true },
  { conducteur: 'Ilyas', de: 'El Jadida', vers: 'Casablanca', minute: h(7), rdv: 'Université Chouaïb Doukkali', depose: 'Gare de l’Oasis', fumeur: true },
  { conducteur: 'Ilyas', de: 'Casablanca', vers: 'El Jadida', minute: h(18), rdv: 'Gare de l’Oasis', depose: 'Université Chouaïb Doukkali', fumeur: true },
  { conducteur: 'Soufiane', de: 'Khouribga', vers: 'Casablanca', minute: h(6, 30), rdv: 'ENSA Khouribga', depose: 'Gare Casa Voyageurs' },
  { conducteur: 'Soufiane', de: 'Casablanca', vers: 'Béni Mellal', minute: h(14, 30), rdv: 'Gare Casa Voyageurs', depose: 'Gare routière de Béni Mellal', bagage: true },
  { conducteur: 'Bilal', de: 'Agadir', vers: 'Marrakech', minute: h(10), rdv: 'Université Ibn Zohr', depose: 'Gare de Marrakech', bagage: true, auto: true },
  { conducteur: 'Bilal', de: 'Marrakech', vers: 'Agadir', minute: h(17), rdv: 'Gare de Marrakech', depose: 'Université Ibn Zohr', bagage: true, auto: true },
  { conducteur: 'Hajar', de: 'Settat', vers: 'Marrakech', minute: h(9, 30), rdv: GARE, depose: 'Gare de Marrakech', musique: false },
];

// ----- Génération des trajets ------------------------------------------------

interface Trajet {
  id: number;
  ligne: Ligne;
  jour: number; // 0 = aujourd'hui
  minute: number;
  depart: Brut;
  statut: 'planifie' | 'en_cours' | 'termine' | 'annule';
  prix: number;
  places: number;
  itineraire: Awaited<ReturnType<typeof calculerItineraire>>;
}
interface Reservation {
  trajet: Trajet;
  passager: Personne;
  montee: number;
  descente: number;
  places: number;
  statut: string;
  message: string | null;
  /** Pour une voiture d'aujourd'hui : réservée il y a combien de minutes. Hier par défaut. */
  ilYA?: number;
}

const trajets: Trajet[] = [];
const reservations: Reservation[] = [];

async function ajouterTrajet(ligne: Ligne, jour: number, statut: Trajet['statut'], depart?: Brut): Promise<Trajet> {
  const itineraire = await calculerItineraire(ville(ligne.de), ville(ligne.vers));
  const trajet: Trajet = {
    id: trajets.length + 1,
    ligne,
    jour,
    minute: ligne.minute,
    depart: depart ?? moment(jour, ligne.minute),
    statut,
    prix: Math.min(itineraire.prixMaximum, itineraire.prixConseille + parmi([-5, 0, 0, 0, 5]) || 5),
    places: vehiculeDe(ligne.conducteur).places - (hasard() < 0.25 ? 1 : 0),
    itineraire,
  };
  if (trajet.prix < 5) trajet.prix = 5;
  trajets.push(trajet);
  return trajet;
}

const libres = (t: Trajet, montee: number, descente: number) => {
  let max = 0;
  for (let e = montee; e < descente; e++) {
    const prises = reservations
      .filter((r) => r.trajet === t && r.montee <= e && r.descente > e && !['en_attente', 'refusee', 'annulee'].includes(r.statut))
      .reduce((total, r) => total + r.places, 0);
    max = Math.max(max, prises);
  }
  return t.places - max;
};

/** Personne n'est dans deux voitures le même jour à des heures proches. */
const estLibre = (p: Personne, t: Trajet) =>
  p.prenom !== t.ligne.conducteur &&
  t.jour > -inscritIlYa(p) &&
  (!t.ligne.femmes || p.genre === 'femme') &&
  !reservations.some((r) => r.passager === p && r.trajet.jour === t.jour && Math.abs(r.trajet.minute - t.minute) < 300) &&
  !trajets.some((a) => a.ligne.conducteur === p.prenom && a.jour === t.jour && Math.abs(a.minute - t.minute) < 300);

function ajouterReservation(t: Trajet, passager: Personne, statut: string, options: Partial<Reservation> = {}) {
  const derniere = t.itineraire.etapes.length - 1;
  const r: Reservation = { trajet: t, passager, montee: 0, descente: derniere, places: 1, statut, message: null, ...options };
  if (libres(t, r.montee, r.descente) >= r.places) reservations.push(r);
  return r;
}

const salma = parPrenom('Salma');
const yassine = parPrenom('Yassine');

// Le passé : 5 mois et demi de trajets terminés, de plus en plus nombreux.
for (let jour = -165; jour < 0; jour++) {
  const recent = 1 + (165 + jour) / 165; // 1 au début, 2 à la fin
  // Les deux dernières semaines sont bien remplies : c'est ce que montre le graphique de l'administrateur.
  const frequence = jour >= -14 ? 0.3 : 0.022 * recent;
  for (const ligne of lignes) {
    if (hasard() > frequence) continue;
    const annule = hasard() < 0.05;
    const t = await ajouterTrajet(ligne, jour, annule ? 'annule' : 'termine');
    const candidats = melanger(personnes).filter((p) => estLibre(p, t));
    // Salma voyage souvent : son écran « Impact » a ainsi de vraies données.
    if (estLibre(salma, t) && hasard() < (jour >= -14 ? 0.08 : 0.35)) candidats.unshift(salma);
    else if (jour >= -14 && candidats.includes(salma)) candidats.splice(candidats.indexOf(salma), 1);
    for (const passager of [...new Set(candidats)].slice(0, entre(1, t.places))) {
      const derniere = t.itineraire.etapes.length - 1;
      const montee = derniere > 1 && hasard() < 0.25 ? entre(0, derniere - 1) : 0;
      const descente = derniere > 1 && hasard() < 0.25 ? entre(montee + 1, derniere) : derniere;
      ajouterReservation(t, passager, annule ? 'annulee' : hasard() < 0.04 ? 'absente' : 'terminee', { montee, descente });
    }
  }
}
const dernierPasse = trajets.length;

// L'avenir : 12 jours de trajets publiés.
for (let jour = 1; jour <= 12; jour++) {
  for (const ligne of lignes) {
    const quotidien = ['Berrechid', 'Settat', 'Kénitra'].includes(ligne.de) || ligne.vers === 'Berrechid';
    if (hasard() > (quotidien ? 0.7 : 0.42)) continue;
    const t = await ajouterTrajet(ligne, jour, 'planifie');
    for (const passager of melanger(personnes).filter((p) => p !== salma && estLibre(p, t)).slice(0, entre(0, t.places - 1))) {
      const derniere = t.itineraire.etapes.length - 1;
      const montee = derniere > 1 && hasard() < 0.35 ? entre(0, derniere - 1) : 0;
      const descente = derniere > 1 && hasard() < 0.35 ? entre(montee + 1, derniere) : derniere;
      const enAttente = !ligne.auto && hasard() < 0.35;
      ajouterReservation(t, passager, enAttente ? 'en_attente' : 'confirmee', { montee, descente });
    }
  }
}

// Le trajet de la démonstration : il part dans 40 minutes, on peut scanner et démarrer tout de suite.
const matin: Ligne = {
  ...lignes[0],
  de: 'Casablanca',
  vers: 'Settat',
  rdv: 'EMSI, entrée principale',
  depose: 'Université Hassan Ier',
  commentaire: 'Je passe par Berrechid. Un petit sac par personne.',
};
const demo = await ajouterTrajet(matin, 0, 'planifie', brut('@BIENTOT'));
demo.prix = 30;
demo.places = 3;
ajouterReservation(demo, salma, 'confirmee', { montee: 0, descente: 1 });
ajouterReservation(demo, parPrenom('Adam'), 'confirmee', { montee: 0, descente: 2 });
ajouterReservation(demo, parPrenom('Fatima Zahra'), 'confirmee', { montee: 1, descente: 2 });
ajouterReservation(demo, parPrenom('Meryem'), 'en_attente', { message: 'Salam ! J’ai juste un sac à dos. C’est encore possible ?', ilYA: 21 });
ajouterReservation(demo, parPrenom('Anas'), 'en_attente', { montee: 1, descente: 2, message: 'Je monte à Berrechid, près de la gare.', ilYA: 38 });

// Le reste d'aujourd'hui, quelle que soit l'heure d'installation : des voitures déjà en route,
// qui bougent sur la carte de l'administrateur, et d'autres qui partent bientôt.
// Les passagers sont choisis à la main : personne n'est dans deux voitures en même temps.
interface Aujourdhui {
  conducteur: string;
  de: string;
  vers: string;
  /** En minutes par rapport au trajet de la démonstration (négatif = déjà partie). */
  decalage: number;
  passagers: string[];
}
const aujourdhui: Aujourdhui[] = [
  { conducteur: 'Soufiane', de: 'Casablanca', vers: 'Béni Mellal', decalage: -95, passagers: ['Karim', 'Sara', 'Zakaria'] },
  { conducteur: 'Hajar', de: 'Settat', vers: 'Marrakech', decalage: -70, passagers: ['Kenza', 'Walid'] },
  { conducteur: 'Zineb', de: 'Kénitra', vers: 'Casablanca', decalage: -60, passagers: ['Aya'] },
  { conducteur: 'Mehdi', de: 'Casablanca', vers: 'Marrakech', decalage: 20, passagers: ['Ghita'] },
  { conducteur: 'Nour', de: 'Fès', vers: 'Rabat', decalage: 30, passagers: ['Lina', 'Hiba'] },
  { conducteur: 'Omar', de: 'Casablanca', vers: 'Rabat', decalage: 35, passagers: ['Othmane', 'Rim'] },
  { conducteur: 'Ayoub', de: 'Rabat', vers: 'Tanger', decalage: 50, passagers: ['Marouane'] },
  { conducteur: 'Hamza', de: 'Settat', vers: 'Casablanca', decalage: 60, passagers: [] },
  { conducteur: 'Ilyas', de: 'Casablanca', vers: 'El Jadida', decalage: 65, passagers: ['Douae'] },
  // Passe par Rabat : il apparaît aussi dans « Casablanca vers Rabat ».
  { conducteur: 'Reda', de: 'Casablanca', vers: 'Meknès', decalage: 80, passagers: [] },
  { conducteur: 'Bilal', de: 'Marrakech', vers: 'Agadir', decalage: 90, passagers: [] },
  { conducteur: 'Imane', de: 'Casablanca', vers: 'Rabat', decalage: 125, passagers: ['Chaimae'] },
];
for (const { conducteur, de, vers, decalage, passagers } of aujourdhui) {
  const siennes = lignes.filter((l) => l.conducteur === conducteur);
  const ligne = siennes.find((l) => l.de === de && l.vers === vers) ?? { ...siennes[0], de, vers, rdv: `Gare de ${de}`, depose: `Gare de ${vers}` };
  const enRoute = decalage < 0;
  const t = await ajouterTrajet(
    { ...ligne, minute: demo.minute + decalage },
    0,
    enRoute ? 'en_cours' : 'planifie',
    brut(`@BIENTOT ${enRoute ? '-' : '+'} INTERVAL ${Math.abs(decalage)} MINUTE`),
  );
  for (const prenom of passagers) {
    // Une personne qui vient de s'inscrire réserve quelques minutes après.
    const inscrit = arrivants.find((a) => a.personne.prenom === prenom)?.minutes ?? Infinity;
    ajouterReservation(t, trouver(prenom), enRoute ? 'embarquee' : 'confirmee', {
      ilYA: inscrit < 24 * 60 ? inscrit - 17 : undefined,
    });
  }
}

// Les réservations les plus récentes ont les plus grands numéros, comme dans une vraie base.
reservations.sort((a, b) => (b.ilYA ?? 1e9) - (a.ilYA ?? 1e9));

// ----- Écriture du fichier ---------------------------------------------------

sortie.push(
  '-- =====================================================================',
  '--  GHADI, covoiturage étudiant',
  '--  Fichier 4 / 4 : les données de démonstration (personnes inventées)',
  '--',
  '--  Mot de passe de tous les comptes : Ghadi2026!',
  '--     yassine@ghadi.test   conducteur',
  '--     salma@ghadi.test     passagère',
  '--     admin@ghadi.test     administrateur',
  '--',
  '--  Les dates sont calculées à partir d’aujourd’hui : relance ce fichier',
  '--  (ou « npm run bd ») juste avant une présentation.',
  '--  Ce fichier est fabriqué par backend/scripts/generer-demo.ts.',
  '-- =====================================================================',
  '',
  'SET NAMES utf8mb4;',
  'USE ghadi;',
  '',
  'SET @J = CAST(CURDATE() AS DATETIME);',
  '-- Dans 40 minutes, arrondi aux 5 minutes suivantes.',
  'SET @BIENTOT = FROM_UNIXTIME(CEIL(UNIX_TIMESTAMP(NOW() + INTERVAL 40 MINUTE) / 300) * 300);',
);

// Une nouvelle graine : ajouter une voiture plus haut ne change pas les avis et les notes plus bas.
graine = -541041032;

const hash = await hacherMotDePasse(MOT_DE_PASSE);
titre('Les comptes');
sortie.push(`SET @MOT_DE_PASSE = '${hash}';`);
inserer(
  'utilisateurs',
  ['id', 'prenom', 'nom', 'email', 'telephone', 'mot_de_passe_hash', 'genre', 'role', 'etablissement_id', 'bio', 'cree_le'],
  [
    [1, 'Équipe', 'Ghadi', 'admin@ghadi.test', '0600000000', brut('@MOT_DE_PASSE'), 'homme', 'admin', null, null, moment(-240, h(9))],
    ...personnes.map((p): Valeur[] => [
      p.id,
      p.prenom,
      p.nom,
      adresse(p.prenom),
      `06${String(p.id).padStart(8, '0')}`,
      brut('@MOT_DE_PASSE'),
      p.genre,
      'etudiant',
      ecole(p.ecole),
      p.bio,
      moment(-(inscritIlYa(p) < 170 ? inscritIlYa(p) : entre(170, 230)), h(entre(8, 22))),
    ]),
    ...arrivants.map(({ personne: p, minutes }): Valeur[] => [
      p.id, p.prenom, p.nom, adresse(p.prenom), `06${String(p.id).padStart(8, '0')}`, brut('@MOT_DE_PASSE'),
      p.genre, 'etudiant', ecole(p.ecole), p.bio, brut(`NOW() - INTERVAL ${minutes} MINUTE`),
    ]),
  ],
);

titre('Les voitures');
inserer(
  'vehicules',
  ['id', 'proprietaire_id', 'marque', 'modele', 'couleur', 'immatriculation', 'nb_places'],
  voitures.map(([prenom, ...reste], i) => [i + 1, parPrenom(prenom).id, ...reste]),
);

titre('Les trajets');
inserer(
  'trajets',
  [
    'id', 'conducteur_id', 'vehicule_id', 'ville_depart_id', 'ville_arrivee_id', 'depart_prevu', 'lieu_rdv', 'lieu_depose',
    'distance_km', 'duree_min', 'places_total', 'prix', 'reservation_auto', 'femmes_uniquement', 'musique', 'fumeur',
    'grand_bagage', 'commentaire', 'statut', 'demarre_le', 'termine_le', 'cree_le',
  ],
  trajets.map((t) => {
    const { distanceKm, dureeMin } = t.itineraire;
    const fini = t.statut === 'termine';
    return [
      t.id, parPrenom(t.ligne.conducteur).id, vehiculeDe(t.ligne.conducteur).id, ville(t.ligne.de), ville(t.ligne.vers),
      t.depart, t.ligne.rdv, t.ligne.depose, distanceKm, dureeMin, t.places, t.prix, t.ligne.auto ?? false,
      t.ligne.femmes ?? false, t.ligne.musique ?? true, t.ligne.fumeur ?? false, t.ligne.bagage ?? false,
      t.ligne.commentaire ?? null, t.statut,
      fini ? moment(t.jour, t.minute + entre(0, 6)) : t.statut === 'en_cours' ? t.depart : null,
      fini ? moment(t.jour, t.minute + dureeMin + entre(-3, 15)) : null,
      // Publié 4 à 9 jours avant : les réservations sont prises 1 à 3 jours avant.
      moment(Math.min(t.jour, 0) - 4 - (t.id % 6), h(8 + (t.id % 13), (t.id * 7) % 60)),
    ];
  }),
);

titre('Les villes traversées par chaque trajet');
inserer(
  'trajet_etapes',
  ['trajet_id', 'ordre', 'ville_id', 'km_cumule', 'minutes_cumulees', 'arret'],
  trajets.flatMap((t) =>
    t.itineraire.etapes.map((e): Valeur[] => [t.id, e.ordre, e.ville.id, e.km, e.minutes, true]),
  ),
);

titre('Les réservations');
const codes = new Set<string>();
const nouveauCode = () => {
  let code = creerCodeBillet();
  while (codes.has(code)) code = creerCodeBillet();
  codes.add(code);
  return code;
};
inserer(
  'reservations',
  ['id', 'trajet_id', 'passager_id', 'etape_montee', 'etape_descente', 'nb_places', 'montant', 'statut', 'code_billet', 'message', 'embarque_le', 'cree_le'],
  reservations.map((r, i) => {
    const { etapes, distanceKm } = r.trajet.itineraire;
    const km = etapes[r.descente].km - etapes[r.montee].km;
    // La même règle que la fonction SQL fn_prix_segment.
    const prix = km >= distanceKm ? r.trajet.prix : Math.min(r.trajet.prix, Math.max(5, Math.round((r.trajet.prix * km) / distanceKm)));
    const embarquee = r.statut === 'terminee';
    const montee = etapes[r.montee].minutes;
    return [
      i + 1, r.trajet.id, r.passager.id, r.montee, r.descente, r.places, prix * r.places, r.statut,
      // Un code fixe pour le billet de Salma : pratique pour la démonstration sans caméra.
      r.trajet === demo && r.passager === salma ? 'SM2468' : nouveauCode(),
      r.message,
      embarquee
        ? moment(r.trajet.jour, r.trajet.minute + montee - entre(0, 5))
        : r.statut === 'embarquee'
          ? brut(`${r.trajet.depart.sql} + INTERVAL ${montee} MINUTE`)
          : null,
      r.trajet.jour === 0 ? brut(`NOW() - INTERVAL ${r.ilYA ?? 24 * 60 + (reservations.length - i) * 7} MINUTE`) : moment(Math.min(r.trajet.jour, 0) - entre(1, 3), h(entre(9, 22))),
    ];
  }),
);

titre('Le journal des derniers départs et des dernières arrivées (ensuite, le trigger le remplit)');
const journal: { quand: Brut; ordre: number; ligne: Valeur[] }[] = [];
for (const t of trajets.filter((t) => t.jour >= -2 && t.statut !== 'planifie')) {
  const noter = (ancien: string, nouveau: string, quand: Brut, ordre: number) =>
    journal.push({ quand, ordre, ligne: [t.id, ancien, nouveau, quand] });
  const minutes = t.jour * 24 * 60 + t.minute;
  if (t.statut === 'annule') noter('planifie', 'annule', moment(t.jour, t.minute - 90), minutes - 90);
  // Une voiture en route est forcément la plus récente : elle est partie il y a moins d'une heure.
  if (t.statut === 'en_cours') noter('planifie', 'en_cours', t.depart, 1_000_000 + minutes);
  if (t.statut === 'termine') {
    noter('planifie', 'en_cours', moment(t.jour, t.minute), minutes);
    noter('en_cours', 'termine', moment(t.jour, t.minute + t.itineraire.dureeMin), minutes + t.itineraire.dureeMin);
  }
}
inserer(
  'journal_statuts',
  ['trajet_id', 'ancien_statut', 'nouveau_statut', 'cree_le'],
  journal.sort((a, b) => a.ordre - b.ordre).map(({ ligne }) => ligne),
);

titre('Les avis (le trigger calcule la note moyenne)');
const bonsAvis = [
  'Très ponctuel, je recommande.', 'Conduite calme, voiture propre.', 'On a bien discuté, trajet rapide.',
  'Personne sympa et à l’heure.', 'Rien à dire, parfait.', 'Cinq minutes d’attente sans problème, merci !', 'Bonne musique, bonne ambiance.',
  'Facile de se retrouver au rendez-vous.', 'Trajet agréable.', 'Je repars avec plaisir la semaine prochaine.', null, null,
];
const avisMoyens = ['Un peu de retard au départ.', 'Trajet correct, mais trop de pauses.', 'Musique un peu forte.', null];
const avis: Valeur[][] = [];
for (const r of reservations) {
  if (r.statut !== 'terminee') continue;
  const conducteur = parPrenom(r.trajet.ligne.conducteur);
  const apres = () => moment(r.trajet.jour, r.trajet.minute + r.trajet.itineraire.dureeMin + entre(30, 400));
  // Salma et Yassine ont tout noté, sauf leurs derniers voyages : l'écran « Avis » a quelque chose à montrer.
  const recent = r.trajet.jour > -9;
  if (r.passager === salma ? !recent : hasard() < 0.62) {
    const note = hasard() < 0.72 ? 5 : hasard() < 0.75 ? 4 : 3;
    avis.push([r.trajet.id, r.passager.id, conducteur.id, note, parmi(note >= 4 ? bonsAvis : avisMoyens), apres()]);
  }
  if (conducteur === yassine ? !recent : hasard() < 0.5) {
    const note = hasard() < 0.85 ? 5 : 4;
    avis.push([r.trajet.id, conducteur.id, r.passager.id, note, parmi(['Toujours à l’heure.', 'Très sympa.', 'À l’heure, merci.', null, null]), apres()]);
  }
}
inserer('avis', ['trajet_id', 'auteur_id', 'destinataire_id', 'note', 'commentaire', 'cree_le'], avis);

titre('Les discussions');
const conversation: [Personne, string, number][] = [
  [salma, 'Salam Yassine, on se retrouve devant l’entrée principale ?', 95],
  [yassine, 'Salam ! Oui, je suis garé juste devant, une Logan grise.', 92],
  [parPrenom('Adam'), 'Parfait, je viens avec un petit sac à dos.', 80],
  [parPrenom('Fatima Zahra'), 'Moi je monte à Berrechid. Tu passes vers quelle heure ?', 51],
  [yassine, 'Environ 40 minutes après le départ. Attends-moi côté parking.', 47],
  [salma, 'Super, à tout à l’heure.', 12],
];
const messages: Valeur[][] = conversation.map(([qui, texte, minutes]) => [
  demo.id, qui.id, texte, brut(`NOW() - INTERVAL ${minutes} MINUTE`),
]);
const questions = ['Bonjour, il reste une place pour une valise ?', 'Tu peux me déposer près de la gare ?', 'On part bien à l’heure prévue ?', 'Je serai là 5 minutes avant.'];
const reponses = ['Oui, pas de problème.', 'Bien sûr.', 'Oui, à l’heure exacte.', 'Parfait, à demain !'];
for (const t of trajets.slice(dernierPasse)) {
  if (t === demo || hasard() > 0.45) continue;
  const passagers = reservations.filter((r) => r.trajet === t);
  if (!passagers.length) continue;
  const i = entre(0, questions.length - 1);
  const debut = entre(2, 30);
  messages.push([t.id, parmi(passagers).passager.id, questions[i], brut(`NOW() - INTERVAL ${debut + 1} HOUR`)]);
  messages.push([t.id, parPrenom(t.ligne.conducteur).id, reponses[i], brut(`NOW() - INTERVAL ${debut} HOUR`)]);
}
inserer('messages', ['trajet_id', 'expediteur_id', 'contenu', 'cree_le'], messages);
sortie.push(
  '',
  '-- Tout le monde a tout lu, sauf Yassine qui a un nouveau message.',
  'INSERT INTO lectures (trajet_id, utilisateur_id, dernier_message_id)',
  'SELECT m.trajet_id, p.id, MAX(m.id)',
  'FROM messages m',
  'JOIN (SELECT id AS trajet_id, conducteur_id AS id FROM trajets',
  '      UNION SELECT trajet_id, passager_id FROM reservations) p ON p.trajet_id = m.trajet_id',
  `WHERE NOT (m.trajet_id = ${demo.id} AND p.id = ${yassine.id})`,
  'GROUP BY m.trajet_id, p.id;',
);

titre('Les alertes');
inserer(
  'alertes',
  ['utilisateur_id', 'ville_depart_id', 'ville_arrivee_id', 'date_souhaitee'],
  [
    // Pour la démonstration : publie « Casablanca vers Marrakech », Salma est prévenue car la voiture passe par Berrechid.
    [salma.id, ville('Berrechid'), ville('Marrakech'), null],
    [parPrenom('Kenza').id, ville('Rabat'), ville('Fès'), null],
    [parPrenom('Aya').id, ville('Marrakech'), ville('Agadir'), null],
  ],
);

titre('Les notifications');
inserer(
  'notifications',
  ['utilisateur_id', 'type', 'titre', 'corps', 'trajet_id', 'lue', 'cree_le'],
  [
    [yassine.id, 'confirmation', 'Nouvelle réservation', 'Salma B. monte à Casablanca (1 place).', demo.id, true, brut('NOW() - INTERVAL 1 DAY')],
    [yassine.id, 'demande', 'Nouvelle demande', 'Anas L. voudrait 1 place de Berrechid à Settat.', demo.id, false, brut('NOW() - INTERVAL 38 MINUTE')],
    [yassine.id, 'demande', 'Nouvelle demande', 'Meryem K. voudrait 1 place de Casablanca à Settat.', demo.id, false, brut('NOW() - INTERVAL 21 MINUTE')],
    [salma.id, 'confirmation', 'Ta place est réservée', 'Casablanca vers Berrechid, aujourd’hui. Ton billet est prêt.', demo.id, false, brut('NOW() - INTERVAL 20 HOUR')],
  ],
);

titre('Les signalements, pour l’espace administrateur');
const absent = reservations.findLast((r) => r.statut === 'absente')!;
inserer(
  'signalements',
  ['auteur_id', 'cible_id', 'trajet_id', 'motif', 'description', 'statut', 'traite_par', 'traite_le', 'cree_le'],
  [
    [parPrenom(absent.trajet.ligne.conducteur).id, absent.passager.id, absent.trajet.id, 'absence', 'Le passager n’est pas venu et n’a pas répondu au téléphone. J’ai attendu 15 minutes.', 'ouvert', null, null, brut('NOW() - INTERVAL 3 HOUR')],
    [parPrenom('Sara').id, parPrenom('Karim').id, null, 'faux_profil', 'La personne au rendez-vous ne correspondait pas du tout au profil.', 'ouvert', null, null, brut('NOW() - INTERVAL 2 DAY')],
    [parPrenom('Kenza').id, parPrenom('Ilyas').id, null, 'comportement', 'Il a fumé pendant le trajet sans demander.', 'traite', 1, brut('NOW() - INTERVAL 8 DAY'), brut('NOW() - INTERVAL 9 DAY')],
  ],
);

const fichier = path.resolve(DOSSIER_BACKEND, '..', 'database', '04_donnees_demo.sql');
writeFileSync(fichier, `${sortie.join('\n')}\n`);
console.log(
  `${fichier}\n${1 + personnes.length + arrivants.length} comptes, ${trajets.length} trajets, ${reservations.length} réservations, ${avis.length} avis, ${messages.length} messages`,
);
await pool.end();
