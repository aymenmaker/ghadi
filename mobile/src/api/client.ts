import { lireAdresse, signalApres } from './adresse';

/** Une erreur que l'on peut montrer telle quelle à l'utilisateur. */
export class ErreurApi extends Error {
  readonly statut: number;
  readonly code: string;
  /** Les erreurs champ par champ, pour les formulaires. */
  readonly champs: Record<string, string>;

  constructor(statut: number, code: string, message: string, champs: Record<string, string> = {}) {
    super(message);
    this.statut = statut;
    this.code = code;
    this.champs = champs;
  }
}

export const estHorsLigne = (erreur: unknown) => erreur instanceof ErreurApi && erreur.code === 'HORS_LIGNE';

export interface Jetons {
  jetonAcces: string;
  jetonRafraichissement: string;
}

let jetons: Jetons | null = null;
let surChangement: (jetons: Jetons | null) => void = () => {};

/** Donne les jetons au client. « changement » est appelé quand ils sont renouvelés ou perdus. */
export function configurerJetons(initiaux: Jetons | null, changement?: (jetons: Jetons | null) => void) {
  jetons = initiaux;
  if (changement) surChangement = changement;
}
export const lireJetonAcces = () => jetons?.jetonAcces ?? null;

type Methode = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function envoyer(methode: Methode, chemin: string, corps?: unknown): Promise<Response> {
  try {
    return await fetch(`${lireAdresse()}/api${chemin}`, {
      method: methode,
      headers: {
        ...(corps !== undefined && { 'Content-Type': 'application/json' }),
        ...(jetons && { Authorization: `Bearer ${jetons.jetonAcces}` }),
      },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      signal: signalApres(12_000),
    });
  } catch {
    throw new ErreurApi(0, 'HORS_LIGNE', 'Le serveur ne répond pas. Vérifie ta connexion.');
  }
}

async function appeler<T>(methode: Methode, chemin: string, corps?: unknown): Promise<T> {
  let reponse = await envoyer(methode, chemin, corps);

  // Le jeton d'accès dure 15 minutes. S'il est expiré, on en demande un autre et on recommence une fois.
  if (reponse.status === 401 && jetons && !chemin.startsWith('/auth/connexion')) {
    if (await renouvelerJetons()) reponse = await envoyer(methode, chemin, corps);
  }

  if (reponse.status === 204) return undefined as T;
  const donnees = await reponse.json().catch(() => null);
  if (reponse.ok) return donnees as T;

  const erreur = donnees?.erreur;
  throw new ErreurApi(
    reponse.status,
    erreur?.code ?? 'ERREUR_SERVEUR',
    erreur?.message ?? 'Le serveur a rencontré un problème.',
    erreur?.champs,
  );
}

let renouvellement: Promise<boolean> | null = null;

/** Si cinq requêtes échouent en même temps, une seule demande de renouvellement est envoyée. */
export function renouvelerJetons(): Promise<boolean> {
  renouvellement ??= demanderNouveauxJetons().finally(() => {
    renouvellement = null;
  });
  return renouvellement;
}

async function demanderNouveauxJetons(): Promise<boolean> {
  const reponse = await envoyer('POST', '/auth/rafraichir', {
    jetonRafraichissement: jetons?.jetonRafraichissement,
  });
  if (reponse.status === 401 || reponse.status === 403) {
    jetons = null;
    surChangement(null); // retour à l'écran de connexion
    return false;
  }
  // Une panne du serveur ne doit pas déconnecter l'utilisateur.
  if (!reponse.ok) throw new ErreurApi(reponse.status, 'ERREUR_SERVEUR', 'Le serveur a rencontré un problème.');
  jetons = (await reponse.json()) as Jetons;
  surChangement(jetons);
  return true;
}

export const api = {
  get: <T>(chemin: string) => appeler<T>('GET', chemin),
  post: <T = void>(chemin: string, corps: unknown = {}) => appeler<T>('POST', chemin, corps),
  patch: <T = void>(chemin: string, corps: unknown) => appeler<T>('PATCH', chemin, corps),
  delete: <T = void>(chemin: string) => appeler<T>('DELETE', chemin),
};
