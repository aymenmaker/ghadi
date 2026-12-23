import { z } from 'zod';
import { REGLES } from '../../regles.ts';
import { dateHeure, identifiant, jour, ouiNon, texteObligatoire, texteOptionnel } from '../../schemas.ts';

const lieuRdv = texteObligatoire(3, 120, 'Écris le lieu de rendez-vous.');
const lieuDepose = texteObligatoire(3, 120, "Écris le lieu d'arrivée.");
const commentaire = texteOptionnel(280);
const placesTotal = z
  .number({ error: 'Indique le nombre de places.' })
  .int()
  .min(1, 'Propose au moins 1 place.')
  .max(8, '8 places au maximum.');

const preferences = {
  reservationAuto: z.boolean().default(false),
  musique: z.boolean().default(true),
  fumeur: z.boolean().default(false),
  grandBagage: z.boolean().default(false),
};

export const schemaPublication = z.object({
  vehiculeId: identifiant,
  villeDepartId: identifiant,
  villeArriveeId: identifiant,
  departPrevu: dateHeure,
  lieuRdv,
  lieuDepose,
  placesTotal,
  prix: z.number({ error: 'Indique un prix.' }).int().min(0).max(1000),
  /** Les villes traversées où le conducteur ne veut pas s'arrêter. */
  villesSansArret: z.array(identifiant).max(40).default([]),
  femmesUniquement: z.boolean().default(false),
  ...preferences,
  commentaire,
  /** Trajet régulier : les jours (1 = lundi … 7 = dimanche) et le nombre de semaines. */
  repetition: z
    .object({
      jours: z.array(z.number().int().min(1).max(7)).min(1, 'Choisis au moins un jour.').max(7),
      semaines: z.number().int().min(1).max(REGLES.repetitionSemainesMax),
    })
    .nullish(),
});

export const schemaModification = z.object({ lieuRdv, lieuDepose, placesTotal, ...preferences, commentaire });

export const schemaAnnulation = z.object({
  /** true = annule aussi tous les prochains trajets de la même répétition. */
  touteLaSerie: z.boolean().default(false),
});

export const schemaRecherche = z.object({
  depart: identifiant,
  arrivee: identifiant,
  date: jour,
  places: z.coerce.number().int().min(1).max(4).default(1),
  tri: z.enum(['heure', 'prix', 'note']).default('heure'),
  femmes: ouiNon.optional(),
  confirmationImmediate: ouiNon.optional(),
});

export const schemaBillet = z.object({
  code: z
    .string({ error: 'Écris le code du billet.' })
    .transform((texte) => texte.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .pipe(z.string().length(6, 'Le code a 6 caractères.')),
});
