import { z } from 'zod';
import { identifiant, texteObligatoire, texteOptionnel } from '../../schemas.ts';
import { telephone } from '../auth/auth.schemas.ts';

export const schemaProfil = z.object({
  prenom: texteObligatoire(2, 50, 'Écris ton prénom.'),
  nom: texteObligatoire(2, 50, 'Écris ton nom.'),
  telephone,
  bio: texteOptionnel(280),
  etablissementId: identifiant,
});

export const schemaPhoto = z.object({ image: z.string({ error: 'Choisis une image.' }).min(100, 'Image vide.') });
