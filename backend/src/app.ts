import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { lireUn } from './bd.ts';
import { DOSSIER_BACKEND } from './config.ts';
import { creerDocumentation } from './documentation.ts';
import { gererErreurs, routeInconnue } from './erreurs.ts';
import { routesAdmin } from './modules/admin/admin.routes.ts';
import { routesAlertes } from './modules/alertes/alertes.routes.ts';
import { routesAuth } from './modules/auth/auth.routes.ts';
import { routesAvis } from './modules/avis/avis.routes.ts';
import { routesMessages } from './modules/messages/messages.routes.ts';
import { routesNotifications } from './modules/notifications/notifications.routes.ts';
import { routesProfil } from './modules/profil/profil.routes.ts';
import { routesReseau } from './modules/reseau/reseau.routes.ts';
import { routesReservations } from './modules/reservations/reservations.routes.ts';
import { routesSignalements } from './modules/signalements/signalements.routes.ts';
import { routesTrajets } from './modules/trajets/trajets.routes.ts';
import { routesVehicules } from './modules/vehicules/vehicules.routes.ts';

const groupes = [
  routesAuth,
  routesProfil,
  routesReseau,
  routesVehicules,
  routesTrajets,
  routesReservations,
  routesAvis,
  routesMessages,
  routesNotifications,
  routesAlertes,
  routesSignalements,
  routesAdmin,
];

/** Construit l'application Express, sans la démarrer : les tests l'utilisent aussi. */
export function creerApplication() {
  const app = express();
  app.disable('x-powered-by');

  // La documentation passe avant helmet : la page Swagger a besoin de scripts que helmet bloque.
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(creerDocumentation(), { customSiteTitle: 'API Ghadi' }));

  // Les en-têtes de sécurité HTTP. Les photos peuvent être lues depuis l'application web.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors());
  // Seule la photo a le droit d'être lourde.
  app.use('/api/profil/photo', express.json({ limit: '6mb' }));
  app.use(express.json({ limit: '100kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(journal);

  app.use('/uploads', express.static(path.join(DOSSIER_BACKEND, 'uploads'), { maxAge: '7d' }));

  // L'application mobile appelle cette adresse pour savoir si le serveur est joignable.
  app.get('/api/sante', async (_requete, reponse) => {
    await lireUn('SELECT 1');
    reponse.json({ service: 'ghadi', etat: 'ok' });
  });

  for (const { base, routeur } of groupes) app.use(`/api${base}`, routeur);

  app.use(routeInconnue);
  app.use(gererErreurs);
  return app;
}

/** Écrit chaque requête dans la console : « GET /api/villes 200 (4 ms) ». */
const journal: express.RequestHandler = (requete, reponse, suite) => {
  const debut = performance.now();
  reponse.on('finish', () => {
    const duree = Math.round(performance.now() - debut);
    console.log(`${requete.method} ${requete.originalUrl} ${reponse.statusCode} (${duree} ms)`);
  });
  suite();
};
