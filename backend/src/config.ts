import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { Acces } from './acces-mysql.ts';

/** Dossier « backend », quel que soit l'endroit d'où on lance la commande. */
export const DOSSIER_BACKEND = path.resolve(import.meta.dirname, '..');

const fichierEnv = path.join(DOSSIER_BACKEND, '.env');
// Node sait lire un fichier .env tout seul : pas besoin de la bibliothèque dotenv.
if (existsSync(fichierEnv)) process.loadEnvFile(fichierEnv);

const schema = z.object({
  PORT: z.coerce.number().int().default(4000),
  BD_HOTE: z.string().default('127.0.0.1'),
  BD_PORT: z.coerce.number().int().default(3306),
  BD_UTILISATEUR: z.string().default('root'),
  BD_MOT_DE_PASSE: z.string().default(''),
  BD_NOM: z
    .string()
    .regex(/^\w+$/, 'lettres, chiffres et _ seulement')
    .default('ghadi'),
  JWT_SECRET: z.string({ error: 'manquant' }).min(32, '32 caractères au minimum'),
});

const lecture = schema.safeParse(process.env);

if (!lecture.success) {
  console.error('\nLe fichier backend/.env est absent ou incomplet :');
  for (const probleme of lecture.error.issues) {
    console.error(`  - ${probleme.path.join('.')} : ${probleme.message}`);
  }
  console.error('\nSolution : lance « npm run configurer ».\n');
  process.exit(1);
}

export const config = lecture.data;

export const accesMysql: Acces = {
  host: config.BD_HOTE,
  port: config.BD_PORT,
  user: config.BD_UTILISATEUR,
  password: config.BD_MOT_DE_PASSE,
};
