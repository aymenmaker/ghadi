import { creerGroupe } from '../../route.ts';
import { parId } from '../../schemas.ts';
import { schemaReservation } from './reservations.schemas.ts';
import {
  annulerReservation,
  lireReservation,
  listerMesReservations,
  repondre,
  reserver,
} from './reservations.service.ts';

export const routesReservations = creerGroupe('Réservations', '/reservations');

routesReservations.get('/', { resume: 'Mes réservations comme passager' }, ({ moi }) => listerMesReservations(moi.id));

routesReservations.post(
  '/',
  { resume: 'Réserver une ou plusieurs places', corps: schemaReservation, statut: 201 },
  ({ corps, moi }) => reserver(moi.id, corps),
);

routesReservations.get('/:id', { resume: 'Une de mes réservations, avec son billet', params: parId }, ({ params, moi }) =>
  lireReservation(params.id, moi.id),
);

routesReservations.post('/:id/annuler', { resume: 'Annuler ma réservation', params: parId }, ({ params, moi }) =>
  annulerReservation(params.id, moi.id),
);

routesReservations.post('/:id/accepter', { resume: 'Conducteur : accepter une demande', params: parId }, ({ params, moi }) =>
  repondre(params.id, moi.id, true),
);

routesReservations.post('/:id/refuser', { resume: 'Conducteur : refuser une demande', params: parId }, ({ params, moi }) =>
  repondre(params.id, moi.id, false),
);
