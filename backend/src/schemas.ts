import { z } from 'zod';

/** Morceaux de schémas utilisés par plusieurs modules. */

export const identifiant = z.coerce.number({ error: 'Identifiant invalide.' }).int().positive('Identifiant invalide.');
export const parId = z.object({ id: identifiant });

/** Un texte que l'on peut laisser vide : « » devient null. */
export const texteOptionnel = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères au maximum.`)
    .nullish()
    .transform((texte) => texte || null);

export const texteObligatoire = (min: number, max: number, message: string) =>
  z.string({ error: message }).trim().min(min, message).max(max, `${max} caractères au maximum.`);

/** Une date sans heure : 2026-12-24. */
export const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.');

/** Une date et une heure locales, sans fuseau : 2026-12-24T07:30. */
export const dateHeure = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Date ou heure invalide.');

/** Dans une adresse, « true » est un texte : z.coerce.boolean() dirait vrai même pour « false ». */
export const ouiNon = z.enum(['true', 'false']).transform((valeur) => valeur === 'true');
