import { iso } from '../../dates.ts';
import type { Role } from '../../securite.ts';

export interface LigneUtilisateur {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  mot_de_passe_hash: string;
  genre: 'femme' | 'homme';
  role: Role;
  etablissement_id: number | null;
  etablissement_nom: string | null;
  bio: string | null;
  photo_url: string | null;
  note_moyenne: number;
  nb_avis: number;
  est_bloque: number;
  cree_le: string;
}

export const SELECT_UTILISATEUR = `
  SELECT u.*, e.nom AS etablissement_nom
  FROM utilisateurs u
  LEFT JOIN etablissements e ON e.id = u.etablissement_id`;

/** Mon profil : je vois tout ce qui me concerne, sauf l'empreinte de mon mot de passe. */
export function versMonProfil(u: LigneUtilisateur) {
  return {
    id: u.id,
    prenom: u.prenom,
    nom: u.nom,
    email: u.email,
    telephone: u.telephone,
    genre: u.genre,
    role: u.role,
    etablissement: u.etablissement_id ? { id: u.etablissement_id, nom: u.etablissement_nom! } : null,
    bio: u.bio,
    photoUrl: u.photo_url,
    noteMoyenne: u.note_moyenne,
    nbAvis: u.nb_avis,
    creeLe: iso(u.cree_le),
  };
}

export type MonProfil = ReturnType<typeof versMonProfil>;

/** Pour les autres : le prénom et l'initiale du nom seulement (« Salma B. »). */
export const nomPublic = (prenom: string, nom: string) => `${prenom} ${nom.charAt(0).toUpperCase()}.`;
