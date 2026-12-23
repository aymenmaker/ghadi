/**
 * npm run bd                 -> (re)crée la base avec les données de démonstration
 * npm run bd -- --sans-demo  -> (re)crée la base avec les villes et les routes seulement
 */
import { accesMysql, config } from '../src/config.ts';
import { installerBase } from './base-de-donnees.ts';

const avecDemo = !process.argv.includes('--sans-demo');

try {
  await installerBase(accesMysql, config.BD_NOM, avecDemo);
  console.log(`\nLa base « ${config.BD_NOM} » est prête.`);
  if (avecDemo) {
    console.log('\nComptes de démonstration (mot de passe : Ghadi2026!)');
    console.log('  Conducteur     : yassine@ghadi.test');
    console.log('  Passagère      : salma@ghadi.test');
    console.log('  Administrateur : admin@ghadi.test');
  }
  console.log('');
} catch (erreur) {
  console.error(`\nInstallation impossible : ${(erreur as Error).message}\n`);
  process.exit(1);
}
