import type { PoolConnection } from 'mysql2/promise';
import type { z } from 'zod';
import { ecrire, lireTout, lireUn, transaction } from '../../bd.ts';
import { ajouterMinutes, enFrancais, isoOuNull } from '../../dates.ts';
import { conflit, interdit, introuvable, invalide } from '../../erreurs.ts';
import { REGLES } from '../../regles.ts';
import type { Identite } from '../../securite.ts';
import { signalerChangementTrajet } from '../../temps-reel.ts';
import { notifier, type NouvelleNotification } from '../notifications/notifications.service.ts';
import { nomPublic } from '../profil/profil.format.ts';
import type { StatutReservation } from '../reservations/reservations.format.ts';
import {
  SELECT_ETAPES,
  versEtape,
  versTrajet,
  type LigneEtape,
  type LigneTrajet,
  type StatutTrajet,
} from './trajets.format.ts';
import type { schemaModification } from './trajets.schemas.ts';

// ----- Lecture ---------------------------------------------------------------

interface LigneReservationTrajet {
  id: number;
  passager_id: number;
  etape_montee: number;
  etape_descente: number;
  nb_places: number;
  montant: number;
  statut: StatutReservation;
  message: string | null;
  embarque_le: string | null;
  prenom: string;
  nom: string;
  telephone: string;
  photo_url: string | null;
  note_moyenne: number;
  nb_avis: number;
  etablissement: string | null;
}

/** Ces statuts occupent vraiment un siège. */
const OCCUPE_UN_SIEGE: StatutReservation[] = ['confirmee', 'embarquee', 'terminee', 'absente'];
const EST_CONFIRMEE: StatutReservation[] = ['confirmee', 'embarquee', 'terminee'];

export async function lireTrajet(trajetId: number, moi: Identite) {
  const [ligne, lignesEtapes, monAlerte, reservations] = await Promise.all([
    lireUn<LigneTrajet>('SELECT * FROM vue_trajets WHERE id = :trajetId', { trajetId }),
    lireTout<LigneEtape>(SELECT_ETAPES, { trajetId }),
    // Si j'attendais une partie de cette route, la page s'ouvre directement dessus.
    lireUn<{ montee: number; descente: number }>(
      `SELECT m.ordre AS montee, d.ordre AS descente
       FROM alertes a
       JOIN trajet_etapes m ON m.trajet_id = :trajetId AND m.ville_id = a.ville_depart_id  AND m.arret = TRUE
       JOIN trajet_etapes d ON d.trajet_id = :trajetId AND d.ville_id = a.ville_arrivee_id AND d.arret = TRUE
                           AND d.ordre > m.ordre
       WHERE a.utilisateur_id = :moi
       ORDER BY a.id DESC LIMIT 1`,
      { trajetId, moi: moi.id },
    ),
    lireTout<LigneReservationTrajet>(
      `SELECT r.id, r.passager_id, r.etape_montee, r.etape_descente, r.nb_places, r.montant, r.statut,
              r.message, r.embarque_le,
              u.prenom, u.nom, u.telephone, u.photo_url, u.note_moyenne, u.nb_avis, e.nom AS etablissement
       FROM reservations r
       JOIN utilisateurs u ON u.id = r.passager_id
       LEFT JOIN etablissements e ON e.id = u.etablissement_id
       WHERE r.trajet_id = :trajetId
       ORDER BY r.etape_montee, r.id`,
      { trajetId },
    ),
  ]);
  if (!ligne) throw introuvable("Ce trajet n'existe plus.");

  const jeConduis = ligne.conducteur_id === moi.id;
  const maReservation = reservations.findLast((r) => r.passager_id === moi.id);
  const jeSuisConfirme = maReservation !== undefined && EST_CONFIRMEE.includes(maReservation.statut);
  const surSiege = reservations.filter((r) => OCCUPE_UN_SIEGE.includes(r.statut));

  return {
    ...versTrajet(ligne),
    jeConduis,
    monAlerte: monAlerte ?? null,
    etapes: lignesEtapes.map((etape) => ({
      ...versEtape(etape, ligne.depart_prevu),
      // Places libres sur le morceau de route qui commence à cette étape.
      placesLibres:
        ligne.places_total -
        surSiege
          .filter((r) => r.etape_montee <= etape.ordre && r.etape_descente > etape.ordre)
          .reduce((total, r) => total + r.nb_places, 0),
    })),
    maReservation: maReservation
      ? {
          id: maReservation.id,
          statut: maReservation.statut,
          etapeMontee: maReservation.etape_montee,
          etapeDescente: maReservation.etape_descente,
          nbPlaces: maReservation.nb_places,
          montant: maReservation.montant,
        }
      : null,
    // Tout le monde voit qui voyage, avec le prénom seulement.
    passagers: surSiege.map((r) => ({
      id: r.passager_id,
      prenom: r.prenom,
      photoUrl: r.photo_url,
      nbPlaces: r.nb_places,
      etapeMontee: r.etape_montee,
      etapeDescente: r.etape_descente,
    })),
    // Le téléphone et la plaque ne sont visibles qu'après la confirmation. L'administrateur en a besoin
    // pour joindre le conducteur en cas de problème.
    contact: jeSuisConfirme || jeConduis || moi.role === 'admin' ? await lireContact(ligne) : null,
    // Le conducteur gère ses réservations.
    reservations: jeConduis
      ? reservations
          .filter((r) => r.statut !== 'annulee' && r.statut !== 'refusee')
          .map((r) => ({
            id: r.id,
            statut: r.statut,
            etapeMontee: r.etape_montee,
            etapeDescente: r.etape_descente,
            nbPlaces: r.nb_places,
            montant: r.montant,
            message: r.message,
            embarqueLe: isoOuNull(r.embarque_le),
            passager: {
              id: r.passager_id,
              prenom: r.prenom,
              nom: nomPublic(r.prenom, r.nom),
              photoUrl: r.photo_url,
              noteMoyenne: r.note_moyenne,
              nbAvis: r.nb_avis,
              etablissement: r.etablissement,
              telephone: EST_CONFIRMEE.includes(r.statut) ? r.telephone : null,
            },
          }))
      : null,
  };
}

async function lireContact(ligne: LigneTrajet) {
  const conducteur = await lireUn<{ telephone: string }>('SELECT telephone FROM utilisateurs WHERE id = :id', {
    id: ligne.conducteur_id,
  });
  return { telephone: conducteur!.telephone, immatriculation: ligne.vehicule_immatriculation };
}

/** Les trajets que je conduis, avec le nombre de demandes à traiter. */
export async function listerMesTrajets(conducteurId: number) {
  const lignes = await lireTout<LigneTrajet & { nb_demandes: number; nb_passagers: number }>(
    `SELECT t.*,
            (SELECT COUNT(*) FROM reservations r
             WHERE r.trajet_id = t.id AND r.statut = 'en_attente') AS nb_demandes,
            (SELECT COALESCE(SUM(r.nb_places), 0) FROM reservations r
             WHERE r.trajet_id = t.id AND r.statut IN ('confirmee', 'embarquee', 'terminee')) AS nb_passagers
     FROM vue_trajets t
     WHERE t.conducteur_id = :conducteurId
     ORDER BY t.depart_prevu DESC
     LIMIT 100`,
    { conducteurId },
  );
  return lignes.map((ligne) => ({
    ...versTrajet(ligne),
    nbDemandes: ligne.nb_demandes,
    nbPassagers: ligne.nb_passagers,
  }));
}

/**
 * Mon prochain trajet, comme conducteur ou comme passager : affiché en haut de l'accueil.
 * « monDepart » et « monArrivee » sont mes villes, pas forcément celles de la voiture.
 */
export async function lireProchainTrajet(moi: number) {
  const ligne = await lireUn<
    LigneTrajet & { reservation_id: number | null; montee: string; descente: string; montee_minutes: number }
  >(
    `SELECT t.*, r.id AS reservation_id, vm.nom AS montee, vd.nom AS descente,
            m.minutes_cumulees AS montee_minutes
     FROM vue_trajets t
     LEFT JOIN reservations r
       ON r.trajet_id = t.id AND r.passager_id = :moi AND r.statut IN ('confirmee', 'embarquee')
     JOIN trajet_etapes m ON m.trajet_id = t.id AND m.ordre = COALESCE(r.etape_montee, 0)
     JOIN trajet_etapes d ON d.trajet_id = t.id
      AND d.ordre = COALESCE(r.etape_descente, (SELECT MAX(ordre) FROM trajet_etapes WHERE trajet_id = t.id))
     JOIN villes vm ON vm.id = m.ville_id
     JOIN villes vd ON vd.id = d.ville_id
     WHERE t.statut IN ('planifie', 'en_cours')
       AND t.depart_prevu > NOW() - INTERVAL 12 HOUR
       AND (t.conducteur_id = :moi OR r.id IS NOT NULL)
     ORDER BY t.statut = 'en_cours' DESC, t.depart_prevu
     LIMIT 1`,
    { moi },
  );
  if (!ligne) return { trajet: null };
  return {
    trajet: {
      ...versTrajet(ligne),
      jeConduis: ligne.conducteur_id === moi,
      reservationId: ligne.reservation_id,
      monDepart: ligne.montee,
      monArrivee: ligne.descente,
      monHeure: ajouterMinutes(ligne.depart_prevu, ligne.montee_minutes),
    },
  };
}

// ----- Actions du conducteur -------------------------------------------------

interface TrajetVerrouille {
  id: number;
  statut: StatutTrajet;
  depart_prevu: string;
  places_total: number;
  serie_id: string | null;
  lieu_rdv: string;
  depart_nom: string;
  arrivee_nom: string;
  /** Combien de minutes avant le départ (négatif si l'heure est passée). */
  minutes_avant: number;
}

/** Lit un trajet en le verrouillant : personne d'autre ne peut le changer avant la fin de la transaction. */
export async function verrouillerMonTrajet(cx: PoolConnection, trajetId: number, conducteurId: number) {
  const trajet = await lireUn<TrajetVerrouille & { conducteur_id: number }>(
    `SELECT t.id, t.conducteur_id, t.statut, t.depart_prevu, t.places_total, t.serie_id, t.lieu_rdv,
            vd.nom AS depart_nom, va.nom AS arrivee_nom,
            TIMESTAMPDIFF(MINUTE, NOW(), t.depart_prevu) AS minutes_avant
     FROM trajets t
     JOIN villes vd ON vd.id = t.ville_depart_id
     JOIN villes va ON va.id = t.ville_arrivee_id
     WHERE t.id = :trajetId
     FOR UPDATE OF t`,
    { trajetId },
    cx,
  );
  if (!trajet) throw introuvable("Ce trajet n'existe plus.");
  if (trajet.conducteur_id !== conducteurId) throw interdit("Ce n'est pas ton trajet.");
  return trajet;
}

export const nomLigne = (trajet: { depart_nom: string; arrivee_nom: string }) =>
  `${trajet.depart_nom} vers ${trajet.arrivee_nom}`;

const lirePassagers = (cx: PoolConnection, trajetId: number) =>
  lireTout<{ id: number; passager_id: number; statut: StatutReservation }>(
    `SELECT id, passager_id, statut FROM reservations
     WHERE trajet_id = :trajetId AND statut IN ('en_attente', 'confirmee', 'embarquee')`,
    { trajetId },
    cx,
  );

export async function modifierTrajet(trajetId: number, moi: number, donnees: z.infer<typeof schemaModification>) {
  const notifications = await transaction(async (cx) => {
    const trajet = await verrouillerMonTrajet(cx, trajetId, moi);
    if (trajet.statut !== 'planifie') throw conflit('Ce trajet a déjà commencé : on ne peut plus le modifier.');

    const { occupees, max_voiture } = (await lireUn<{ occupees: number; max_voiture: number }>(
      `SELECT t.places_total - fn_places_libres(t.id, 0, (SELECT MAX(ordre) FROM trajet_etapes WHERE trajet_id = t.id)) AS occupees,
              v.nb_places AS max_voiture
       FROM trajets t JOIN vehicules v ON v.id = t.vehicule_id
       WHERE t.id = :trajetId`,
      { trajetId },
      cx,
    ))!;
    if (donnees.placesTotal < occupees) {
      throw invalide(`${occupees} places sont déjà réservées.`, { placesTotal: `Au moins ${occupees}.` });
    }
    if (donnees.placesTotal > max_voiture) {
      throw invalide(`Ta voiture a ${max_voiture} places pour les passagers.`, { placesTotal: `${max_voiture} au maximum.` });
    }

    await ecrire(
      `UPDATE trajets
       SET lieu_rdv = :lieuRdv, lieu_depose = :lieuDepose, places_total = :placesTotal,
           reservation_auto = :reservationAuto, musique = :musique, fumeur = :fumeur,
           grand_bagage = :grandBagage, commentaire = :commentaire
       WHERE id = :trajetId`,
      { trajetId, ...donnees },
      cx,
    );

    // On ne dérange les passagers que si le lieu de rendez-vous change.
    if (donnees.lieuRdv === trajet.lieu_rdv) return [];
    const passagers = await lirePassagers(cx, trajetId);
    return passagers.map(
      (p): NouvelleNotification => ({
        utilisateurId: p.passager_id,
        type: 'modification',
        titre: 'Le lieu de rendez-vous a changé',
        corps: `${nomLigne(trajet)} : rendez-vous à ${donnees.lieuRdv}.`,
        trajetId,
      }),
    );
  });
  await notifier(...notifications);
  signalerChangementTrajet(trajetId, notifications.map((n) => n.utilisateurId));
  return { id: trajetId };
}

export async function demarrerTrajet(trajetId: number, moi: number) {
  const passagers = await transaction(async (cx) => {
    const trajet = await verrouillerMonTrajet(cx, trajetId, moi);
    if (trajet.statut !== 'planifie') throw conflit('Ce trajet a déjà commencé ou il est terminé.');
    if (trajet.minutes_avant > REGLES.embarquementMinutesAvant) {
      throw conflit(`Tu pourras démarrer ${REGLES.embarquementMinutesAvant} minutes avant l'heure prévue.`, 'TROP_TOT');
    }

    await ecrire("UPDATE trajets SET statut = 'en_cours', demarre_le = NOW() WHERE id = :trajetId", { trajetId }, cx);
    const concernes = await lirePassagers(cx, trajetId);
    // Trop tard pour les demandes restées sans réponse.
    await ecrire(
      "UPDATE reservations SET statut = 'refusee' WHERE trajet_id = :trajetId AND statut = 'en_attente'",
      { trajetId },
      cx,
    );
    return concernes.map(
      (p): NouvelleNotification =>
        p.statut === 'en_attente'
          ? {
              utilisateurId: p.passager_id,
              type: 'refus',
              titre: 'Demande non acceptée',
              corps: `Le trajet ${nomLigne(trajet)} est parti sans réponse du conducteur.`,
              trajetId,
            }
          : {
              utilisateurId: p.passager_id,
              type: 'depart',
              titre: "C'est parti !",
              corps: `Le trajet ${nomLigne(trajet)} vient de démarrer.`,
              trajetId,
            },
    );
  });
  await notifier(...passagers);
  signalerChangementTrajet(trajetId, passagers.map((n) => n.utilisateurId));
}

export async function terminerTrajet(trajetId: number, moi: number) {
  const notifications = await transaction(async (cx) => {
    const trajet = await verrouillerMonTrajet(cx, trajetId, moi);
    if (trajet.statut !== 'en_cours') throw conflit("Démarre d'abord le trajet.");

    const passagers = await lirePassagers(cx, trajetId);
    // Billet scanné = voyage terminé. Billet jamais scanné = absent.
    await ecrire(
      `UPDATE reservations
       SET statut = IF(statut = 'embarquee', 'terminee', 'absente')
       WHERE trajet_id = :trajetId AND statut IN ('confirmee', 'embarquee')`,
      { trajetId },
      cx,
    );
    await ecrire("UPDATE trajets SET statut = 'termine', termine_le = NOW() WHERE id = :trajetId", { trajetId }, cx);

    return passagers
      .filter((p) => p.statut === 'embarquee')
      .map(
        (p): NouvelleNotification => ({
          utilisateurId: p.passager_id,
          type: 'arrivee',
          titre: 'Bien arrivé ?',
          corps: `Ton trajet ${nomLigne(trajet)} est terminé. Donne une note au conducteur.`,
          trajetId,
        }),
      );
  });
  await notifier(...notifications);
  signalerChangementTrajet(trajetId, notifications.map((n) => n.utilisateurId));
}

export async function annulerTrajet(
  trajetId: number,
  conducteurId: number,
  touteLaSerie: boolean,
  parLAdministrateur = false,
) {
  const { notifications, annules } = await transaction(async (cx) => {
    const trajet = await verrouillerMonTrajet(cx, trajetId, conducteurId);
    if (trajet.statut !== 'planifie') throw conflit('On ne peut annuler que les trajets qui ne sont pas partis.');

    const concernes =
      touteLaSerie && trajet.serie_id
        ? await lireTout<{ id: number; depart_prevu: string }>(
            `SELECT id, depart_prevu FROM trajets
             WHERE serie_id = :serieId AND statut = 'planifie' AND depart_prevu >= :depart
             ORDER BY depart_prevu FOR UPDATE`,
            { serieId: trajet.serie_id, depart: trajet.depart_prevu },
            cx,
          )
        : [trajet];

    const titre = parLAdministrateur ? "Trajet annulé par l'administrateur" : 'Trajet annulé par le conducteur';
    const liste: NouvelleNotification[] = [];
    for (const { id, depart_prevu } of concernes) {
      const quand = `${nomLigne(trajet)}, ${enFrancais(depart_prevu)}.`;
      for (const passager of await lirePassagers(cx, id)) {
        liste.push({
          utilisateurId: passager.passager_id,
          type: 'annulation',
          titre,
          corps: `${quand} Cherche une autre voiture.`,
          trajetId: id,
        });
      }
      // Le conducteur n'a rien demandé : il doit l'apprendre lui aussi.
      if (parLAdministrateur) {
        liste.push({ utilisateurId: conducteurId, type: 'annulation', titre, corps: quand, trajetId: id });
      }
      await ecrire(
        `UPDATE reservations SET statut = 'annulee'
         WHERE trajet_id = :id AND statut IN ('en_attente', 'confirmee', 'embarquee')`,
        { id },
        cx,
      );
      await ecrire("UPDATE trajets SET statut = 'annule' WHERE id = :id", { id }, cx);
    }
    return { notifications: liste, annules: concernes.map(({ id }) => id) };
  });
  await notifier(...notifications);
  for (const id of annules) {
    signalerChangementTrajet(id, notifications.filter((n) => n.trajetId === id).map((n) => n.utilisateurId));
  }
  return { nbAnnules: annules.length };
}
