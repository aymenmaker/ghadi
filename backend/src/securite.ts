import { createHash, randomBytes, randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.ts';
import { interdit, nonConnecte } from './erreurs.ts';
import { REGLES } from './regles.ts';

export type Role = 'etudiant' | 'admin';

/** Ce que l'on sait de la personne connectée, lu dans son jeton. */
export interface Identite {
  id: number;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    moi?: Identite;
  }
}

// ----- Mots de passe ---------------------------------------------------------

/** bcrypt ajoute un « sel » aléatoire : deux mots de passe égaux donnent deux empreintes différentes. */
export const hacherMotDePasse = (motDePasse: string) => bcrypt.hash(motDePasse, 10);
export const verifierMotDePasse = (motDePasse: string, empreinte: string) => bcrypt.compare(motDePasse, empreinte);

// ----- Jetons ----------------------------------------------------------------
//
//  * jeton d'accès : un JWT signé, valable 15 minutes, envoyé à chaque requête.
//    Le serveur vérifie la signature sans toucher à la base de données.
//  * jeton de rafraîchissement : 48 octets aléatoires, valable 30 jours, qui sert
//    seulement à obtenir un nouveau jeton d'accès. On ne garde que son empreinte.

export function creerJetonAcces(moi: Identite): string {
  return jwt.sign({ role: moi.role }, config.JWT_SECRET, {
    subject: String(moi.id),
    expiresIn: REGLES.jetonAccesMinutes * 60,
  });
}

export function lireJetonAcces(jeton: string): Identite | null {
  try {
    const contenu = jwt.verify(jeton, config.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof contenu === 'string' || !contenu.sub) return null;
    return { id: Number(contenu.sub), role: contenu.role === 'admin' ? 'admin' : 'etudiant' };
  } catch {
    return null; // signature fausse ou jeton expiré
  }
}

export const creerJetonRafraichissement = () => randomBytes(48).toString('base64url');
export const empreinte = (texte: string) => createHash('sha256').update(texte).digest('hex');

// ----- Billets ---------------------------------------------------------------

// Sans 0/O, 1/I/L : on peut dicter le code sans se tromper.
const ALPHABET_BILLET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function creerCodeBillet(): string {
  return Array.from({ length: 6 }, () => ALPHABET_BILLET[randomInt(ALPHABET_BILLET.length)]).join('');
}

// ----- Contrôle d'accès ------------------------------------------------------

export type Acces = 'public' | 'connecte' | 'admin';

export const controlerAcces = (acces: Acces): RequestHandler => (requete, _reponse, suite) => {
  if (acces === 'public') return suite();

  const jeton = requete.get('authorization')?.replace(/^Bearer\s+/i, '');
  const moi = jeton ? lireJetonAcces(jeton) : null;
  if (!moi) return suite(nonConnecte());
  if (acces === 'admin' && moi.role !== 'admin') return suite(interdit());

  requete.moi = moi;
  suite();
};
