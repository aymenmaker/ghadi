import type { z } from 'zod';
import { lireTout, lireUn } from '../../bd.ts';
import { ajouterMinutes } from '../../dates.ts';
import { invalide } from '../../erreurs.ts';
import { versTrajet, type LigneTrajet } from './trajets.format.ts';
import type { schemaRecherche } from './trajets.schemas.ts';

/**
 * Le cœur de la recherche : un trajet convient s'il passe par la ville de départ (m = montée)
 * PUIS par la ville d'arrivée (d = descente). On joint donc deux fois la table des étapes.
 *
 * Exemple : « Berrechid > Settat » trouve aussi un trajet « Casablanca > Marrakech ».
 */
const TRAJETS_QUI_CONVIENNENT = `
  FROM vue_trajets t
  JOIN trajet_etapes m ON m.trajet_id = t.id AND m.ville_id = :depart  AND m.arret = TRUE
  JOIN trajet_etapes d ON d.trajet_id = t.id AND d.ville_id = :arrivee AND d.arret = TRUE AND d.ordre > m.ordre
  WHERE t.statut = 'planifie'
    AND t.depart_prevu > NOW()
    AND t.conducteur_id <> :moi
    AND (t.femmes_uniquement = FALSE OR :jeSuisUneFemme)
    AND (:femmes = FALSE OR t.femmes_uniquement = TRUE)
    AND (:confirmationImmediate = FALSE OR t.reservation_auto = TRUE)
    AND fn_places_libres(t.id, m.ordre, d.ordre) >= :places`;

// Le tri est choisi dans cette liste fermée : on ne colle jamais un texte de l'utilisateur dans le SQL.
const TRIS = {
  heure: 'heure_montee',
  prix: 'prix_segment, heure_montee',
  note: 'conducteur_note DESC, heure_montee',
};

interface LigneResultat extends LigneTrajet {
  montee_ordre: number;
  montee_minutes: number;
  descente_ordre: number;
  descente_minutes: number;
  km_segment: number;
  prix_segment: number;
  places_libres: number;
}

export async function rechercherTrajets(moi: number, filtres: z.infer<typeof schemaRecherche>) {
  const { depart, arrivee, date, places, tri } = filtres;
  if (depart === arrivee) throw invalide('Choisis deux villes différentes.');

  const profil = await lireUn<{ genre: string }>('SELECT genre FROM utilisateurs WHERE id = :moi', { moi });
  const valeurs = {
    depart,
    arrivee,
    places,
    moi,
    jeSuisUneFemme: profil?.genre === 'femme',
    femmes: filtres.femmes ?? false,
    confirmationImmediate: filtres.confirmationImmediate ?? false,
  };

  const [lignes, autresDates, villes] = await Promise.all([
    // On filtre sur la date où la voiture passe dans MA ville, pas sur celle du premier départ.
    lireTout<LigneResultat>(
      `SELECT t.*,
              m.ordre AS montee_ordre,   m.minutes_cumulees AS montee_minutes,
              d.ordre AS descente_ordre, d.minutes_cumulees AS descente_minutes,
              t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE AS heure_montee,
              d.km_cumule - m.km_cumule AS km_segment,
              fn_prix_segment(t.prix, d.km_cumule - m.km_cumule, t.distance_km) AS prix_segment,
              fn_places_libres(t.id, m.ordre, d.ordre) AS places_libres
       ${TRAJETS_QUI_CONVIENNENT}
         AND t.depart_prevu BETWEEN CAST(:date AS DATETIME) - INTERVAL 1 DAY AND CAST(:date AS DATETIME) + INTERVAL 1 DAY
         AND DATE(t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE) = :date
       ORDER BY ${TRIS[tri]}
       LIMIT 100`,
      { ...valeurs, date },
    ),
    // Pour proposer un autre jour quand il n'y a rien à la date choisie.
    lireTout<{ date: string; nbTrajets: number; prixMin: number }>(
      `SELECT DATE(t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE) AS date,
              COUNT(*) AS nbTrajets,
              MIN(fn_prix_segment(t.prix, d.km_cumule - m.km_cumule, t.distance_km)) AS prixMin
       ${TRAJETS_QUI_CONVIENNENT}
         AND t.depart_prevu < NOW() + INTERVAL 30 DAY
       GROUP BY date
       ORDER BY date`,
      valeurs,
    ),
    lireTout<{ id: number; nom: string; nomAr: string; couleur: string }>(
      'SELECT id, nom, nom_ar AS nomAr, couleur FROM villes WHERE id IN (:depart, :arrivee)',
      { depart, arrivee },
    ),
  ]);

  const villeDepart = villes.find((v) => v.id === depart);
  const villeArrivee = villes.find((v) => v.id === arrivee);
  if (!villeDepart || !villeArrivee) throw invalide('Ville inconnue.');

  return {
    depart: villeDepart,
    arrivee: villeArrivee,
    trajets: lignes.map((ligne) => ({
      ...versTrajet(ligne),
      montee: {
        ordre: ligne.montee_ordre,
        ville: villeDepart,
        heure: ajouterMinutes(ligne.depart_prevu, ligne.montee_minutes),
      },
      descente: {
        ordre: ligne.descente_ordre,
        ville: villeArrivee,
        heure: ajouterMinutes(ligne.depart_prevu, ligne.descente_minutes),
      },
      kmSegment: ligne.km_segment,
      prixSegment: ligne.prix_segment,
      placesLibres: ligne.places_libres,
    })),
    autresDates,
  };
}

/** Les lignes les plus demandées, pour l'écran d'accueil et pour le poste de contrôle. */
export async function lignesPopulaires() {
  const lignes = await lireTout<{
    ville_depart_id: number;
    depart_nom: string;
    depart_couleur: string;
    ville_arrivee_id: number;
    arrivee_nom: string;
    arrivee_couleur: string;
    nb_trajets: number;
    prix_moyen: number;
    distance_km: number;
    places_reservees: number;
  }>('SELECT * FROM vue_lignes_populaires ORDER BY places_reservees DESC, nb_trajets DESC LIMIT 6');

  return lignes.map((l) => ({
    depart: { id: l.ville_depart_id, nom: l.depart_nom, couleur: l.depart_couleur },
    arrivee: { id: l.ville_arrivee_id, nom: l.arrivee_nom, couleur: l.arrivee_couleur },
    nbTrajets: l.nb_trajets,
    placesReservees: l.places_reservees,
    prixMoyen: l.prix_moyen,
    distanceKm: l.distance_km,
  }));
}
