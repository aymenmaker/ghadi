/**
 * npm run configurer : la première installation, en deux questions.
 *   1. demande le compte MySQL et vérifie qu'il marche
 *   2. écrit le fichier .env avec une clé secrète aléatoire
 *   3. crée la base de données avec les données de démonstration
 */
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { optionsMysql, type Acces } from '../src/acces-mysql.ts';

const fichierEnv = path.resolve(import.meta.dirname, '..', '.env');
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const demander = async (question: string, defaut = '') => (await terminal.question(question)).trim() || defaut;

console.log('\nConfiguration de Ghadi\n');
console.log('Il me faut le compte MySQL, le même que dans MySQL Workbench.\n');

const host = process.env.BD_HOTE ?? '127.0.0.1';
const port = Number(process.env.BD_PORT ?? 3306);

let acces = await demanderAcces();
while (!(await tester(acces))) acces = await demanderAcces();
console.log('Connexion à MySQL réussie.\n');

if (existsSync(fichierEnv) && !(await confirmer('Le fichier .env existe déjà. Le remplacer ?'))) {
  console.log('Fichier .env conservé.');
} else {
  writeFileSync(
    fichierEnv,
    [
      'PORT=4000',
      '',
      `BD_HOTE=${acces.host}`,
      `BD_PORT=${acces.port}`,
      `BD_UTILISATEUR=${acces.user}`,
      `BD_MOT_DE_PASSE=${entreGuillemets(acces.password)}`,
      'BD_NOM=ghadi',
      '',
      '# Clé qui signe les jetons de connexion. Ne la partage pas.',
      `JWT_SECRET=${randomBytes(48).toString('base64url')}`,
      '',
    ].join('\n'),
  );
  console.log('Fichier .env créé.');
}

if (!(await baseExiste(acces)) || (await confirmer('La base « ghadi » existe déjà. La remplacer (ses données seront perdues) ?'))) {
  // Importé ici seulement : ce module a besoin du fichier .env que l'on vient d'écrire.
  const { installerBase } = await import('./base-de-donnees.ts');
  await installerBase(acces, 'ghadi', true);
  console.log('Base de données créée.\n');
  console.log('Comptes de démonstration (mot de passe : Ghadi2026!)');
  console.log('  Conducteur     : yassine@ghadi.test');
  console.log('  Passagère      : salma@ghadi.test');
  console.log('  Administrateur : admin@ghadi.test');
}

console.log('\nTout est prêt. Dans le dossier « ghadi », lance maintenant : npm run backend\n');
terminal.close();

/** Les guillemets protègent les mots de passe avec un # ou un espace. On choisit un signe absent du mot de passe. */
function entreGuillemets(texte: string) {
  const signe = ["'", '"', '`'].find((candidat) => !texte.includes(candidat)) ?? "'";
  return signe + texte + signe;
}

async function demanderAcces(): Promise<Acces> {
  const user = await demander('Utilisateur MySQL [root] : ', 'root');
  const password = await demander('Mot de passe MySQL : ');
  return { host, port, user, password };
}

async function tester(compte: Acces): Promise<boolean> {
  try {
    const cx = await mysql.createConnection(optionsMysql(compte));
    const [lignes] = await cx.query<RowDataPacket[]>('SELECT VERSION() AS version');
    await cx.end();
    return versionCorrecte(lignes[0].version);
  } catch (erreur) {
    const { code, message } = erreur as { code?: string; message: string };
    if (code === 'ECONNREFUSED') {
      console.log("\nMySQL ne répond pas. Démarre-le : touche Windows, « Services », MySQL80, Démarrer. Puis réessaie.\n");
    } else if (code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\nUtilisateur ou mot de passe incorrect. Réessaie.\n');
    } else {
      console.log(`\nConnexion impossible : ${message}\n`);
    }
    return false;
  }
}

/** XAMPP installe MariaDB, qui prend souvent la place de MySQL sur le port 3306. */
function versionCorrecte(version: string): boolean {
  if (!/mariadb/i.test(version) && Number.parseInt(version, 10) >= 8) return true;
  console.log(`\nLe serveur qui répond est « ${version} », mais Ghadi demande MySQL 8.`);
  console.log('Si XAMPP ou WAMP est ouvert, arrête son MySQL, puis démarre le service MySQL80 de Windows.\n');
  return false;
}

async function baseExiste(compte: Acces): Promise<boolean> {
  const cx = await mysql.createConnection(optionsMysql(compte));
  const [bases] = await cx.query("SHOW DATABASES LIKE 'ghadi'");
  await cx.end();
  return (bases as unknown[]).length > 0;
}

async function confirmer(question: string): Promise<boolean> {
  return /^o(ui)?$/i.test(await demander(`${question} (o/N) `));
}
