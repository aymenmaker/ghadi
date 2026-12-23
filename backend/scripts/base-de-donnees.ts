import { readFileSync } from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { optionsMysql, type Acces } from '../src/acces-mysql.ts';
import { DOSSIER_BACKEND } from '../src/config.ts';

const DOSSIER_SQL = path.resolve(DOSSIER_BACKEND, '..', 'database');

const FICHIERS = ['01_schema.sql', '02_programmes.sql', '03_reseau_routier.sql'];
const FICHIER_DEMO = '04_donnees_demo.sql';

/**
 * Exécute les mêmes fichiers SQL que ceux que l'on ouvre dans MySQL Workbench.
 * Attention : la base est supprimée puis recréée.
 */
export async function installerBase(acces: Acces, nomBase: string, avecDemo: boolean) {
  const cx = await mysql.createConnection({ ...optionsMysql(acces), multipleStatements: true });
  try {
    for (const fichier of avecDemo ? [...FICHIERS, FICHIER_DEMO] : FICHIERS) {
      const sql = readFileSync(path.join(DOSSIER_SQL, fichier), 'utf8')
        // Les tests utilisent une autre base : ghadi_test.
        .replace(/\b(DATABASE(?: IF EXISTS)?|USE) ghadi\b/g, `$1 ${nomBase}`);
      for (const bloc of decouper(sql)) await cx.query(bloc);
    }
  } finally {
    await cx.end();
  }
}

/**
 * DELIMITER est une commande de Workbench, pas du SQL : MySQL ne la comprend pas.
 * On coupe donc le fichier nous-mêmes à chaque DELIMITER.
 */
function decouper(sql: string): string[] {
  const morceaux = sql.split(/^DELIMITER (\S+)\s*$/m);
  const blocs = [morceaux[0]];
  for (let i = 1; i < morceaux.length; i += 2) {
    const [delimiteur, texte] = [morceaux[i], morceaux[i + 1]];
    blocs.push(...(delimiteur === ';' ? [texte] : texte.split(delimiteur)));
  }
  return blocs.filter((bloc) => bloc.replace(/^\s*--.*$/gm, '').trim() !== '');
}
