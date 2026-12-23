import { z } from 'zod';
import { identifiant, texteObligatoire } from '../../schemas.ts';

const email = z
  .string({ error: 'Écris ton adresse e-mail.' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Cette adresse e-mail n’est pas valide.').max(120));

/** Accepte « 06 12 34 56 78 », « 0612345678 » ou « +212 612345678 » et garde 0612345678. */
export const telephone = z
  .string({ error: 'Écris ton numéro de téléphone.' })
  .transform((texte) => texte.replace(/[\s.-]/g, '').replace(/^(\+|00)212/, '0'))
  .pipe(z.string().regex(/^0[5-7]\d{8}$/, 'Écris un numéro marocain, par exemple 06 12 34 56 78.'));

export const nouveauMotDePasse = z
  .string({ error: 'Choisis un mot de passe.' })
  .min(8, 'Il faut au moins 8 caractères.')
  .max(72, '72 caractères au maximum.')
  .regex(/[A-Za-zÀ-ÿ]/, 'Ajoute au moins une lettre.')
  .regex(/\d/, 'Ajoute au moins un chiffre.');

export const schemaInscription = z.object({
  prenom: texteObligatoire(2, 50, 'Écris ton prénom.'),
  nom: texteObligatoire(2, 50, 'Écris ton nom.'),
  email,
  telephone,
  genre: z.enum(['femme', 'homme'], { error: 'Choisis une réponse.' }),
  etablissementId: identifiant,
  motDePasse: nouveauMotDePasse,
});

export const schemaConnexion = z.object({
  email,
  motDePasse: z.string({ error: 'Écris ton mot de passe.' }).min(1, 'Écris ton mot de passe.'),
});

export const schemaJeton = z.object({ jetonRafraichissement: z.string().min(20) });

export const schemaChangerMotDePasse = z.object({
  ancien: z.string().min(1, 'Écris ton mot de passe actuel.'),
  nouveau: nouveauMotDePasse,
});
