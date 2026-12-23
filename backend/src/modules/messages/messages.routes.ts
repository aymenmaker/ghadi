import { z } from 'zod';
import { creerGroupe } from '../../route.ts';
import { identifiant, parId, texteObligatoire } from '../../schemas.ts';
import { ecrireMessage, listerDiscussions, listerMessages, marquerLu } from './messages.service.ts';

export const routesMessages = creerGroupe('Discussions', '/discussions');

routesMessages.get('/', { resume: 'Mes discussions, une par trajet' }, ({ moi }) => listerDiscussions(moi.id));

routesMessages.get(
  '/:id/messages',
  {
    resume: "Les messages d'un trajet, par paquets de 50",
    params: parId,
    filtres: z.object({ avant: identifiant.optional() }),
  },
  ({ params, filtres, moi }) => listerMessages(params.id, moi.id, filtres.avant),
);

routesMessages.post(
  '/:id/messages',
  {
    resume: 'Écrire un message',
    params: parId,
    corps: z.object({ contenu: texteObligatoire(1, 1000, 'Écris un message.') }),
    statut: 201,
  },
  ({ params, corps, moi }) => ecrireMessage(params.id, moi.id, corps.contenu),
);

routesMessages.post('/:id/lu', { resume: 'Marquer la discussion comme lue', params: parId }, ({ params, moi }) =>
  marquerLu(params.id, moi.id),
);
