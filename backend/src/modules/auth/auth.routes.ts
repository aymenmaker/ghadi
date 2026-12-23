import { rateLimit } from 'express-rate-limit';
import { creerGroupe } from '../../route.ts';
import { schemaChangerMotDePasse, schemaConnexion, schemaInscription, schemaJeton } from './auth.schemas.ts';
import { changerMotDePasse, connecter, deconnecter, inscrire, lireMonProfil, rafraichir } from './auth.service.ts';

export const routesAuth = creerGroupe('Authentification', '/auth');

// Contre les robots qui essaient des milliers de mots de passe : 20 échecs par quart d'heure.
routesAuth.routeur.use(
  ['/connexion', '/inscription'],
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: { erreur: { code: 'TROP_DE_TENTATIVES', message: 'Trop de tentatives. Réessaie dans 15 minutes.' } },
  }),
);

routesAuth.post(
  '/inscription',
  { resume: 'Créer un compte', acces: 'public', corps: schemaInscription, statut: 201 },
  ({ corps, requete }) => inscrire(corps, requete.get('user-agent')),
);

routesAuth.post(
  '/connexion',
  { resume: 'Se connecter', acces: 'public', corps: schemaConnexion },
  ({ corps, requete }) => connecter(corps, requete.get('user-agent')),
);

routesAuth.post(
  '/rafraichir',
  { resume: "Obtenir un nouveau jeton d'accès", acces: 'public', corps: schemaJeton },
  ({ corps }) => rafraichir(corps.jetonRafraichissement),
);

routesAuth.post(
  '/deconnexion',
  { resume: 'Se déconnecter de cet appareil', acces: 'public', corps: schemaJeton },
  ({ corps }) => deconnecter(corps.jetonRafraichissement),
);

routesAuth.get('/moi', { resume: 'Mon profil' }, ({ moi }) => lireMonProfil(moi.id));

routesAuth.patch(
  '/mot-de-passe',
  { resume: 'Changer mon mot de passe', corps: schemaChangerMotDePasse },
  ({ corps, moi, requete }) => changerMotDePasse(moi.id, corps, requete.get('user-agent')),
);
