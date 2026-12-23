/** Les données envoyées par l'API. Les dates sont en heure locale : « 2026-12-24T07:30:00 ». */

export interface VilleCourte {
  id: number;
  nom: string;
  nomAr: string;
  couleur: string;
}

export interface Ville extends VilleCourte {
  region: string;
  latitude: number;
  longitude: number;
}

export interface Troncon {
  a: number;
  b: number;
  km: number;
  route: string;
}

export interface Reseau {
  villes: Ville[];
  troncons: Troncon[];
}

export interface Etablissement {
  id: number;
  nom: string;
  ville: string;
}

export interface MonProfil {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  genre: 'femme' | 'homme';
  role: 'etudiant' | 'admin';
  etablissement: { id: number; nom: string } | null;
  bio: string | null;
  photoUrl: string | null;
  noteMoyenne: number;
  nbAvis: number;
  creeLe: string;
}

export interface Personne {
  id: number;
  prenom: string;
  nom: string;
  photoUrl: string | null;
  noteMoyenne: number;
  nbAvis: number;
  etablissement: string | null;
}

export interface Vehicule {
  id: number;
  marque: string;
  modele: string;
  couleur: string;
  immatriculation: string;
  nbPlaces: number;
}

export type StatutTrajet = 'planifie' | 'en_cours' | 'termine' | 'annule';
export type StatutReservation =
  | 'en_attente'
  | 'confirmee'
  | 'embarquee'
  | 'terminee'
  | 'refusee'
  | 'annulee'
  | 'absente';

export interface Trajet {
  id: number;
  statut: StatutTrajet;
  depart: VilleCourte;
  arrivee: VilleCourte;
  departPrevu: string;
  arriveePrevue: string;
  distanceKm: number;
  dureeMin: number;
  prix: number;
  placesTotal: number;
  lieuRdv: string;
  lieuDepose: string;
  commentaire: string | null;
  preferences: Preferences;
  conducteur: Personne;
  vehicule: { marque: string; modele: string; couleur: string };
  serieId: string | null;
  demarreLe: string | null;
  termineLe: string | null;
}

export interface Preferences {
  reservationAuto: boolean;
  femmesUniquement: boolean;
  musique: boolean;
  fumeur: boolean;
  grandBagage: boolean;
}

/** Une ville où l'on monte ou descend, avec l'heure de passage de la voiture. */
export interface Arret {
  ordre: number;
  ville: Omit<VilleCourte, 'id'>;
  heure: string;
}

export interface TrajetTrouve extends Trajet {
  montee: Arret;
  descente: Arret;
  kmSegment: number;
  prixSegment: number;
  placesLibres: number;
}

export interface ResultatRecherche {
  depart: VilleCourte;
  arrivee: VilleCourte;
  trajets: TrajetTrouve[];
  autresDates: { date: string; nbTrajets: number; prixMin: number }[];
}

export interface Etape {
  ordre: number;
  ville: VilleCourte & { latitude: number; longitude: number };
  km: number;
  minutes: number;
  heure: string;
  arret: boolean;
  placesLibres: number;
}

export interface ReservationDuConducteur {
  id: number;
  statut: StatutReservation;
  etapeMontee: number;
  etapeDescente: number;
  nbPlaces: number;
  montant: number;
  message: string | null;
  embarqueLe: string | null;
  passager: Personne & { telephone: string | null };
}

export interface TrajetDetail extends Trajet {
  jeConduis: boolean;
  /** Les étapes que j'attendais, si une de mes alertes correspond à cette route. */
  monAlerte: { montee: number; descente: number } | null;
  etapes: Etape[];
  maReservation: {
    id: number;
    statut: StatutReservation;
    etapeMontee: number;
    etapeDescente: number;
    nbPlaces: number;
    montant: number;
  } | null;
  passagers: {
    id: number;
    prenom: string;
    photoUrl: string | null;
    nbPlaces: number;
    etapeMontee: number;
    etapeDescente: number;
  }[];
  contact: { telephone: string; immatriculation: string } | null;
  reservations: ReservationDuConducteur[] | null;
}

export interface MonTrajet extends Trajet {
  nbDemandes: number;
  nbPassagers: number;
}

export interface ProchainTrajet extends Trajet {
  jeConduis: boolean;
  reservationId: number | null;
  /** Mes villes et mon heure de passage, pas forcément celles de la voiture. */
  monDepart: string;
  monArrivee: string;
  monHeure: string;
}

export interface Reservation {
  id: number;
  statut: StatutReservation;
  nbPlaces: number;
  montant: number;
  km: number;
  montee: Arret;
  descente: Arret;
  codeBillet: string | null;
  immatriculation: string | null;
  avisDonne: boolean;
  trajet: Trajet;
}

export interface Itineraire {
  distanceKm: number;
  dureeMin: number;
  prixConseille: number;
  prixMaximum: number;
  etapes: { ordre: number; ville: Ville; km: number; minutes: number; route: string | null }[];
}

export interface LignePopulaire {
  depart: { id: number; nom: string; couleur: string };
  arrivee: { id: number; nom: string; couleur: string };
  nbTrajets: number;
  placesReservees: number;
  prixMoyen: number;
  distanceKm: number;
}

export interface Message {
  id: number;
  trajetId: number;
  contenu: string;
  creeLe: string;
  expediteur: { id: number; prenom: string; photoUrl: string | null };
}

export interface Discussion {
  trajetId: number;
  statut: StatutTrajet;
  departPrevu: string;
  depart: { nom: string; couleur: string };
  arrivee: { nom: string; couleur: string };
  conducteur: { id: number; prenom: string };
  nbMembres: number;
  nonLus: number;
  dernierMessage: { contenu: string; creeLe: string; prenom: string; deMoi: boolean } | null;
}

export type TypeNotification =
  | 'demande'
  | 'confirmation'
  | 'refus'
  | 'annulation'
  | 'modification'
  | 'depart'
  | 'arrivee'
  | 'alerte'
  | 'avis';

export interface Notification {
  id: number;
  type: TypeNotification;
  titre: string;
  corps: string;
  trajetId: number | null;
  lue: boolean;
  creeLe: string;
}

export interface Compteurs {
  notifications: number;
  messages: number;
}

export interface Alerte {
  id: number;
  depart: VilleCourte;
  arrivee: VilleCourte;
  date: string | null;
}

export interface AvisADonner {
  trajetId: number;
  ligne: string;
  departPrevu: string;
  personne: { id: number; prenom: string; nom: string; photoUrl: string | null; estConducteur: boolean };
}

export interface ProfilPublic {
  id: number;
  prenom: string;
  nom: string;
  photoUrl: string | null;
  etablissement: string | null;
  bio: string | null;
  noteMoyenne: number;
  nbAvis: number;
  membreDepuis: string;
  trajetsConducteur: number;
  trajetsPassager: number;
  avis: {
    id: number;
    note: number;
    commentaire: string | null;
    creeLe: string;
    auteur: { nom: string; photoUrl: string | null };
  }[];
}

export interface Impact {
  kmPartages: number;
  co2Kg: number;
  trajetsPassager: number;
  trajetsConducteur: number;
  personnesTransportees: number;
  depense: number;
  recu: number;
  mois: { mois: string; km: number }[];
}

export interface PassagerEmbarque {
  reservationId: number;
  nom: string;
  photoUrl: string | null;
  nbPlaces: number;
  montant: number;
  descente: string;
}

// ----- Administration --------------------------------------------------------

/** Un message à montrer tout de suite à l'administrateur. */
export interface AnnoncePoste {
  titre: string;
  corps: string;
}

/** Un trajet vu par l'administrateur : le nom complet du conducteur et les places prises. */
export interface TrajetAdmin extends Trajet {
  placesPrises: number;
}

/** Une voiture qui roule, avec les villes de sa route pour la placer sur la carte. */
export interface VoitureEnRoute extends TrajetAdmin {
  etapes: { villeId: number; minutes: number }[];
}

export type GenreEvenement =
  | 'inscription'
  | 'publication'
  | 'demande'
  | 'reservation'
  | 'depart'
  | 'arrivee'
  | 'annulation'
  | 'signalement';

export interface Evenement {
  genre: GenreEvenement;
  quand: string;
  personne: { id: number; nom: string };
  trajetId: number | null;
  /** La ligne, l'école ou la personne signalée, selon le genre. */
  detail: string | null;
  nb: number;
}

export interface Poste {
  departsDuJour: number;
  signalementsOuverts: number;
  enRoute: VoitureEnRoute[];
  prochains: TrajetAdmin[];
  /** Combien de voitures passent aujourd'hui entre deux villes voisines. */
  trafic: { a: number; b: number; nb: number }[];
  journal: Evenement[];
  parJour: { jour: string; trajets: number; places: number; prises: number }[];
  lignes: LignePopulaire[];
  etudiants: number;
  nouveaux: number;
  trajetsTermines: number;
  kmPartages: number;
  co2Kg: number;
}

export type PeriodeTrajets = 'aujourdhui' | 'a_venir' | 'passes';

export interface EtudiantAdmin {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  photoUrl: string | null;
  etablissement: string | null;
  noteMoyenne: number;
  nbAvis: number;
  estBloque: boolean;
  nbSignalements: number;
  creeLe: string;
}

export type MotifSignalement = 'conduite_dangereuse' | 'comportement' | 'absence' | 'faux_profil' | 'autre';

export interface Signalement {
  id: number;
  motif: MotifSignalement;
  description: string;
  statut: 'ouvert' | 'traite' | 'rejete';
  creeLe: string;
  traiteLe: string | null;
  trajet: { id: number; ligne: string } | null;
  auteur: { id: number; nom: string };
  cible: { id: number; nom: string; estBloquee: boolean };
}
