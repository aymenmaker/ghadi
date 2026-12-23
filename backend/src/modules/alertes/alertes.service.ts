import type { z } from 'zod';
import { ecrire, lireTout, lireUn } from '../../bd.ts';
import { enFrancais } from '../../dates.ts';
import { conflit, introuvable, invalide } from '../../erreurs.ts';
import { notifier } from '../notifications/notifications.service.ts';
import type { schemaAlerte } from './alertes.schemas.ts';

export async function listerAlertes(moi: number) {
  const lignes = await lireTout<{
    id: number;
    depart_id: number;
    depart: string;
    depart_ar: string;
    depart_couleur: string;
    arrivee_id: number;
    arrivee: string;
    arrivee_ar: string;
    arrivee_couleur: string;
    date_souhaitee: string | null;
  }>(
    `SELECT a.id, a.date_souhaitee,
            vd.id AS depart_id,  vd.nom AS depart,  vd.nom_ar AS depart_ar,  vd.couleur AS depart_couleur,
            va.id AS arrivee_id, va.nom AS arrivee, va.nom_ar AS arrivee_ar, va.couleur AS arrivee_couleur
     FROM alertes a
     JOIN villes vd ON vd.id = a.ville_depart_id
     JOIN villes va ON va.id = a.ville_arrivee_id
     WHERE a.utilisateur_id = :moi AND (a.date_souhaitee IS NULL OR a.date_souhaitee >= CURDATE())
     ORDER BY a.id DESC`,
    { moi },
  );
  return lignes.map((a) => ({
    id: a.id,
    depart: { id: a.depart_id, nom: a.depart, nomAr: a.depart_ar, couleur: a.depart_couleur },
    arrivee: { id: a.arrivee_id, nom: a.arrivee, nomAr: a.arrivee_ar, couleur: a.arrivee_couleur },
    date: a.date_souhaitee,
  }));
}

export async function creerAlerte(moi: number, { departId, arriveeId, date }: z.infer<typeof schemaAlerte>) {
  if (departId === arriveeId) throw invalide('Choisis deux villes différentes.');
  // « <=> » compare aussi les NULL : deux alertes « n'importe quel jour » sont identiques.
  const existe = await lireUn(
    `SELECT id FROM alertes
     WHERE utilisateur_id = :moi AND ville_depart_id = :departId AND ville_arrivee_id = :arriveeId
       AND date_souhaitee <=> :date`,
    { moi, departId, arriveeId, date },
  );
  if (existe) throw conflit('Cette alerte existe déjà.');
  const { insertId } = await ecrire(
    `INSERT INTO alertes (utilisateur_id, ville_depart_id, ville_arrivee_id, date_souhaitee)
     VALUES (:moi, :departId, :arriveeId, :date)`,
    { moi, departId, arriveeId, date },
  );
  return { id: insertId };
}

export async function supprimerAlerte(id: number, moi: number) {
  const { affectedRows } = await ecrire('DELETE FROM alertes WHERE id = :id AND utilisateur_id = :moi', { id, moi });
  if (affectedRows === 0) throw introuvable("Cette alerte n'existe plus.");
}

/**
 * Appelée après chaque publication : prévient les étudiants qui attendaient cette ligne.
 * Une répétition de 10 trajets n'envoie qu'une notification par personne, pour la première date.
 */
export async function prevenirAlertes(trajetIds: number[]) {
  const liste = trajetIds.map(Number).join(','); // des nombres créés par MySQL, sans danger dans le SQL
  const lignes = await lireTout<{
    utilisateur_id: number;
    trajet_id: number;
    depart: string;
    arrivee: string;
    heure: string;
    prix: number;
  }>(
    `SELECT a.utilisateur_id, t.id AS trajet_id, vm.nom AS depart, vd.nom AS arrivee,
            t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE AS heure,
            fn_prix_segment(t.prix, d.km_cumule - m.km_cumule, t.distance_km) AS prix
     FROM trajets t
     JOIN trajet_etapes m ON m.trajet_id = t.id AND m.arret = TRUE
     JOIN trajet_etapes d ON d.trajet_id = t.id AND d.arret = TRUE AND d.ordre > m.ordre
     JOIN alertes a       ON a.ville_depart_id = m.ville_id AND a.ville_arrivee_id = d.ville_id
     JOIN utilisateurs u  ON u.id = a.utilisateur_id
     JOIN villes vm ON vm.id = m.ville_id
     JOIN villes vd ON vd.id = d.ville_id
     WHERE t.id IN (${liste})
       AND a.utilisateur_id <> t.conducteur_id
       AND (a.date_souhaitee IS NULL OR a.date_souhaitee = DATE(t.depart_prevu + INTERVAL m.minutes_cumulees MINUTE))
       AND (t.femmes_uniquement = FALSE OR u.genre = 'femme')
     ORDER BY heure`,
  );

  const dejaPrevenus = new Set<number>();
  for (const ligne of lignes) {
    if (dejaPrevenus.has(ligne.utilisateur_id)) continue;
    dejaPrevenus.add(ligne.utilisateur_id);
    await notifier({
      utilisateurId: ligne.utilisateur_id,
      trajetId: ligne.trajet_id,
      type: 'alerte',
      titre: 'Un trajet pour toi',
      corps: `${ligne.depart} vers ${ligne.arrivee}, ${enFrancais(ligne.heure)}, ${ligne.prix} DH.`,
    });
  }
}
