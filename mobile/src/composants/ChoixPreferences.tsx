import CigaretteOff from 'lucide-react-native/icons/cigarette-off';
import Luggage from 'lucide-react-native/icons/luggage';
import Music from 'lucide-react-native/icons/music';
import Venus from 'lucide-react-native/icons/venus';
import Zap from 'lucide-react-native/icons/zap';
import type { Preferences } from '@/api/types';
import { Interrupteur } from './Choix';
import { Cadre } from './Section';

interface Props {
  valeur: Preferences;
  onChange: (preferences: Preferences) => void;
  /** Seule une conductrice peut proposer un trajet entre femmes, et seulement à la publication. */
  avecFemmes?: boolean;
}

export function ChoixPreferences({ valeur, onChange, avecFemmes }: Props) {
  const changer = (partie: Partial<Preferences>) => onChange({ ...valeur, ...partie });
  return (
    <Cadre gap={0}>
      <Interrupteur
        icone={Zap}
        titre="Confirmation immédiate"
        aide="Les passagers réservent sans attendre ta réponse."
        valeur={valeur.reservationAuto}
        onChange={(reservationAuto) => changer({ reservationAuto })}
      />
      {avecFemmes && (
        <Interrupteur
          icone={Venus}
          titre="Trajet entre femmes"
          aide="Seules les étudiantes voient ce trajet."
          valeur={valeur.femmesUniquement}
          onChange={(femmesUniquement) => changer({ femmesUniquement })}
        />
      )}
      <Interrupteur icone={Music} titre="Musique" valeur={valeur.musique} onChange={(musique) => changer({ musique })} />
      <Interrupteur
        icone={CigaretteOff}
        titre="Voiture non-fumeur"
        valeur={!valeur.fumeur}
        onChange={(nonFumeur) => changer({ fumeur: !nonFumeur })}
      />
      <Interrupteur
        icone={Luggage}
        titre="Place pour une valise"
        valeur={valeur.grandBagage}
        onChange={(grandBagage) => changer({ grandBagage })}
      />
    </Cadre>
  );
}
