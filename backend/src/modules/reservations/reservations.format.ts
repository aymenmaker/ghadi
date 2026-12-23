export type StatutReservation =
  | 'en_attente' // le conducteur n'a pas encore répondu
  | 'confirmee' // la place est réservée
  | 'embarquee' // le billet a été scanné
  | 'terminee' // le voyage est fini
  | 'refusee' // le conducteur a dit non
  | 'annulee' // annulée par le passager, ou trajet annulé
  | 'absente'; // confirmée, mais le passager n'est pas venu
