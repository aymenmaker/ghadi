import { ecrire, lireTout, lireUn } from '../../bd.ts';
import { iso } from '../../dates.ts';
import { interdit } from '../../erreurs.ts';
import { envoyerMessage } from '../../temps-reel.ts';
import type { StatutTrajet } from '../trajets/trajets.format.ts';

/**
 * Chaque trajet a UNE discussion : le conducteur et ses passagers.
 * Une personne en attente peut aussi écrire, pour poser une question avant la confirmation.
 */
const RESERVATION_MEMBRE = "('en_attente', 'confirmee', 'embarquee', 'terminee')";

async function lireMembres(trajetId: number): Promise<number[]> {
  const lignes = await lireTout<{ id: number }>(
    `SELECT conducteur_id AS id FROM trajets WHERE id = :trajetId
     UNION
     SELECT passager_id FROM reservations WHERE trajet_id = :trajetId AND statut IN ${RESERVATION_MEMBRE}`,
    { trajetId },
  );
  return lignes.map((ligne) => ligne.id);
}

export async function estMembre(trajetId: number, utilisateurId: number): Promise<boolean> {
  return (await lireMembres(trajetId)).includes(utilisateurId);
}

export async function lirePrenom(utilisateurId: number): Promise<string> {
  const ligne = await lireUn<{ prenom: string }>('SELECT prenom FROM utilisateurs WHERE id = :utilisateurId', {
    utilisateurId,
  });
  return ligne?.prenom ?? '';
}

interface LigneMessage {
  id: number;
  trajet_id: number;
  expediteur_id: number;
  contenu: string;
  cree_le: string;
  prenom: string;
  photo_url: string | null;
}

const SELECT_MESSAGE = `
  SELECT m.id, m.trajet_id, m.expediteur_id, m.contenu, m.cree_le, u.prenom, u.photo_url
  FROM messages m JOIN utilisateurs u ON u.id = m.expediteur_id`;

const versMessage = (m: LigneMessage) => ({
  id: m.id,
  trajetId: m.trajet_id,
  contenu: m.contenu,
  creeLe: iso(m.cree_le),
  expediteur: { id: m.expediteur_id, prenom: m.prenom, photoUrl: m.photo_url },
});

/** Les 50 messages avant « avant » (ou les 50 derniers), du plus ancien au plus récent. */
export async function listerMessages(trajetId: number, moi: number, avant?: number) {
  await verifierMembre(trajetId, moi);
  const lignes = await lireTout<LigneMessage>(
    `${SELECT_MESSAGE}
     WHERE m.trajet_id = :trajetId AND (:avant IS NULL OR m.id < :avant)
     ORDER BY m.id DESC LIMIT 50`,
    { trajetId, avant: avant ?? null },
  );
  return lignes.reverse().map(versMessage);
}

export async function ecrireMessage(trajetId: number, moi: number, contenu: string) {
  const membres = await verifierMembre(trajetId, moi);
  const { insertId } = await ecrire(
    'INSERT INTO messages (trajet_id, expediteur_id, contenu) VALUES (:trajetId, :moi, :contenu)',
    { trajetId, moi, contenu },
  );
  await marquerLu(trajetId, moi);
  const message = versMessage((await lireUn<LigneMessage>(`${SELECT_MESSAGE} WHERE m.id = :insertId`, { insertId }))!);
  envoyerMessage(trajetId, membres, message);
  return message;
}

export async function marquerLu(trajetId: number, moi: number) {
  await verifierMembre(trajetId, moi);
  await ecrire(
    `INSERT INTO lectures (trajet_id, utilisateur_id, dernier_message_id)
     SELECT :trajetId, :moi, COALESCE(MAX(id), 0) FROM messages WHERE trajet_id = :trajetId
     ON DUPLICATE KEY UPDATE dernier_message_id = VALUES(dernier_message_id)`,
    { trajetId, moi },
  );
}

async function verifierMembre(trajetId: number, moi: number): Promise<number[]> {
  const membres = await lireMembres(trajetId);
  if (!membres.includes(moi)) throw interdit('Réserve une place pour parler avec le conducteur.');
  return membres;
}

/** Mes discussions : seulement les trajets où quelqu'un a déjà écrit, ou qui ont des passagers à venir. */
const MES_TRAJETS = `
  SELECT t.id FROM trajets t WHERE t.conducteur_id = :moi
  UNION
  SELECT r.trajet_id FROM reservations r WHERE r.passager_id = :moi AND r.statut IN ${RESERVATION_MEMBRE}`;

export async function listerDiscussions(moi: number) {
  const lignes = await lireTout<{
    id: number;
    statut: StatutTrajet;
    depart_prevu: string;
    depart_nom: string;
    depart_couleur: string;
    arrivee_nom: string;
    arrivee_couleur: string;
    conducteur_id: number;
    conducteur_prenom: string;
    nb_membres: number;
    dernier_contenu: string | null;
    dernier_date: string | null;
    dernier_prenom: string | null;
    dernier_expediteur_id: number | null;
    non_lus: number;
  }>(
    `SELECT t.id, t.statut, t.depart_prevu, t.depart_nom, t.depart_couleur, t.arrivee_nom, t.arrivee_couleur,
            t.conducteur_id, t.conducteur_prenom,
            1 + (SELECT COUNT(*) FROM reservations r
                 WHERE r.trajet_id = t.id AND r.statut IN ${RESERVATION_MEMBRE}) AS nb_membres,
            dm.contenu AS dernier_contenu, dm.cree_le AS dernier_date,
            dm.expediteur_id AS dernier_expediteur_id, u.prenom AS dernier_prenom,
            (SELECT COUNT(*) FROM messages n
             WHERE n.trajet_id = t.id AND n.expediteur_id <> :moi
               AND n.id > COALESCE(l.dernier_message_id, 0)) AS non_lus
     FROM (${MES_TRAJETS}) mes
     JOIN vue_trajets t ON t.id = mes.id
     LEFT JOIN messages dm ON dm.id = (SELECT MAX(id) FROM messages WHERE trajet_id = t.id)
     LEFT JOIN utilisateurs u ON u.id = dm.expediteur_id
     LEFT JOIN lectures l ON l.trajet_id = t.id AND l.utilisateur_id = :moi
     HAVING dernier_date IS NOT NULL OR (t.statut IN ('planifie', 'en_cours') AND nb_membres > 1)
     ORDER BY dernier_date IS NULL, dernier_date DESC, t.depart_prevu
     LIMIT 60`,
    { moi },
  );
  return lignes.map((d) => ({
    trajetId: d.id,
    statut: d.statut,
    departPrevu: iso(d.depart_prevu),
    depart: { nom: d.depart_nom, couleur: d.depart_couleur },
    arrivee: { nom: d.arrivee_nom, couleur: d.arrivee_couleur },
    conducteur: { id: d.conducteur_id, prenom: d.conducteur_prenom },
    nbMembres: d.nb_membres,
    nonLus: d.non_lus,
    dernierMessage: d.dernier_date
      ? {
          contenu: d.dernier_contenu!,
          creeLe: iso(d.dernier_date),
          prenom: d.dernier_prenom!,
          deMoi: d.dernier_expediteur_id === moi,
        }
      : null,
  }));
}

export async function compterMessagesNonLus(moi: number): Promise<number> {
  const ligne = await lireUn<{ n: number }>(
    `SELECT COUNT(*) AS n
     FROM (${MES_TRAJETS}) mes
     JOIN messages m ON m.trajet_id = mes.id AND m.expediteur_id <> :moi
     LEFT JOIN lectures l ON l.trajet_id = mes.id AND l.utilisateur_id = :moi
     WHERE m.id > COALESCE(l.dernier_message_id, 0)`,
    { moi },
  );
  return ligne!.n;
}
