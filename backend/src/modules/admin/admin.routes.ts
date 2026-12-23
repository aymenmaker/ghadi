import { z } from 'zod';
import { creerGroupe } from '../../route.ts';
import { parId } from '../../schemas.ts';
import { changerBlocage, listerSignalements, listerUtilisateurs, traiterSignalement } from './admin.service.ts';
import { annulerParAdministrateur, lirePoste, listerTrajets } from './poste.service.ts';

export const routesAdmin = creerGroupe('Administration', '/admin');

routesAdmin.get(
  '/poste',
  { resume: 'Le poste de contrôle : voitures en route, départs, trafic du jour et journal', acces: 'admin' },
  () => lirePoste(),
);

routesAdmin.get(
  '/trajets',
  {
    resume: 'Tous les trajets, par période',
    acces: 'admin',
    filtres: z.object({
      periode: z.enum(['aujourdhui', 'a_venir', 'passes']).default('aujourdhui'),
      recherche: z.string().trim().max(60).default(''),
    }),
  },
  ({ filtres }) => listerTrajets(filtres.periode, filtres.recherche),
);

routesAdmin.post(
  '/trajets/:id/annuler',
  { resume: 'Annuler un trajet et prévenir tout le monde', acces: 'admin', params: parId },
  ({ params }) => annulerParAdministrateur(params.id),
);

routesAdmin.get(
  '/utilisateurs',
  {
    resume: 'Chercher un étudiant',
    acces: 'admin',
    filtres: z.object({ recherche: z.string().trim().max(60).default('') }),
  },
  ({ filtres }) => listerUtilisateurs(filtres.recherche),
);

routesAdmin.patch(
  '/utilisateurs/:id/blocage',
  { resume: 'Bloquer ou débloquer un compte', acces: 'admin', params: parId, corps: z.object({ bloque: z.boolean() }) },
  ({ params, corps }) => changerBlocage(params.id, corps.bloque),
);

routesAdmin.get(
  '/signalements',
  {
    resume: 'Les signalements',
    acces: 'admin',
    filtres: z.object({ statut: z.enum(['ouvert', 'traite', 'rejete']).default('ouvert') }),
  },
  ({ filtres }) => listerSignalements(filtres.statut),
);

routesAdmin.patch(
  '/signalements/:id',
  {
    resume: 'Fermer un signalement',
    acces: 'admin',
    params: parId,
    corps: z.object({ statut: z.enum(['traite', 'rejete']) }),
  },
  ({ params, corps, moi }) => traiterSignalement(params.id, moi.id, corps.statut),
);
