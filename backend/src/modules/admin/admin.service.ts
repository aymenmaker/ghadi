import { ecrire, lireTout } from '../../bd.ts';
import { iso, isoOuNull } from '../../dates.ts';
import { conflit, introuvable } from '../../erreurs.ts';
import { fermerSessions, prevenirPoste } from '../../temps-reel.ts';
import { annulerReservation } from '../reservations/reservations.service.ts';
import { annulerTrajet } from '../trajets/trajets.service.ts';

export async function listerUtilisateurs(recherche: string) {
  const lignes = await lireTout<{
    id: number;
    prenom: string;
    nom: string;
    email: string;
    photo_url: string | null;
    etablissement: string | null;
    note_moyenne: number;
    nb_avis: number;
    est_bloque: number;
    cree_le: string;
    nb_signalements: number;
  }>(
    `SELECT u.id, u.prenom, u.nom, u.email, u.photo_url, u.note_moyenne, u.nb_avis, u.est_bloque, u.cree_le,
            e.nom AS etablissement,
            (SELECT COUNT(*) FROM signalements s WHERE s.cible_id = u.id) AS nb_signalements
     FROM utilisateurs u
     LEFT JOIN etablissements e ON e.id = u.etablissement_id
     WHERE u.role = 'etudiant'
       AND CONCAT_WS(' ', u.prenom, u.nom, u.prenom, u.email, e.nom) LIKE :motif
     ORDER BY u.est_bloque DESC, nb_signalements DESC, u.nom, u.prenom
     LIMIT 100`,
    { motif: `%${recherche.replace(/[%_\\]/g, '\\$&')}%` },
  );
  return lignes.map((u) => ({
    id: u.id,
    nom: `${u.prenom} ${u.nom}`,
    prenom: u.prenom,
    email: u.email,
    photoUrl: u.photo_url,
    etablissement: u.etablissement,
    noteMoyenne: u.note_moyenne,
    nbAvis: u.nb_avis,
    estBloque: Boolean(u.est_bloque),
    nbSignalements: u.nb_signalements,
    creeLe: iso(u.cree_le),
  }));
}

export async function changerBlocage(id: number, bloque: boolean) {
  const { affectedRows } = await ecrire(
    "UPDATE utilisateurs SET est_bloque = :bloque WHERE id = :id AND role = 'etudiant'",
    { id, bloque },
  );
  if (affectedRows === 0) throw introuvable("Ce compte étudiant n'existe pas.");
  if (bloque) {
    // La personne est déconnectée tout de suite, sur tous ses appareils.
    await ecrire('DELETE FROM sessions WHERE utilisateur_id = :id', { id });
    fermerSessions(id);
    await annulerSesVoyages(id);
  }
  prevenirPoste();
  return { id, estBloque: bloque };
}

/** Personne ne doit attendre une voiture qui ne viendra pas, ni garder un siège pour un passager bloqué. */
async function annulerSesVoyages(id: number) {
  const trajets = await lireTout<{ id: number }>(
    "SELECT id FROM trajets WHERE conducteur_id = :id AND statut = 'planifie'",
    { id },
  );
  for (const trajet of trajets) await annulerTrajet(trajet.id, id, false);

  const reservations = await lireTout<{ id: number }>(
    `SELECT r.id FROM reservations r JOIN trajets t ON t.id = r.trajet_id
     WHERE r.passager_id = :id AND r.statut IN ('en_attente', 'confirmee') AND t.statut = 'planifie'`,
    { id },
  );
  for (const reservation of reservations) await annulerReservation(reservation.id, id);
}

export async function listerSignalements(statut: 'ouvert' | 'traite' | 'rejete') {
  const lignes = await lireTout<{
    id: number;
    motif: string;
    description: string;
    statut: string;
    cree_le: string;
    traite_le: string | null;
    trajet_id: number | null;
    ligne: string | null;
    auteur_id: number;
    auteur: string;
    cible_id: number;
    cible: string;
    cible_bloquee: number;
  }>(
    `SELECT s.id, s.motif, s.description, s.statut, s.cree_le, s.traite_le, s.trajet_id,
            CONCAT(t.depart_nom, ' vers ', t.arrivee_nom) AS ligne,
            a.id AS auteur_id, CONCAT(a.prenom, ' ', a.nom) AS auteur,
            c.id AS cible_id,  CONCAT(c.prenom, ' ', c.nom) AS cible, c.est_bloque AS cible_bloquee
     FROM signalements s
     JOIN utilisateurs a ON a.id = s.auteur_id
     JOIN utilisateurs c ON c.id = s.cible_id
     LEFT JOIN vue_trajets t ON t.id = s.trajet_id
     WHERE s.statut = :statut
     ORDER BY s.id DESC LIMIT 100`,
    { statut },
  );
  return lignes.map((s) => ({
    id: s.id,
    motif: s.motif,
    description: s.description,
    statut: s.statut,
    creeLe: iso(s.cree_le),
    traiteLe: isoOuNull(s.traite_le),
    trajet: s.trajet_id ? { id: s.trajet_id, ligne: s.ligne! } : null,
    auteur: { id: s.auteur_id, nom: s.auteur },
    cible: { id: s.cible_id, nom: s.cible, estBloquee: Boolean(s.cible_bloquee) },
  }));
}

export async function traiterSignalement(id: number, adminId: number, statut: 'traite' | 'rejete') {
  const { affectedRows } = await ecrire(
    `UPDATE signalements SET statut = :statut, traite_par = :adminId, traite_le = NOW()
     WHERE id = :id AND statut = 'ouvert'`,
    { id, adminId, statut },
  );
  if (affectedRows === 0) throw conflit('Ce signalement est déjà traité.');
  prevenirPoste();
  return { id, statut };
}
