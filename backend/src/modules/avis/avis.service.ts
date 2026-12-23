import type { z } from 'zod';
import { ecrire, lireTout, lireUn } from '../../bd.ts';
import { iso } from '../../dates.ts';
import { conflit, interdit } from '../../erreurs.ts';
import { notifier } from '../notifications/notifications.service.ts';
import { nomPublic } from '../profil/profil.format.ts';
import type { schemaAvis } from './avis.schemas.ts';

/**
 * Qui peut noter qui ? Seulement deux personnes qui ont vraiment voyagé ensemble :
 * le conducteur et un passager dont le billet a été scanné, sur un trajet terminé.
 */
const VOYAGES_PARTAGES = `
  SELECT t.id AS trajet_id, t.conducteur_id AS a, r.passager_id AS b
  FROM trajets t JOIN reservations r ON r.trajet_id = t.id AND r.statut = 'terminee'
  WHERE t.statut = 'termine'`;

export async function donnerAvis(moi: number, avis: z.infer<typeof schemaAvis>) {
  const { trajetId, destinataireId, note, commentaire } = avis;
  const ensemble = await lireUn(
    `SELECT 1 FROM (${VOYAGES_PARTAGES}) v
     WHERE v.trajet_id = :trajetId
       AND ((v.a = :moi AND v.b = :destinataireId) OR (v.b = :moi AND v.a = :destinataireId))`,
    { trajetId, moi, destinataireId },
  );
  if (!ensemble) throw interdit('Tu peux noter seulement une personne avec qui tu as voyagé.');

  const dejaDonne = await lireUn(
    'SELECT id FROM avis WHERE trajet_id = :trajetId AND auteur_id = :moi AND destinataire_id = :destinataireId',
    { trajetId, moi, destinataireId },
  );
  if (dejaDonne) throw conflit('Tu as déjà noté cette personne pour ce trajet.');

  const { insertId } = await ecrire(
    `INSERT INTO avis (trajet_id, auteur_id, destinataire_id, note, commentaire)
     VALUES (:trajetId, :moi, :destinataireId, :note, :commentaire)`,
    { trajetId, moi, destinataireId, note, commentaire },
  );
  // La note moyenne du destinataire est mise à jour par le trigger tr_avis_apres_insertion.
  await notifier({
    utilisateurId: destinataireId,
    trajetId,
    type: 'avis',
    titre: 'Nouvel avis',
    corps: `Tu as reçu ${note} étoile${note > 1 ? 's' : ''} sur 5.`,
  });
  return { id: insertId };
}

/** Les personnes que je n'ai pas encore notées, sur les 60 derniers jours. */
export async function listerAvisADonner(moi: number) {
  const lignes = await lireTout<{
    trajet_id: number;
    depart_nom: string;
    arrivee_nom: string;
    depart_prevu: string;
    personne_id: number;
    prenom: string;
    nom: string;
    photo_url: string | null;
    est_conducteur: number;
  }>(
    `SELECT t.id AS trajet_id, t.depart_nom, t.arrivee_nom, t.depart_prevu,
            u.id AS personne_id, u.prenom, u.nom, u.photo_url, u.id = t.conducteur_id AS est_conducteur
     FROM (${VOYAGES_PARTAGES}) v
     JOIN vue_trajets t  ON t.id = v.trajet_id
     JOIN utilisateurs u ON u.id = IF(v.a = :moi, v.b, v.a)
     WHERE (v.a = :moi OR v.b = :moi)
       AND t.depart_prevu > NOW() - INTERVAL 60 DAY
       AND NOT EXISTS (
         SELECT 1 FROM avis a
         WHERE a.trajet_id = v.trajet_id AND a.auteur_id = :moi AND a.destinataire_id = u.id
       )
     ORDER BY t.depart_prevu DESC`,
    { moi },
  );
  return lignes.map((l) => ({
    trajetId: l.trajet_id,
    ligne: `${l.depart_nom} vers ${l.arrivee_nom}`,
    departPrevu: iso(l.depart_prevu),
    personne: {
      id: l.personne_id,
      prenom: l.prenom,
      nom: nomPublic(l.prenom, l.nom),
      photoUrl: l.photo_url,
      estConducteur: Boolean(l.est_conducteur),
    },
  }));
}
