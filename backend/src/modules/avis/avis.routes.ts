import { creerGroupe } from '../../route.ts';
import { schemaAvis } from './avis.schemas.ts';
import { donnerAvis, listerAvisADonner } from './avis.service.ts';

export const routesAvis = creerGroupe('Avis', '/avis');

routesAvis.get('/a-donner', { resume: 'Les personnes que je peux encore noter' }, ({ moi }) => listerAvisADonner(moi.id));

routesAvis.post('/', { resume: 'Noter une personne après un voyage', corps: schemaAvis, statut: 201 }, ({ corps, moi }) =>
  donnerAvis(moi.id, corps),
);
