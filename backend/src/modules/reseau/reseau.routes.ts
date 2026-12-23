import { z } from 'zod';
import { creerGroupe } from '../../route.ts';
import { identifiant } from '../../schemas.ts';
import { calculerItineraire, decrireReseau, listerEtablissements } from './reseau.service.ts';

export const routesReseau = creerGroupe('Réseau routier', '');

routesReseau.get('/reseau', { resume: 'Les villes et les routes qui les relient', acces: 'public' }, () =>
  decrireReseau(),
);

routesReseau.get('/etablissements', { resume: 'Tous les établissements', acces: 'public' }, () =>
  listerEtablissements(),
);

routesReseau.get(
  '/itineraires',
  {
    resume: 'Chemin le plus rapide entre deux villes (Dijkstra) et prix conseillé',
    filtres: z.object({ depart: identifiant, arrivee: identifiant }),
  },
  ({ filtres }) => calculerItineraire(filtres.depart, filtres.arrivee),
);
