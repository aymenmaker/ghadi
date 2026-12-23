import { creerGroupe } from '../../route.ts';
import { compterMessagesNonLus } from '../messages/messages.service.ts';
import { compterNonLues, listerNotifications, toutMarquerLu } from './notifications.service.ts';

export const routesNotifications = creerGroupe('Notifications', '/notifications');

routesNotifications.get('/', { resume: 'Mes 60 dernières notifications' }, ({ moi }) => listerNotifications(moi.id));

routesNotifications.get(
  '/compteurs',
  { resume: 'Nombre de notifications et de messages non lus' },
  async ({ moi }) => {
    const [notifications, messages] = await Promise.all([compterNonLues(moi.id), compterMessagesNonLus(moi.id)]);
    return { notifications, messages };
  },
);

routesNotifications.post('/lues', { resume: 'Marquer toutes mes notifications comme lues' }, ({ moi }) =>
  toutMarquerLu(moi.id),
);
