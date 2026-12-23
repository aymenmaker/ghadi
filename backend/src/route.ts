import { Router, type Request, type Response } from 'express';
import type { ZodType } from 'zod';
import { invalide } from './erreurs.ts';
import { controlerAcces, type Acces, type Identite } from './securite.ts';

type Methode = 'get' | 'post' | 'patch' | 'delete';

interface Options<A extends Acces, Corps, Params, Filtres> {
  /** Une phrase, affichée dans la documentation /api/docs. */
  resume: string;
  /** Par défaut, il faut être connecté. */
  acces?: A;
  /** Schémas Zod : ce qui ne correspond pas est refusé avant d'arriver au code métier. */
  corps?: ZodType<Corps>;
  params?: ZodType<Params>;
  filtres?: ZodType<Filtres>;
  /** Code HTTP en cas de succès (200 par défaut). */
  statut?: number;
}

interface Contexte<A extends Acces, Corps, Params, Filtres> {
  corps: Corps;
  params: Params;
  filtres: Filtres;
  moi: A extends 'public' ? undefined : Identite;
  requete: Request;
  reponse: Response;
}

export interface RouteDocumentee {
  groupe: string;
  methode: Methode;
  chemin: string;
  resume: string;
  acces: Acces;
  corps?: ZodType;
  params?: ZodType;
  filtres?: ZodType;
  statut: number;
}

/** Toutes les routes déclarées : sert à fabriquer la documentation automatiquement. */
export const routesDocumentees: RouteDocumentee[] = [];

/**
 * Un groupe de routes qui commencent par la même adresse.
 *
 *   const routes = creerGroupe('Véhicules', '/vehicules');
 *   routes.post('/', { resume: 'Ajouter', corps: schema }, ({ corps, moi }) => ajouter(moi.id, corps));
 *
 * Pour chaque route : contrôle de l'accès, puis validation des données, puis action.
 * Ce que l'action renvoie est envoyé en JSON.
 */
export function creerGroupe(groupe: string, base: string) {
  const routeur = Router();

  const ajouter =
    (methode: Methode) =>
    <A extends Acces = 'connecte', Corps = undefined, Params = undefined, Filtres = undefined>(
      chemin: string,
      options: Options<A, Corps, Params, Filtres>,
      action: (contexte: Contexte<A, Corps, Params, Filtres>) => unknown,
    ) => {
      const acces: Acces = options.acces ?? 'connecte';
      const statut = options.statut ?? 200;
      routesDocumentees.push({ ...options, groupe, methode, chemin: base + (chemin === '/' ? '' : chemin), acces, statut });

      routeur[methode](chemin, controlerAcces(acces), async (requete, reponse) => {
        // Express 5 transmet tout seul les erreurs des fonctions async à gererErreurs().
        const contexte = {
          corps: valider(options.corps, requete.body),
          params: valider(options.params, requete.params),
          filtres: valider(options.filtres, requete.query),
          moi: requete.moi,
          requete,
          reponse,
        } as Contexte<A, Corps, Params, Filtres>;

        const resultat = await action(contexte);
        if (resultat === undefined) reponse.status(204).end();
        else reponse.status(statut).json(resultat);
      });
    };

  return {
    base,
    routeur,
    get: ajouter('get'),
    post: ajouter('post'),
    patch: ajouter('patch'),
    delete: ajouter('delete'),
  };
}

function valider<T>(schema: ZodType<T> | undefined, donnees: unknown): T | undefined {
  if (!schema) return undefined;
  const lecture = schema.safeParse(donnees ?? {});
  if (lecture.success) return lecture.data;

  // On garde le premier message de chaque champ, pour l'afficher sous le champ dans l'application.
  const champs: Record<string, string> = {};
  for (const probleme of lecture.error.issues) {
    champs[probleme.path.join('.') || '_'] ??= probleme.message;
  }
  throw invalide(Object.values(champs)[0] ?? 'Données invalides.', champs);
}
