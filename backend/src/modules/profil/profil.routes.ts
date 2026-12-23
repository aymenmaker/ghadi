import { creerGroupe } from '../../route.ts';
import { parId } from '../../schemas.ts';
import { schemaPhoto, schemaProfil } from './profil.schemas.ts';
import {
  calculerImpact,
  changerPhoto,
  lireProfilPublic,
  modifierProfil,
  supprimerPhoto,
} from './profil.service.ts';

export const routesProfil = creerGroupe('Profil', '');

routesProfil.patch('/profil', { resume: 'Modifier mon profil', corps: schemaProfil }, ({ corps, moi }) =>
  modifierProfil(moi.id, corps),
);

routesProfil.post(
  '/profil/photo',
  { resume: 'Changer ma photo (image en base64, 4 Mo au maximum)', corps: schemaPhoto },
  ({ corps, moi }) => changerPhoto(moi.id, corps.image),
);

routesProfil.delete('/profil/photo', { resume: 'Supprimer ma photo' }, ({ moi }) => supprimerPhoto(moi.id));

routesProfil.get('/profil/impact', { resume: 'Mes kilomètres partagés et le CO₂ évité' }, ({ moi }) =>
  calculerImpact(moi.id),
);

routesProfil.get('/utilisateurs/:id', { resume: "Profil public et avis d'une personne", params: parId }, ({ params }) =>
  lireProfilPublic(params.id),
);
