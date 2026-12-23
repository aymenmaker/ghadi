import { iso } from '../../dates.ts';
import { ecrire, lireTout, lireUn } from '../../bd.ts';
import { envoyerNotification } from '../../temps-reel.ts';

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

export interface NouvelleNotification {
  utilisateurId: number;
  type: TypeNotification;
  titre: string;
  corps: string;
  trajetId: number | null;
}

/** Enregistre chaque notification, puis l'envoie tout de suite aux téléphones connectés. */
export async function notifier(...notifications: NouvelleNotification[]) {
  for (const { utilisateurId, type, titre, corps, trajetId } of notifications) {
    const { insertId } = await ecrire(
      `INSERT INTO notifications (utilisateur_id, type, titre, corps, trajet_id)
       VALUES (:utilisateurId, :type, :titre, :corps, :trajetId)`,
      { utilisateurId, type, titre, corps, trajetId },
    );
    const ligne = await lireUn<LigneNotification>('SELECT * FROM notifications WHERE id = :insertId', { insertId });
    envoyerNotification(utilisateurId, versNotification(ligne!));
  }
}

interface LigneNotification {
  id: number;
  type: TypeNotification;
  titre: string;
  corps: string;
  trajet_id: number | null;
  lue: number;
  cree_le: string;
}

const versNotification = (n: LigneNotification) => ({
  id: n.id,
  type: n.type,
  titre: n.titre,
  corps: n.corps,
  trajetId: n.trajet_id,
  lue: Boolean(n.lue),
  creeLe: iso(n.cree_le),
});

export async function listerNotifications(utilisateurId: number) {
  const lignes = await lireTout<LigneNotification>(
    'SELECT * FROM notifications WHERE utilisateur_id = :utilisateurId ORDER BY id DESC LIMIT 60',
    { utilisateurId },
  );
  return lignes.map(versNotification);
}

export async function compterNonLues(utilisateurId: number) {
  const ligne = await lireUn<{ n: number }>(
    'SELECT COUNT(*) AS n FROM notifications WHERE utilisateur_id = :utilisateurId AND lue = FALSE',
    { utilisateurId },
  );
  return ligne!.n;
}

export async function toutMarquerLu(utilisateurId: number) {
  await ecrire('UPDATE notifications SET lue = TRUE WHERE utilisateur_id = :utilisateurId AND lue = FALSE', {
    utilisateurId,
  });
}
