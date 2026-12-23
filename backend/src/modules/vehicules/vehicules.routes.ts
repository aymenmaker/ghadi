import { creerGroupe } from '../../route.ts';
import { parId } from '../../schemas.ts';
import { schemaVehicule } from './vehicules.schemas.ts';
import { ajouterVehicule, listerVehicules, modifierVehicule, supprimerVehicule } from './vehicules.service.ts';

export const routesVehicules = creerGroupe('Véhicules', '/vehicules');

routesVehicules.get('/', { resume: 'Mes véhicules' }, ({ moi }) => listerVehicules(moi.id));

routesVehicules.post('/', { resume: 'Ajouter un véhicule', corps: schemaVehicule, statut: 201 }, ({ corps, moi }) =>
  ajouterVehicule(moi.id, corps),
);

routesVehicules.patch(
  '/:id',
  { resume: 'Modifier un véhicule', params: parId, corps: schemaVehicule },
  ({ params, corps, moi }) => modifierVehicule(params.id, moi.id, corps),
);

routesVehicules.delete('/:id', { resume: 'Supprimer un véhicule', params: parId }, ({ params, moi }) =>
  supprimerVehicule(params.id, moi.id),
);
