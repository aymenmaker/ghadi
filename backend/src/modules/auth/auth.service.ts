import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { ecrire, lireUn } from '../../bd.ts';
import { conflit, ErreurApi, interdit, invalide, nonConnecte } from '../../erreurs.ts';
import { REGLES } from '../../regles.ts';
import {
  creerJetonAcces,
  creerJetonRafraichissement,
  empreinte,
  hacherMotDePasse,
  verifierMotDePasse,
  type Role,
} from '../../securite.ts';
import { prevenirPoste } from '../../temps-reel.ts';
import { SELECT_UTILISATEUR, versMonProfil, type LigneUtilisateur } from '../profil/profil.format.ts';
import type { schemaChangerMotDePasse, schemaConnexion, schemaInscription } from './auth.schemas.ts';

export async function inscrire(donnees: z.infer<typeof schemaInscription>, appareil?: string) {
  const { prenom, nom, email, telephone, genre, etablissementId, motDePasse } = donnees;

  const existant = await lireUn<{ email: string; telephone: string }>(
    'SELECT email, telephone FROM utilisateurs WHERE email = :email OR telephone = :telephone LIMIT 1',
    { email, telephone },
  );
  if (existant?.email === email) {
    throw new ErreurApi(409, 'EMAIL_PRIS', 'Un compte existe déjà avec cette adresse e-mail.', {
      email: 'Cette adresse est déjà utilisée.',
    });
  }
  if (existant) {
    throw new ErreurApi(409, 'TELEPHONE_PRIS', 'Un compte existe déjà avec ce numéro.', {
      telephone: 'Ce numéro est déjà utilisé.',
    });
  }
  if (!(await lireUn('SELECT id FROM etablissements WHERE id = :etablissementId', { etablissementId }))) {
    throw invalide('Établissement inconnu.', { etablissementId: 'Choisis ton établissement dans la liste.' });
  }

  const { insertId } = await ecrire(
    `INSERT INTO utilisateurs (prenom, nom, email, telephone, genre, etablissement_id, mot_de_passe_hash)
     VALUES (:prenom, :nom, :email, :telephone, :genre, :etablissementId, :hash)`,
    { prenom, nom, email, telephone, genre, etablissementId, hash: await hacherMotDePasse(motDePasse) },
  );
  prevenirPoste();
  return ouvrirSession(insertId, 'etudiant', appareil);
}

// Empreinte d'un mot de passe que personne n'utilise. On la compare quand l'e-mail n'existe pas :
// la réponse prend le même temps, donc on ne peut pas deviner quels e-mails sont inscrits.
const EMPREINTE_FACTICE = await hacherMotDePasse('compte-inexistant');

export async function connecter({ email, motDePasse }: z.infer<typeof schemaConnexion>, appareil?: string) {
  const compte = await lireUn<{ id: number; role: Role; mot_de_passe_hash: string; est_bloque: number }>(
    'SELECT id, role, mot_de_passe_hash, est_bloque FROM utilisateurs WHERE email = :email',
    { email },
  );
  const correct = await verifierMotDePasse(motDePasse, compte?.mot_de_passe_hash ?? EMPREINTE_FACTICE);
  if (!compte || !correct) throw nonConnecte('E-mail ou mot de passe incorrect.');
  if (compte.est_bloque) throw interdit("Ton compte est bloqué. Contacte l'administrateur.");

  return ouvrirSession(compte.id, compte.role, appareil);
}

async function ouvrirSession(utilisateurId: number, role: Role, appareil?: string) {
  const jetonRafraichissement = creerJetonRafraichissement();
  await ecrire(
    `INSERT INTO sessions (id, utilisateur_id, jeton_hash, appareil, expire_le)
     VALUES (:id, :utilisateurId, :hash, :appareil, NOW() + INTERVAL ${REGLES.jetonRafraichissementJours} DAY)`,
    {
      id: randomUUID(),
      utilisateurId,
      hash: empreinte(jetonRafraichissement),
      appareil: appareil?.slice(0, 120) ?? null,
    },
  );
  return {
    utilisateur: await lireMonProfil(utilisateurId),
    jetonAcces: creerJetonAcces({ id: utilisateurId, role }),
    jetonRafraichissement,
  };
}

/**
 * Donne un nouveau jeton d'accès sans redemander le mot de passe.
 * Le jeton de rafraîchissement est remplacé à chaque fois : l'ancien ne marche plus.
 */
export async function rafraichir(jeton: string) {
  const session = await lireUn<{ id: string; utilisateur_id: number; role: Role; est_bloque: number }>(
    `SELECT s.id, s.utilisateur_id, u.role, u.est_bloque
     FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
     WHERE s.jeton_hash = :hash AND s.expire_le > NOW()`,
    { hash: empreinte(jeton) },
  );
  if (!session || session.est_bloque) throw nonConnecte('Ta session est terminée. Connecte-toi à nouveau.');

  const nouveau = creerJetonRafraichissement();
  const { affectedRows } = await ecrire(
    `UPDATE sessions
     SET jeton_hash = :nouveau, expire_le = NOW() + INTERVAL ${REGLES.jetonRafraichissementJours} DAY
     WHERE id = :id AND jeton_hash = :ancien`,
    { id: session.id, nouveau: empreinte(nouveau), ancien: empreinte(jeton) },
  );
  // Deux demandes en même temps avec le même jeton : seule la première gagne.
  if (affectedRows === 0) throw nonConnecte('Ta session est terminée. Connecte-toi à nouveau.');

  return {
    jetonAcces: creerJetonAcces({ id: session.utilisateur_id, role: session.role }),
    jetonRafraichissement: nouveau,
  };
}

export async function deconnecter(jeton: string) {
  await ecrire('DELETE FROM sessions WHERE jeton_hash = :hash', { hash: empreinte(jeton) });
}

export async function changerMotDePasse(
  utilisateurId: number,
  { ancien, nouveau }: z.infer<typeof schemaChangerMotDePasse>,
  appareil?: string,
) {
  const compte = await lireUn<{ role: Role; mot_de_passe_hash: string }>(
    'SELECT role, mot_de_passe_hash FROM utilisateurs WHERE id = :utilisateurId',
    { utilisateurId },
  );
  if (!compte || !(await verifierMotDePasse(ancien, compte.mot_de_passe_hash))) {
    throw invalide('Le mot de passe actuel est incorrect.', { ancien: 'Mot de passe incorrect.' });
  }
  if (ancien === nouveau) {
    throw conflit("Le nouveau mot de passe doit être différent de l'ancien.");
  }
  await ecrire('UPDATE utilisateurs SET mot_de_passe_hash = :hash WHERE id = :utilisateurId', {
    utilisateurId,
    hash: await hacherMotDePasse(nouveau),
  });
  // Tous les autres téléphones sont déconnectés ; celui-ci reçoit une nouvelle session.
  await ecrire('DELETE FROM sessions WHERE utilisateur_id = :utilisateurId', { utilisateurId });
  return ouvrirSession(utilisateurId, compte.role, appareil);
}

export async function lireMonProfil(id: number) {
  const ligne = await lireUn<LigneUtilisateur>(`${SELECT_UTILISATEUR} WHERE u.id = :id`, { id });
  if (!ligne) throw nonConnecte("Ce compte n'existe plus.");
  return versMonProfil(ligne);
}
