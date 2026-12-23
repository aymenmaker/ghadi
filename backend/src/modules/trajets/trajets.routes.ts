import { creerGroupe } from '../../route.ts';
import { parId } from '../../schemas.ts';
import { embarquer } from '../reservations/reservations.service.ts';
import { publierTrajet } from './publication.service.ts';
import { lignesPopulaires, rechercherTrajets } from './recherche.service.ts';
import {
  schemaAnnulation,
  schemaBillet,
  schemaModification,
  schemaPublication,
  schemaRecherche,
} from './trajets.schemas.ts';
import {
  annulerTrajet,
  demarrerTrajet,
  lireProchainTrajet,
  lireTrajet,
  listerMesTrajets,
  modifierTrajet,
  terminerTrajet,
} from './trajets.service.ts';

export const routesTrajets = creerGroupe('Trajets', '/trajets');

// Les adresses fixes d'abord : sinon « /miens » serait pris pour « /:id ».
routesTrajets.get(
  '/recherche',
  { resume: 'Chercher un trajet, y compris entre deux villes intermédiaires', filtres: schemaRecherche },
  ({ filtres, moi }) => rechercherTrajets(moi.id, filtres),
);
routesTrajets.get('/populaires', { resume: 'Les lignes les plus demandées' }, () => lignesPopulaires());
routesTrajets.get('/miens', { resume: 'Les trajets que je conduis' }, ({ moi }) => listerMesTrajets(moi.id));
routesTrajets.get('/prochain', { resume: 'Mon prochain trajet, conducteur ou passager' }, ({ moi }) =>
  lireProchainTrajet(moi.id),
);

routesTrajets.post(
  '/',
  { resume: 'Publier un trajet, une fois ou chaque semaine', corps: schemaPublication, statut: 201 },
  ({ corps, moi }) => publierTrajet(moi.id, corps),
);

routesTrajets.get('/:id', { resume: "Le détail d'un trajet", params: parId }, ({ params, moi }) =>
  lireTrajet(params.id, moi),
);

routesTrajets.patch(
  '/:id',
  { resume: 'Conducteur : modifier mon trajet', params: parId, corps: schemaModification },
  ({ params, corps, moi }) => modifierTrajet(params.id, moi.id, corps),
);

routesTrajets.post(
  '/:id/embarquer',
  { resume: "Conducteur : scanner le billet d'un passager", params: parId, corps: schemaBillet },
  ({ params, corps, moi }) => embarquer(params.id, moi.id, corps.code),
);

routesTrajets.post('/:id/demarrer', { resume: 'Conducteur : démarrer', params: parId }, ({ params, moi }) =>
  demarrerTrajet(params.id, moi.id),
);

routesTrajets.post('/:id/terminer', { resume: 'Conducteur : terminer', params: parId }, ({ params, moi }) =>
  terminerTrajet(params.id, moi.id),
);

routesTrajets.post(
  '/:id/annuler',
  { resume: 'Conducteur : annuler ce trajet, ou toute la série', params: parId, corps: schemaAnnulation },
  ({ params, corps, moi }) => annulerTrajet(params.id, moi.id, corps.touteLaSerie),
);
