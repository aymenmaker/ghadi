import { View } from 'react-native';
import type { StatutReservation, StatutTrajet } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { E, R, useCouleurs } from '@/theme/Theme';

type Ton = 'succes' | 'attente' | 'danger' | 'neutre';

const RESERVATION: Record<StatutReservation, [string, Ton]> = {
  en_attente: ['En attente de réponse', 'attente'],
  confirmee: ['Place réservée', 'succes'],
  embarquee: ['À bord', 'succes'],
  terminee: ['Terminé', 'neutre'],
  refusee: ['Refusée', 'danger'],
  annulee: ['Annulée', 'danger'],
  absente: ['Absence', 'danger'],
};

const TRAJET: Record<StatutTrajet, [string, Ton]> = {
  planifie: ['Prévu', 'neutre'],
  en_cours: ['En route', 'succes'],
  termine: ['Terminé', 'neutre'],
  annule: ['Annulé', 'danger'],
};

export function Etiquette({ texte, ton }: { texte: string; ton: Ton }) {
  const c = useCouleurs();
  const [fond, encre] = {
    succes: [c.succesFond, c.succes],
    attente: [c.attenteFond, c.attente],
    danger: [c.dangerFond, c.danger],
    neutre: [c.creux, c.texteDoux],
  }[ton];
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: E.s + 2, paddingVertical: 3, borderRadius: R.petit, backgroundColor: fond }}>
      <Texte v="note" c={encre} style={{ fontFamily: 'Barlow_600SemiBold' }}>
        {texte}
      </Texte>
    </View>
  );
}

export function StatutDeReservation({ statut }: { statut: StatutReservation }) {
  const [texte, ton] = RESERVATION[statut];
  return <Etiquette texte={texte} ton={ton} />;
}

export function StatutDeTrajet({ statut }: { statut: StatutTrajet }) {
  const [texte, ton] = TRAJET[statut];
  return <Etiquette texte={texte} ton={ton} />;
}
