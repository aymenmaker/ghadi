import mysql, { type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { optionsMysql } from './acces-mysql.ts';
import { accesMysql, config } from './config.ts';

/**
 * Un « pool » garde des connexions MySQL ouvertes et les prête à chaque requête.
 * C'est beaucoup plus rapide que d'ouvrir une connexion à chaque fois.
 */
export const pool = mysql.createPool({
  ...optionsMysql(accesMysql),
  database: config.BD_NOM,
  connectionLimit: 10,
  // On écrit « :id » dans le SQL au lieu de « ? » : plus facile à relire.
  namedPlaceholders: true,
  // Les DECIMAL arrivent en nombres et les dates en texte, sans calcul de fuseau horaire :
  // un départ à 07:30 reste à 07:30 partout.
  decimalNumbers: true,
  dateStrings: true,
});

export type Connexion = PoolConnection | typeof pool;
type Valeurs = Record<string, string | number | boolean | null>;

/** SELECT qui renvoie plusieurs lignes. */
export async function lireTout<T>(sql: string, valeurs: Valeurs = {}, cx: Connexion = pool): Promise<T[]> {
  // execute() envoie une requête préparée : les valeurs ne sont jamais collées dans le SQL,
  // donc une injection SQL est impossible.
  const [lignes] = await cx.execute<RowDataPacket[]>(sql, valeurs);
  return lignes as T[];
}

/** SELECT qui renvoie une ligne, ou undefined si rien n'est trouvé. */
export async function lireUn<T>(sql: string, valeurs: Valeurs = {}, cx: Connexion = pool): Promise<T | undefined> {
  return (await lireTout<T>(sql, valeurs, cx))[0];
}

/** INSERT, UPDATE ou DELETE. */
export async function ecrire(sql: string, valeurs: Valeurs = {}, cx: Connexion = pool): Promise<ResultSetHeader> {
  const [resultat] = await cx.execute<ResultSetHeader>(sql, valeurs);
  return resultat;
}

/**
 * Exécute plusieurs requêtes en « tout ou rien ».
 * Si une seule échoue, toutes les autres sont annulées (ROLLBACK).
 *
 * READ COMMITTED : quand on attend un verrou (SELECT … FOR UPDATE), on voit ensuite
 * ce que l'autre transaction vient d'enregistrer. C'est ce qui évite de vendre deux fois
 * la dernière place.
 */
export async function transaction<T>(action: (cx: PoolConnection) => Promise<T>): Promise<T> {
  const cx = await pool.getConnection();
  try {
    await cx.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await cx.beginTransaction();
    const resultat = await action(cx);
    await cx.commit();
    return resultat;
  } catch (erreur) {
    await cx.rollback();
    throw erreur;
  } finally {
    cx.release();
  }
}
