import { z } from 'zod';
import { identifiant, jour } from '../../schemas.ts';

export const schemaAlerte = z.object({
  departId: identifiant,
  arriveeId: identifiant,
  /** null = n'importe quel jour. */
  date: jour.nullable().default(null),
});
