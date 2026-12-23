import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { creerApplication } from './app.ts';
import { pool } from './bd.ts';
import { config } from './config.ts';
import { estMembre, lirePrenom } from './modules/messages/messages.service.ts';
import { demarrerTempsReel } from './temps-reel.ts';

try {
  await pool.query('SELECT 1 FROM villes LIMIT 1');
} catch (erreur) {
  expliquerErreurMysql(erreur as { code?: string; message?: string });
  process.exit(1);
}

// Le même serveur HTTP répond à l'API REST et au temps réel (Socket.IO).
const serveur = createServer(creerApplication());
demarrerTempsReel(serveur, { estMembre, lirePrenom });

serveur.on('error', (erreur: NodeJS.ErrnoException) => {
  if (erreur.code === 'EADDRINUSE') {
    console.error(`\nLe port ${config.PORT} est déjà utilisé. Le serveur tourne peut-être dans une autre fenêtre.\n`);
    process.exit(1);
  }
  throw erreur;
});

// 0.0.0.0 = accepte aussi le téléphone, pas seulement cet ordinateur.
serveur.listen(config.PORT, '0.0.0.0', () => {
  console.log('\nGhadi est prêt.');
  console.log(`  Sur cet ordinateur : http://localhost:${config.PORT}/api/docs`);
  for (const adresse of adressesReseau()) console.log(`  Sur le téléphone   : http://${adresse}:${config.PORT}`);
  console.log('');
});

function adressesReseau(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((carte) => carte?.family === 'IPv4' && !carte.internal)
    .map((carte) => carte!.address);
}

function expliquerErreurMysql({ code, message }: { code?: string; message?: string }) {
  const solutions: Record<string, string> = {
    ECONNREFUSED: 'MySQL est arrêté. Démarre le service MySQL (touche Windows, « Services », MySQL80, Démarrer).',
    ER_ACCESS_DENIED_ERROR: 'Le mot de passe MySQL est faux. Corrige BD_MOT_DE_PASSE dans backend/.env.',
    ER_BAD_DB_ERROR: `La base « ${config.BD_NOM} » n'existe pas. Lance : npm run bd`,
    ER_NO_SUCH_TABLE: 'La base est vide. Lance : npm run bd',
  };
  console.error(`\nConnexion à MySQL impossible. ${solutions[code ?? ''] ?? message}\n`);
}
