import type { ErrorRequestHandler, RequestHandler } from 'express';

/** Une erreur prévue : l'application mobile affiche son message tel quel. */
export class ErreurApi extends Error {
  readonly statut: number;
  readonly code: string;
  readonly champs?: Record<string, string>;

  constructor(statut: number, code: string, message: string, champs?: Record<string, string>) {
    super(message);
    this.statut = statut;
    this.code = code;
    this.champs = champs;
  }
}

export const invalide = (message: string, champs?: Record<string, string>) =>
  new ErreurApi(400, 'DONNEES_INVALIDES', message, champs);
export const nonConnecte = (message = 'Connecte-toi pour continuer.') =>
  new ErreurApi(401, 'NON_CONNECTE', message);
export const interdit = (message = "Tu n'as pas le droit de faire cette action.") =>
  new ErreurApi(403, 'INTERDIT', message);
export const introuvable = (message: string) => new ErreurApi(404, 'INTROUVABLE', message);
export const conflit = (message: string, code = 'CONFLIT') => new ErreurApi(409, code, message);

export const routeInconnue: RequestHandler = (requete, _reponse, suite) => {
  suite(introuvable(`Adresse inconnue : ${requete.method} ${requete.path}`));
};

/** Transforme n'importe quelle erreur en réponse JSON : { erreur: { code, message, champs } }. */
export const gererErreurs: ErrorRequestHandler = (erreur, requete, reponse, _suite) => {
  const connue = traduire(erreur);
  if (!connue) {
    // Erreur imprévue : le détail va dans la console, jamais chez l'utilisateur.
    console.error(`Erreur sur ${requete.method} ${requete.originalUrl}`, erreur);
  }
  const { statut, code, message, champs } =
    connue ?? new ErreurApi(500, 'ERREUR_SERVEUR', 'Le serveur a rencontré un problème. Réessaie dans un instant.');
  reponse.status(statut).json({ erreur: { code, message, champs } });
};

function traduire(erreur: unknown): ErreurApi | null {
  if (erreur instanceof ErreurApi) return erreur;
  const e = erreur as { type?: string; code?: string; sqlState?: string; sqlMessage?: string };

  if (e.type === 'entity.parse.failed') return invalide('Le contenu envoyé n’est pas du JSON valide.');
  if (e.type === 'entity.too.large') return new ErreurApi(413, 'TROP_LOURD', 'Le fichier envoyé est trop lourd.');
  if (e.code === 'ER_DUP_ENTRY') return conflit('Cette information existe déjà.');
  // 45000 = erreur levée volontairement par un trigger (SIGNAL).
  if (e.sqlState === '45000') return conflit(e.sqlMessage ?? 'Action refusée par la base de données.');
  return null;
}
