import { z } from 'zod';
import { texteObligatoire } from '../../schemas.ts';

export const schemaVehicule = z.object({
  marque: texteObligatoire(2, 40, 'Écris la marque.'),
  modele: texteObligatoire(1, 40, 'Écris le modèle.'),
  couleur: texteObligatoire(3, 30, 'Écris la couleur.'),
  immatriculation: z
    .string({ error: "Écris l'immatriculation." })
    .transform((texte) => texte.toUpperCase().replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{1,5}-[A-Z]-\d{1,2}$/, 'Format attendu : 12345-A-6.')),
  nbPlaces: z
    .number({ error: 'Indique le nombre de places.' })
    .int()
    .min(1, 'Au moins 1 place.')
    .max(8, '8 places au maximum.'),
});
