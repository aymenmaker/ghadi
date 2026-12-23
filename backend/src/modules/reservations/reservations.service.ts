import type { PoolConnection } from 'mysql2/promise';
import type { z } from 'zod';
import { ecrire, lireTout, lireUn, transaction } from '../../bd.ts';
import { ajouterMinutes, enFrancais, iso } from '../../dates.ts';
import { conflit, ErreurApi, interdit, introuvable, invalide } from '../../erreurs.ts';
import { REGLES } from '../../regles.ts';
import { creerCodeBillet } from '../../securite.ts';
import { signalerChangementTrajet } from '../../temps-reel.ts';
import { notifier } from '../notifications/notifications.service.ts';
import { nomPublic } from '../profil/profil.format.ts';
import { versTrajet, type LigneTrajet, type StatutTrajet } from '../trajets/trajets.format.ts';
import { verrouillerMonTrajet } from '../trajets/trajets.service.ts';
import type { StatutReservation } from './reservations.format.ts';
import type { schemaReservation } from './reservations.schemas.ts';

// ----- Réserver --------------------------------------------------------------

/**
 * Réserve une place.
 *
 * Le problème à éviter : deux étudiants prennent la dernière place à la même seconde.
 * La solution : « SELECT … FOR UPDATE » verrouille la ligne du trajet. La deuxième demande
 * attend la fin de la première, puis recompte les places : il n'y en a plus, elle est refusée.
 *
 * On verrouille aussi le compte du passager, pour qu'il ne réserve pas deux voitures à la fois.
 * Partout dans ce fichier, l'ordre est le même : le trajet, puis la personne. Avec deux ordres
 * différents, deux transactions pourraient s'attendre l'une l'autre sans fin (interblocage).
 */
export async function reserver(moi: number, demande: z.infer<typeof schemaReservation>) {
  const { trajetId, etapeMontee, etapeDescente, nbPlaces, message } = demande;

  const resultat = await transaction(async (cx) => {
    const trajet = await lireUn<{
      conducteur_id: number;
      statut: StatutTrajet;
      depart_prevu: string;
      reservation_auto: number;
      femmes_uniquement: number;
      parti: number;
    }>(
      `SELECT conducteur_id, statut, depart_prevu, reservation_auto, femmes_uniquement, depart_prevu < NOW() AS parti
       FROM trajets WHERE id = :trajetId FOR UPDATE`,
      { trajetId },
      cx,
    );
    if (!trajet) throw introuvable("Ce trajet n'existe plus.");
    if (trajet.statut !== 'planifie' || trajet.parti) throw conflit('Ce trajet est déjà parti ou annulé.');
    if (trajet.conducteur_id === moi) throw interdit('Tu conduis ce trajet : tu as déjà ta place.');

    const passager = await lireUn<{ prenom: string; nom: string; genre: string }>(
      'SELECT prenom, nom, genre FROM utilisateurs WHERE id = :moi FOR UPDATE',
      { moi },
      cx,
    );
    if (trajet.femmes_uniquement && passager!.genre !== 'femme') {
      throw interdit('La conductrice a réservé ce trajet aux femmes.');
    }

    const segment = await lireUn<{
      minutes_montee: number;
      minutes_descente: number;
      montee: string;
      descente: string;
      libres: number;
      montant: number;
    }>(
      `SELECT m.minutes_cumulees AS minutes_montee, d.minutes_cumulees AS minutes_descente,
              vm.nom AS montee, vd.nom AS descente,
              fn_places_libres(t.id, m.ordre, d.ordre) AS libres,
              fn_prix_segment(t.prix, d.km_cumule - m.km_cumule, t.distance_km) * :nbPlaces AS montant
       FROM trajets t
       JOIN trajet_etapes m ON m.trajet_id = t.id AND m.ordre = :etapeMontee   AND m.arret = TRUE
       JOIN trajet_etapes d ON d.trajet_id = t.id AND d.ordre = :etapeDescente AND d.arret = TRUE
       JOIN villes vm ON vm.id = m.ville_id
       JOIN villes vd ON vd.id = d.ville_id
       WHERE t.id = :trajetId AND d.ordre > m.ordre`,
      { trajetId, etapeMontee, etapeDescente, nbPlaces },
      cx,
    );
    if (!segment) throw invalide("Le conducteur ne s'arrête pas dans ces villes.");
    if (segment.libres < nbPlaces) {
      throw new ErreurApi(
        409,
        'COMPLET',
        segment.libres <= 0
          ? 'Trop tard : la dernière place vient de partir.'
          : `Il reste seulement ${segment.libres} place${segment.libres > 1 ? 's' : ''} sur ce trajet.`,
      );
    }

    await verifierPasDejaReserve(cx, moi, trajetId);
    const occupe = await autreVoyage(
      cx,
      moi,
      ajouterMinutes(trajet.depart_prevu, segment.minutes_montee),
      ajouterMinutes(trajet.depart_prevu, segment.minutes_descente),
    );
    if (occupe) throw conflit(`Tu as déjà une place dans une autre voiture ${occupe}.`, 'DEJA_OCCUPE');

    const statut: StatutReservation = trajet.reservation_auto ? 'confirmee' : 'en_attente';
    const { insertId } = await ecrire(
      `INSERT INTO reservations
         (trajet_id, passager_id, etape_montee, etape_descente, nb_places, montant, statut, code_billet, message)
       VALUES
         (:trajetId, :moi, :etapeMontee, :etapeDescente, :nbPlaces, :montant, :statut, :code, :message)`,
      {
        trajetId,
        moi,
        etapeMontee,
        etapeDescente,
        nbPlaces,
        montant: segment.montant,
        statut,
        code: await codeLibre(cx),
        message,
      },
      cx,
    );
    return { id: insertId, statut, trajet, segment, passager: passager! };
  });

  const { trajet, segment, passager, statut } = resultat;
  const nom = nomPublic(passager.prenom, passager.nom);
  const places = nbPlaces > 1 ? `${nbPlaces} places` : '1 place';
  await notifier({
    utilisateurId: trajet.conducteur_id,
    trajetId,
    ...(statut === 'confirmee'
      ? { type: 'confirmation', titre: 'Nouvelle réservation', corps: `${nom} monte à ${segment.montee} (${places}).` }
      : {
          type: 'demande',
          titre: 'Nouvelle demande',
          corps: `${nom} voudrait ${places} de ${segment.montee} à ${segment.descente}.`,
        }),
  });
  signalerChangementTrajet(trajetId, [trajet.conducteur_id]);
  return { id: resultat.id, statut };
}

async function verifierPasDejaReserve(cx: PoolConnection, moi: number, trajetId: number) {
  const active = await lireUn(
    `SELECT id FROM reservations
     WHERE trajet_id = :trajetId AND passager_id = :moi AND statut IN ('en_attente', 'confirmee', 'embarquee')`,
    { trajetId, moi },
    cx,
  );
  if (active) throw conflit('Tu as déjà une réservation sur ce trajet.', 'DEJA_RESERVE');
}

/**
 * Un passager ne peut pas être dans deux voitures en même temps.
 * Renvoie l'heure de l'autre voyage, ou null si la personne est libre.
 */
async function autreVoyage(cx: PoolConnection, passagerId: number, debut: string, fin: string) {
  const autre = await lireUn<{ heure: string }>(
    `SELECT t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE AS heure
     FROM reservations r
     JOIN trajets t       ON t.id = r.trajet_id AND t.statut IN ('planifie', 'en_cours')
     JOIN trajet_etapes m ON m.trajet_id = t.id AND m.ordre = r.etape_montee
     JOIN trajet_etapes d ON d.trajet_id = t.id AND d.ordre = r.etape_descente
     WHERE r.passager_id = :passagerId
       AND r.statut IN ('confirmee', 'embarquee')
       AND t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE < :fin
       AND t.depart_prevu + INTERVAL d.minutes_cumulees MINUTE > :debut
     LIMIT 1`,
    { passagerId, debut, fin },
    cx,
  );
  return autre ? enFrancais(autre.heure) : null;
}

async function codeLibre(cx: PoolConnection): Promise<string> {
  const code = creerCodeBillet();
  const existe = await lireUn('SELECT id FROM reservations WHERE code_billet = :code', { code }, cx);
  return existe ? codeLibre(cx) : code;
}

// ----- Mes réservations ------------------------------------------------------

interface LigneReservation extends LigneTrajet {
  reservation_id: number;
  reservation_statut: StatutReservation;
  etape_montee: number;
  etape_descente: number;
  nb_places: number;
  montant: number;
  code_billet: string;
  montee_nom: string;
  montee_nom_ar: string;
  montee_couleur: string;
  montee_minutes: number;
  descente_nom: string;
  descente_nom_ar: string;
  descente_couleur: string;
  descente_minutes: number;
  km: number;
  avis_donne: number;
}

const SELECT_RESERVATION = `
  SELECT t.*,
         r.id AS reservation_id, r.statut AS reservation_statut, r.etape_montee, r.etape_descente,
         r.nb_places, r.montant, r.code_billet,
         vm.nom AS montee_nom, vm.nom_ar AS montee_nom_ar, vm.couleur AS montee_couleur,
         m.minutes_cumulees AS montee_minutes,
         vd.nom AS descente_nom, vd.nom_ar AS descente_nom_ar, vd.couleur AS descente_couleur,
         d.minutes_cumulees AS descente_minutes,
         d.km_cumule - m.km_cumule AS km,
         EXISTS (SELECT 1 FROM avis a WHERE a.trajet_id = r.trajet_id AND a.auteur_id = r.passager_id) AS avis_donne
  FROM reservations r
  JOIN vue_trajets t   ON t.id = r.trajet_id
  JOIN trajet_etapes m ON m.trajet_id = r.trajet_id AND m.ordre = r.etape_montee
  JOIN trajet_etapes d ON d.trajet_id = r.trajet_id AND d.ordre = r.etape_descente
  JOIN villes vm ON vm.id = m.ville_id
  JOIN villes vd ON vd.id = d.ville_id`;

function versReservation(l: LigneReservation) {
  const confirmee = ['confirmee', 'embarquee', 'terminee'].includes(l.reservation_statut);
  return {
    id: l.reservation_id,
    statut: l.reservation_statut,
    nbPlaces: l.nb_places,
    montant: l.montant,
    km: l.km,
    montee: {
      ordre: l.etape_montee,
      ville: { nom: l.montee_nom, nomAr: l.montee_nom_ar, couleur: l.montee_couleur },
      heure: ajouterMinutes(l.depart_prevu, l.montee_minutes),
    },
    descente: {
      ordre: l.etape_descente,
      ville: { nom: l.descente_nom, nomAr: l.descente_nom_ar, couleur: l.descente_couleur },
      heure: ajouterMinutes(l.depart_prevu, l.descente_minutes),
    },
    // Pas de billet tant que le conducteur n'a pas accepté.
    codeBillet: confirmee ? l.code_billet : null,
    immatriculation: confirmee ? l.vehicule_immatriculation : null,
    avisDonne: Boolean(l.avis_donne),
    trajet: versTrajet(l),
  };
}

export async function listerMesReservations(moi: number) {
  const lignes = await lireTout<LigneReservation>(
    `${SELECT_RESERVATION} WHERE r.passager_id = :moi ORDER BY t.depart_prevu DESC LIMIT 100`,
    { moi },
  );
  return lignes.map(versReservation);
}

export async function lireReservation(id: number, moi: number) {
  const ligne = await lireUn<LigneReservation>(`${SELECT_RESERVATION} WHERE r.id = :id AND r.passager_id = :moi`, {
    id,
    moi,
  });
  if (!ligne) throw introuvable("Cette réservation n'existe pas.");
  return versReservation(ligne);
}

export async function annulerReservation(id: number, moi: number) {
  const infos = await transaction(async (cx) => {
    // Le trajet d'abord : si le conducteur est en train d'accepter, on attend qu'il ait fini.
    // Sans ce verrou, son « confirmée » pourrait écraser notre « annulée ».
    await lireUn(
      `SELECT t.id FROM trajets t JOIN reservations r ON r.trajet_id = t.id
       WHERE r.id = :id AND r.passager_id = :moi FOR UPDATE OF t`,
      { id, moi },
      cx,
    );
    const r = await lireUn<{
      statut: StatutReservation;
      trajet_id: number;
      trajet_statut: StatutTrajet;
      conducteur_id: number;
      depart_prevu: string;
      prenom: string;
      nom: string;
    }>(
      `SELECT r.statut, r.trajet_id, t.statut AS trajet_statut, t.conducteur_id, t.depart_prevu, u.prenom, u.nom
       FROM reservations r
       JOIN trajets t      ON t.id = r.trajet_id
       JOIN utilisateurs u ON u.id = r.passager_id
       WHERE r.id = :id AND r.passager_id = :moi`,
      { id, moi },
      cx,
    );
    if (!r) throw introuvable("Cette réservation n'existe pas.");
    if (r.trajet_statut !== 'planifie' || !['en_attente', 'confirmee'].includes(r.statut)) {
      throw conflit('Cette réservation ne peut plus être annulée.');
    }
    await ecrire("UPDATE reservations SET statut = 'annulee' WHERE id = :id", { id }, cx);
    return r;
  });
  await notifier({
    utilisateurId: infos.conducteur_id,
    trajetId: infos.trajet_id,
    type: 'annulation',
    titre: 'Un passager a annulé',
    corps: `${nomPublic(infos.prenom, infos.nom)} ne vient plus ${enFrancais(iso(infos.depart_prevu))}. Sa place est libre.`,
  });
  signalerChangementTrajet(infos.trajet_id, [infos.conducteur_id]);
}

// ----- Réponse du conducteur -------------------------------------------------

export async function repondre(id: number, moi: number, accepter: boolean) {
  const infos = await transaction(async (cx) => {
    const cible = await lireUn<{ trajet_id: number }>('SELECT trajet_id FROM reservations WHERE id = :id', { id }, cx);
    if (!cible) throw introuvable("Cette demande n'existe plus.");
    // On verrouille d'abord le trajet, comme dans reserver() : toujours dans le même ordre.
    const trajet = await verrouillerMonTrajet(cx, cible.trajet_id, moi);

    const r = await lireUn<{
      passager_id: number;
      statut: StatutReservation;
      nb_places: number;
      libres: number;
      minutes_montee: number;
      minutes_descente: number;
    }>(
      `SELECT r.passager_id, r.statut, r.nb_places,
              fn_places_libres(r.trajet_id, r.etape_montee, r.etape_descente) AS libres,
              m.minutes_cumulees AS minutes_montee, d.minutes_cumulees AS minutes_descente
       FROM reservations r
       JOIN trajet_etapes m ON m.trajet_id = r.trajet_id AND m.ordre = r.etape_montee
       JOIN trajet_etapes d ON d.trajet_id = r.trajet_id AND d.ordre = r.etape_descente
       WHERE r.id = :id`,
      { id },
      cx,
    );
    if (r!.statut !== 'en_attente') throw conflit('Tu as déjà répondu, ou le passager a annulé.');
    if (trajet.statut !== 'planifie') throw conflit('Ce trajet est déjà parti ou annulé.');

    if (accepter) {
      if (r!.libres < r!.nb_places) {
        throw new ErreurApi(409, 'COMPLET', "Il n'y a plus assez de places sur cette partie du trajet.");
      }
      // Entre-temps, le passager a peut-être trouvé une autre voiture à la même heure.
      await lireUn('SELECT id FROM utilisateurs WHERE id = :id FOR UPDATE', { id: r!.passager_id }, cx);
      const occupe = await autreVoyage(
        cx,
        r!.passager_id,
        ajouterMinutes(trajet.depart_prevu, r!.minutes_montee),
        ajouterMinutes(trajet.depart_prevu, r!.minutes_descente),
      );
      if (occupe) throw conflit('Ce passager a déjà une place dans une autre voiture à la même heure.', 'DEJA_OCCUPE');
    }
    const statut: StatutReservation = accepter ? 'confirmee' : 'refusee';
    await ecrire('UPDATE reservations SET statut = :statut WHERE id = :id', { id, statut }, cx);
    return { passagerId: r!.passager_id, trajet, statut };
  });

  const { trajet, passagerId } = infos;
  const quand = enFrancais(iso(trajet.depart_prevu));
  await notifier({
    utilisateurId: passagerId,
    trajetId: trajet.id,
    ...(accepter
      ? { type: 'confirmation', titre: 'Ta place est réservée', corps: `${trajet.depart_nom} vers ${trajet.arrivee_nom}, ${quand}. Ton billet est prêt.` }
      : { type: 'refus', titre: 'Demande refusée', corps: `${trajet.depart_nom} vers ${trajet.arrivee_nom}, ${quand}. Cherche une autre voiture.` }),
  });
  signalerChangementTrajet(trajet.id, [passagerId]);
  return { id, statut: infos.statut };
}

// ----- Embarquement : le conducteur scanne le billet -------------------------

export async function embarquer(trajetId: number, moi: number, code: string) {
  const passager = await transaction(async (cx) => {
    const trajet = await verrouillerMonTrajet(cx, trajetId, moi);
    if (trajet.statut !== 'planifie' && trajet.statut !== 'en_cours') {
      throw conflit('Ce trajet est terminé ou annulé.');
    }
    if (trajet.minutes_avant > REGLES.embarquementMinutesAvant) {
      throw conflit(
        `Tu pourras scanner les billets ${REGLES.embarquementMinutesAvant} minutes avant le départ.`,
        'TROP_TOT',
      );
    }

    const r = await lireUn<{
      id: number;
      statut: StatutReservation;
      nb_places: number;
      montant: number;
      descente: string;
      passager_id: number;
      prenom: string;
      nom: string;
      photo_url: string | null;
    }>(
      `SELECT r.id, r.statut, r.nb_places, r.montant, v.nom AS descente,
              u.id AS passager_id, u.prenom, u.nom, u.photo_url
       FROM reservations r
       JOIN utilisateurs u  ON u.id = r.passager_id
       JOIN trajet_etapes d ON d.trajet_id = r.trajet_id AND d.ordre = r.etape_descente
       JOIN villes v        ON v.id = d.ville_id
       WHERE r.code_billet = :code AND r.trajet_id = :trajetId`,
      { code, trajetId },
      cx,
    );
    if (!r) throw introuvable("Ce billet n'est pas pour ce trajet.");
    if (r.statut === 'embarquee') throw conflit(`Le billet de ${r.prenom} est déjà scanné.`, 'DEJA_SCANNE');
    if (r.statut !== 'confirmee') throw conflit("Cette réservation n'est pas confirmée.");

    await ecrire("UPDATE reservations SET statut = 'embarquee', embarque_le = NOW() WHERE id = :id", { id: r.id }, cx);
    return r;
  });
  signalerChangementTrajet(trajetId, [passager.passager_id]);
  return {
    reservationId: passager.id,
    nom: nomPublic(passager.prenom, passager.nom),
    photoUrl: passager.photo_url,
    nbPlaces: passager.nb_places,
    montant: passager.montant,
    descente: passager.descente,
  };
}
