import { ajouterMinutes, iso, isoOuNull } from '../../dates.ts';
import { nomPublic } from '../profil/profil.format.ts';

export type StatutTrajet = 'planifie' | 'en_cours' | 'termine' | 'annule';

/** Une ligne de la vue SQL « vue_trajets ». */
export interface LigneTrajet {
  id: number;
  conducteur_id: number;
  vehicule_id: number;
  ville_depart_id: number;
  ville_arrivee_id: number;
  depart_prevu: string;
  lieu_rdv: string;
  lieu_depose: string;
  distance_km: number;
  duree_min: number;
  places_total: number;
  prix: number;
  reservation_auto: number;
  femmes_uniquement: number;
  musique: number;
  fumeur: number;
  grand_bagage: number;
  commentaire: string | null;
  statut: StatutTrajet;
  serie_id: string | null;
  demarre_le: string | null;
  termine_le: string | null;
  depart_nom: string;
  depart_nom_ar: string;
  depart_couleur: string;
  arrivee_nom: string;
  arrivee_nom_ar: string;
  arrivee_couleur: string;
  conducteur_prenom: string;
  conducteur_nom: string;
  conducteur_genre: 'femme' | 'homme';
  conducteur_photo_url: string | null;
  conducteur_note: number;
  conducteur_nb_avis: number;
  conducteur_etablissement: string | null;
  vehicule_marque: string;
  vehicule_modele: string;
  vehicule_couleur: string;
  vehicule_immatriculation: string;
}

/** Passe des colonnes SQL (depart_prevu) au JSON de l'API (departPrevu). */
export function versTrajet(t: LigneTrajet) {
  return {
    id: t.id,
    statut: t.statut,
    depart: { id: t.ville_depart_id, nom: t.depart_nom, nomAr: t.depart_nom_ar, couleur: t.depart_couleur },
    arrivee: { id: t.ville_arrivee_id, nom: t.arrivee_nom, nomAr: t.arrivee_nom_ar, couleur: t.arrivee_couleur },
    departPrevu: iso(t.depart_prevu),
    arriveePrevue: ajouterMinutes(t.depart_prevu, t.duree_min),
    distanceKm: t.distance_km,
    dureeMin: t.duree_min,
    prix: t.prix,
    placesTotal: t.places_total,
    lieuRdv: t.lieu_rdv,
    lieuDepose: t.lieu_depose,
    commentaire: t.commentaire,
    preferences: {
      reservationAuto: Boolean(t.reservation_auto),
      femmesUniquement: Boolean(t.femmes_uniquement),
      musique: Boolean(t.musique),
      fumeur: Boolean(t.fumeur),
      grandBagage: Boolean(t.grand_bagage),
    },
    conducteur: {
      id: t.conducteur_id,
      prenom: t.conducteur_prenom,
      nom: nomPublic(t.conducteur_prenom, t.conducteur_nom),
      photoUrl: t.conducteur_photo_url,
      noteMoyenne: t.conducteur_note,
      nbAvis: t.conducteur_nb_avis,
      etablissement: t.conducteur_etablissement,
    },
    vehicule: { marque: t.vehicule_marque, modele: t.vehicule_modele, couleur: t.vehicule_couleur },
    serieId: t.serie_id,
    demarreLe: isoOuNull(t.demarre_le),
    termineLe: isoOuNull(t.termine_le),
  };
}

export interface LigneEtape {
  ordre: number;
  km: number;
  minutes: number;
  arret: number;
  ville_id: number;
  nom: string;
  nom_ar: string;
  couleur: string;
  latitude: number;
  longitude: number;
}

export const SELECT_ETAPES = `
  SELECT e.ordre, e.km_cumule AS km, e.minutes_cumulees AS minutes, e.arret,
         v.id AS ville_id, v.nom, v.nom_ar, v.couleur, v.latitude, v.longitude
  FROM trajet_etapes e JOIN villes v ON v.id = e.ville_id
  WHERE e.trajet_id = :trajetId
  ORDER BY e.ordre`;

export const versEtape = (e: LigneEtape, departPrevu: string) => ({
  ordre: e.ordre,
  ville: {
    id: e.ville_id,
    nom: e.nom,
    nomAr: e.nom_ar,
    couleur: e.couleur,
    latitude: e.latitude,
    longitude: e.longitude,
  },
  km: e.km,
  minutes: e.minutes,
  heure: ajouterMinutes(departPrevu, e.minutes),
  arret: Boolean(e.arret),
});
