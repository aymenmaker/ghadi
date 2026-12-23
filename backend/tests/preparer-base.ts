import { installerBase } from '../scripts/base-de-donnees.ts';
import { accesMysql } from '../src/config.ts';

/** Avant les tests : une base « ghadi_test » toute neuve, sans données de démonstration. */
export default async function preparer() {
  await installerBase(accesMysql, 'ghadi_test', false);
}
