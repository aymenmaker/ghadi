import { lireTout, lireUn } from '../../bd.ts';
import { iso } from '../../dates.ts';
import { introuvable } from '../../erreurs.ts';
import { REGLES } from '../../regles.ts';
import { lignesPopulaires } from '../trajets/recherche.service.ts';
import { versTrajet, type LigneTrajet } from '../trajets/trajets.format.ts';
import { annulerTrajet } from '../trajets/trajets.service.ts';

/** Le poste de contrôle : tout ce que l'administrateur voit en ouvrant l'application. */

const AUJOURDHUI = 't.depart_prevu >= CURDATE() AND t.depart_prevu < CURDATE() + INTERVAL 1 DAY';

/**
 * Les places prises sur le morceau de route le plus rempli : deux passagers qui se suivent
 * sur le même siège comptent pour une seule place. Marche aussi pour un trajet terminé.
 */
const PLACES_PRISES = `COALESCE(
  (SELECT SUM(r.nb_places)
   FROM trajet_etapes e
   JOIN reservations r ON r.trajet_id = e.trajet_id AND r.etape_montee <= e.ordre AND r.etape_descente > e.ordre
    AND r.statut IN ('confirmee', 'embarquee', 'terminee', 'absente')
   WHERE e.trajet_id = t.id
   GROUP BY e.ordre
   ORDER BY SUM(r.nb_places) DESC LIMIT 1), 0)`;

export async function lirePoste() {
  const [chiffres, enRoute, prochains, trafic, parJour, lignes, journal] = await Promise.all([
    lireChiffres(),
    lireVoituresEnRoute(),
    // Une voiture en retard reste affichée : c'est justement elle qu'il faut surveiller.
    lireTrajets(`t.statut = 'planifie' AND t.depart_prevu > NOW() - INTERVAL 1 HOUR`, 'ASC', 6),
    lireTrafic(),
    lirePlacesParJour(),
    lignesPopulaires(),
    lireJournal(),
  ]);
  return { ...chiffres, enRoute, prochains, trafic, parJour, lignes, journal };
}

async function lireChiffres() {
  const c = await lireUn<{
    departsDuJour: number;
    signalementsOuverts: number;
    etudiants: number;
    nouveaux: number;
    trajetsTermines: number;
    km: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM trajets t WHERE t.statut <> 'annule' AND ${AUJOURDHUI})                    AS departsDuJour,
       (SELECT COUNT(*) FROM signalements WHERE statut = 'ouvert')                                      AS signalementsOuverts,
       (SELECT COUNT(*) FROM utilisateurs WHERE role = 'etudiant')                                      AS etudiants,
       (SELECT COUNT(*) FROM utilisateurs WHERE role = 'etudiant' AND cree_le > NOW() - INTERVAL 7 DAY) AS nouveaux,
       (SELECT COUNT(*) FROM trajets WHERE statut = 'termine')                                          AS trajetsTermines,
       (SELECT COALESCE(SUM(km_passagers), 0) FROM vue_km_partages)                                     AS km`,
  );
  const { km, ...reste } = c!;
  return { ...reste, kmPartages: km, co2Kg: Math.round(km * REGLES.co2KgParKm) };
}

type LigneAdmin = LigneTrajet & { places_prises: number };

/**
 * Une liste de trajets, avec les places prises.
 * « condition » et « sens » sont écrits dans ce fichier, jamais par un utilisateur.
 */
async function lireTrajets(condition: string, sens: 'ASC' | 'DESC', limite: number, valeurs: Record<string, string> = {}) {
  const lignes = await lireTout<LigneAdmin>(
    `SELECT t.*, ${PLACES_PRISES} AS places_prises
     FROM vue_trajets t
     WHERE ${condition}
     ORDER BY t.depart_prevu ${sens}, t.id ${sens}
     LIMIT ${limite}`,
    valeurs,
  );
  return lignes.map(versTrajetAdmin);
}

function versTrajetAdmin(ligne: LigneAdmin) {
  const trajet = versTrajet(ligne);
  return {
    ...trajet,
    // L'administrateur voit le nom complet ; les étudiants voient « Yassine E. ».
    conducteur: { ...trajet.conducteur, nom: `${ligne.conducteur_prenom} ${ligne.conducteur_nom}` },
    placesPrises: ligne.places_prises,
  };
}

/** Les voitures qui roulent, avec leurs villes : l'application calcule où elles sont sur la carte. */
async function lireVoituresEnRoute() {
  const [trajets, etapes] = await Promise.all([
    lireTrajets("t.statut = 'en_cours'", 'ASC', 100),
    lireTout<{ trajetId: number; villeId: number; minutes: number }>(
      `SELECT e.trajet_id AS trajetId, e.ville_id AS villeId, e.minutes_cumulees AS minutes
       FROM trajet_etapes e JOIN trajets t ON t.id = e.trajet_id
       WHERE t.statut = 'en_cours'
       ORDER BY e.trajet_id, e.ordre`,
    ),
  ]);
  return trajets.map((trajet) => ({
    ...trajet,
    etapes: etapes.filter((e) => e.trajetId === trajet.id).map(({ villeId, minutes }) => ({ villeId, minutes })),
  }));
}

/**
 * Combien de voitures passent sur chaque route aujourd'hui.
 * On joint chaque étape avec la suivante : Casablanca, Berrechid, Settat donne deux morceaux de route.
 */
function lireTrafic() {
  return lireTout<{ a: number; b: number; nb: number }>(
    `SELECT LEAST(debut.ville_id, fin.ville_id) AS a, GREATEST(debut.ville_id, fin.ville_id) AS b, COUNT(*) AS nb
     FROM trajets t
     JOIN trajet_etapes debut ON debut.trajet_id = t.id
     JOIN trajet_etapes fin   ON fin.trajet_id = t.id AND fin.ordre = debut.ordre + 1
     WHERE t.statut <> 'annule' AND (t.statut = 'en_cours' OR (${AUJOURDHUI}))
     GROUP BY LEAST(debut.ville_id, fin.ville_id), GREATEST(debut.ville_id, fin.ville_id)`,
  );
}

/** 14 jours : la semaine passée et la semaine qui vient. */
function lirePlacesParJour() {
  return lireTout<{ jour: string; trajets: number; places: number; prises: number }>(
    `WITH RECURSIVE jours (jour) AS (
       SELECT CURDATE() - INTERVAL 6 DAY
       UNION ALL
       SELECT jour + INTERVAL 1 DAY FROM jours WHERE jour < CURDATE() + INTERVAL 7 DAY
     )
     SELECT j.jour,
            COUNT(t.id) AS trajets,
            COALESCE(SUM(t.places_total), 0) AS places,
            COALESCE(SUM(${PLACES_PRISES}), 0) AS prises
     FROM jours j
     LEFT JOIN trajets t ON t.statut <> 'annule'
      AND t.depart_prevu >= j.jour AND t.depart_prevu < j.jour + INTERVAL 1 DAY
     GROUP BY j.jour
     ORDER BY j.jour`,
  );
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

const NB_EVENEMENTS = 12;

/**
 * Le journal : les derniers événements, pris dans cinq tables.
 * Chaque morceau lit ses dernières lignes avec la clé primaire (ORDER BY id DESC), donc la requête
 * reste rapide même avec des milliers de trajets.
 */
async function lireJournal() {
  const lignes = await lireTout<{
    genre: GenreEvenement;
    quand: string;
    personne_id: number;
    personne: string;
    trajet_id: number | null;
    detail: string | null;
    nb: number;
  }>(
    `SELECT * FROM (
       (SELECT 'inscription' AS genre, u.cree_le AS quand, u.id AS personne_id,
               CONCAT(u.prenom, ' ', u.nom) AS personne, NULL AS trajet_id, e.nom AS detail, 1 AS nb
        FROM utilisateurs u LEFT JOIN etablissements e ON e.id = u.etablissement_id
        WHERE u.role = 'etudiant'
        ORDER BY u.id DESC LIMIT ${NB_EVENEMENTS})
       UNION ALL
       -- Un trajet régulier crée plusieurs lignes le même jour : on les compte ensemble.
       (SELECT 'publication', MIN(t.cree_le), MIN(t.conducteur_id),
               MIN(CONCAT(t.conducteur_prenom, ' ', t.conducteur_nom)), MIN(t.id),
               MIN(CONCAT(t.depart_nom, ' vers ', t.arrivee_nom)), COUNT(*)
        FROM (SELECT * FROM vue_trajets ORDER BY id DESC LIMIT 100) t
        GROUP BY COALESCE(t.serie_id, t.id)
        ORDER BY MIN(t.id) DESC LIMIT ${NB_EVENEMENTS})
       UNION ALL
       (SELECT IF(t.reservation_auto, 'reservation', 'demande'), r.cree_le, u.id,
               CONCAT(u.prenom, ' ', u.nom), t.id, CONCAT(vm.nom, ' vers ', vd.nom), r.nb_places
        FROM reservations r
        JOIN utilisateurs u   ON u.id = r.passager_id
        JOIN trajets t        ON t.id = r.trajet_id
        JOIN trajet_etapes em ON em.trajet_id = r.trajet_id AND em.ordre = r.etape_montee
        JOIN trajet_etapes ed ON ed.trajet_id = r.trajet_id AND ed.ordre = r.etape_descente
        JOIN villes vm        ON vm.id = em.ville_id
        JOIN villes vd        ON vd.id = ed.ville_id
        ORDER BY r.id DESC LIMIT ${NB_EVENEMENTS})
       UNION ALL
       -- Cette table est remplie toute seule par le trigger tr_trajets_journal.
       (SELECT CASE j.nouveau_statut WHEN 'en_cours' THEN 'depart' WHEN 'termine' THEN 'arrivee' ELSE 'annulation' END,
               j.cree_le, t.conducteur_id, CONCAT(t.conducteur_prenom, ' ', t.conducteur_nom), t.id,
               CONCAT(t.depart_nom, ' vers ', t.arrivee_nom), 1
        FROM journal_statuts j JOIN vue_trajets t ON t.id = j.trajet_id
        ORDER BY j.id DESC LIMIT ${NB_EVENEMENTS})
       UNION ALL
       (SELECT 'signalement', s.cree_le, a.id, CONCAT(a.prenom, ' ', a.nom), s.trajet_id,
               CONCAT(c.prenom, ' ', c.nom), 1
        FROM signalements s
        JOIN utilisateurs a ON a.id = s.auteur_id
        JOIN utilisateurs c ON c.id = s.cible_id
        ORDER BY s.id DESC LIMIT ${NB_EVENEMENTS})
     ) evenements
     ORDER BY quand DESC
     LIMIT ${NB_EVENEMENTS}`,
  );
  return lignes.map((e) => ({
    genre: e.genre,
    quand: iso(e.quand),
    personne: { id: e.personne_id, nom: e.personne },
    trajetId: e.trajet_id,
    detail: e.detail,
    nb: e.nb,
  }));
}

// ----- La liste des trajets ----------------------------------------------------

export type Periode = 'aujourdhui' | 'a_venir' | 'passes';

const PERIODES: Record<Periode, { condition: string; sens: 'ASC' | 'DESC' }> = {
  aujourdhui: { condition: `(t.statut = 'en_cours' OR (${AUJOURDHUI}))`, sens: 'ASC' },
  a_venir: { condition: 't.depart_prevu >= CURDATE() + INTERVAL 1 DAY', sens: 'ASC' },
  passes: { condition: "t.depart_prevu < CURDATE() AND t.statut <> 'en_cours'", sens: 'DESC' },
};

export function listerTrajets(periode: Periode, recherche: string) {
  const { condition, sens } = PERIODES[periode];
  return lireTrajets(
    `${condition}
     AND CONCAT_WS(' ', t.depart_nom, t.arrivee_nom, t.conducteur_prenom, t.conducteur_nom) LIKE :motif`,
    sens,
    100,
    { motif: `%${recherche.replace(/[%_\\]/g, '\\$&')}%` },
  );
}

export async function annulerParAdministrateur(trajetId: number) {
  const trajet = await lireUn<{ conducteur_id: number }>('SELECT conducteur_id FROM trajets WHERE id = :trajetId', { trajetId });
  if (!trajet) throw introuvable("Ce trajet n'existe plus.");
  return annulerTrajet(trajetId, trajet.conducteur_id, false, true);
}
