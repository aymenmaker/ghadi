import { z } from 'zod';
import { identifiant, texteOptionnel } from '../../schemas.ts';

export const schemaAvis = z.object({
  trajetId: identifiant,
  destinataireId: identifiant,
  note: z.number({ error: 'Choisis une note.' }).int().min(1, 'Choisis une note.').max(5),
  commentaire: texteOptionnel(400),
});
