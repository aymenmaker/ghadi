import { z } from 'zod';
import { identifiant, texteOptionnel } from '../../schemas.ts';

export const schemaReservation = z.object({
  trajetId: identifiant,
  etapeMontee: z.number().int().min(0),
  etapeDescente: z.number().int().min(1),
  nbPlaces: z.number().int().min(1, 'Au moins 1 place.').max(4, '4 places au maximum.').default(1),
  message: texteOptionnel(280),
});
