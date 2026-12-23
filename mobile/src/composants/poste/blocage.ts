import { api } from '@/api/client';
import { useAction } from '@/api/requetes';
import { useMessages } from '../Messages';

/** Demande confirmation, puis bloque ou débloque un compte. Rend vrai si le blocage est fait. */
export function useBlocage(personne: { id: number; nom: string }) {
  const { confirmer, annoncer, annoncerErreur } = useMessages();
  const action = useAction(
    (bloque: boolean) => api.patch(`/admin/utilisateurs/${personne.id}/blocage`, { bloque }),
    ['admin', 'utilisateurs', 'trajets'],
  );

  const demander = () =>
    confirmer({
      titre: `Bloquer ${personne.nom} ?`,
      texte: 'Cette personne est déconnectée tout de suite. Ses trajets à venir sont annulés, et ses passagers sont prévenus.',
      action: 'Bloquer le compte',
      dangereuse: true,
    });

  const changer = async (bloque: boolean) => {
    if (bloque && !(await demander())) return;
    action.mutate(bloque, {
      onSuccess: () => annoncer({ titre: bloque ? 'Compte bloqué' : 'Compte débloqué' }),
      onError: annoncerErreur,
    });
  };

  return { changer, demander, occupe: action.isPending };
}
