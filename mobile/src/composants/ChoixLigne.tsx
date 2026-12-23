import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import { useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { VilleCourte } from '@/api/types';
import { useCouleurs } from '@/theme/Theme';
import { useValeurAnimee } from '@/utiles/animation';
import { vibrer } from '@/utiles/vibrer';
import { Appui } from './Appui';
import { Panneau } from './Panneau';
import { SelecteurVille } from './SelecteurListe';

interface Props {
  depart: VilleCourte | null;
  arrivee: VilleCourte | null;
  onChange: (ligne: { depart: VilleCourte | null; arrivee: VilleCourte | null }) => void;
}

/** Les deux grands panneaux : d'où je pars, où je vais, et le bouton pour inverser. */
export function ChoixLigne({ depart, arrivee, onChange }: Props) {
  const c = useCouleurs();
  const [ouvert, setOuvert] = useState(false);
  // Gardé à part : le titre de la liste ne doit pas changer pendant qu'elle se ferme.
  const [cote, setCote] = useState<'depart' | 'arrivee'>('depart');
  const tours = useRef(0);
  const rotation = useValeurAnimee(0);

  const choisir = (nouveau: 'depart' | 'arrivee') => {
    setCote(nouveau);
    setOuvert(true);
  };

  const inverser = () => {
    vibrer.choix();
    tours.current += 1;
    Animated.timing(rotation, { toValue: tours.current, duration: 220, useNativeDriver: true }).start();
    onChange({ depart: arrivee, arrivee: depart });
  };

  return (
    <View style={{ gap: 3 }}>
      <Panneau ville={depart} question="D’où pars-tu ?" onPress={() => choisir('depart')} place="haut" hauteur={84} />
      <Panneau ville={arrivee} question="Où vas-tu ?" onPress={() => choisir('arrivee')} place="bas" hauteur={84} />

      <View style={styles.zone} pointerEvents="box-none">
        <Appui
          onPress={inverser}
          accessibilityLabel="Inverser le départ et l’arrivée"
          style={[styles.inverser, { backgroundColor: c.surface, borderColor: c.texte }]}
        >
          <Animated.View
            style={{ transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}
          >
            <ArrowUpDown size={20} color={c.texte} strokeWidth={2.4} />
          </Animated.View>
        </Appui>
      </View>

      <SelecteurVille
        visible={ouvert}
        titre={cote === 'depart' ? 'D’où pars-tu ?' : 'Où vas-tu ?'}
        exclure={cote === 'depart' ? arrivee?.id : depart?.id}
        onFermer={() => setOuvert(false)}
        onChoisir={({ id, nom, nomAr, couleur }) => {
          const ville = { id, nom, nomAr, couleur };
          onChange(cote === 'depart' ? { depart: ville, arrivee } : { depart, arrivee: ville });
          setOuvert(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  inverser: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
