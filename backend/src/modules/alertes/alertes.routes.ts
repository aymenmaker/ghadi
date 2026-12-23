import { creerGroupe } from '../../route.ts';
import { parId } from '../../schemas.ts';
import { schemaAlerte } from './alertes.schemas.ts';
import { creerAlerte, listerAlertes, supprimerAlerte } from './alertes.service.ts';

export const routesAlertes = creerGroupe('Alertes', '/alertes');

routesAlertes.get('/', { resume: 'Mes alertes' }, ({ moi }) => listerAlertes(moi.id));

routesAlertes.post(
  '/',
  { resume: 'Être prévenu quand une ligne est publiée', corps: schemaAlerte, statut: 201 },
  ({ corps, moi }) => creerAlerte(moi.id, corps),
);

routesAlertes.delete('/:id', { resume: 'Supprimer une alerte', params: parId }, ({ params, moi }) =>
  supprimerAlerte(params.id, moi.id),
);
