import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { useValeurAnimee } from '@/utiles/animation';
import { HAUTEUR_POINTS, LARGEUR_LETTRE, pointsAllumes } from '@/utiles/matrice';
import { Appui } from '../Appui';

export interface LigneLumineuse {
  texte: string;
  valeur: number;
  /** La phrase complète, pour un lecteur d'écran : il ne peut pas lire des points. */
  lecture: string;
  /** Ligne inversée, noir sur jaune : il y a quelque chose à faire. */
  alerte?: boolean;
  onPress: () => void;
}

const ALLUME = '#FFC629';
const ETEINT = '#2B2E35';
const FOND = '#121417';

/**
 * Un panneau à messages variables, comme au-dessus des autoroutes.
 * Il affiche les chiffres en direct ; toucher une ligne ouvre la page correspondante.
 */
export function PanneauLumineux({ lignes }: { lignes: LigneLumineuse[] }) {
  const [largeur, setLargeur] = useState(0);
  // 18 lettres au minimum : les points gardent la même taille quand un chiffre change.
  const lettres = Math.max(18, ...lignes.map((l) => l.texte.length + 1 + String(l.valeur).length));
  const pas = largeur / (lettres * LARGEUR_LETTRE + 1);

  return (
    <View style={styles.panneau}>
      <View onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
        {largeur > 0 && lignes.map((ligne) => <Rangee key={ligne.texte} ligne={ligne} lettres={lettres} pas={pas} />)}
      </View>
    </View>
  );
}

function Rangee({ ligne, lettres, pas }: { ligne: LigneLumineuse; lettres: number; pas: number }) {
  const { texte, valeur, lecture, alerte, onPress } = ligne;
  const eclat = useClignotement(valeur);
  const chiffres = String(valeur);
  const [largeur, hauteur] = [(lettres * LARGEUR_LETTRE + 1) * pas, HAUTEUR_POINTS * pas];
  const dessin =
    pointsAllumes(texte, 1, pas) + pointsAllumes(chiffres, 1 + (lettres - chiffres.length) * LARGEUR_LETTRE, pas);
  const trait = { d: dessin, strokeLinecap: 'round', fill: 'none' } as const;

  return (
    <Appui
      onPress={onPress}
      accessibilityLabel={lecture}
      style={[styles.rangee, { paddingBottom: pas * 2 }, alerte && { backgroundColor: ALLUME }]}
    >
      <Animated.View style={{ opacity: eclat }}>
        <Svg width={largeur} height={hauteur} aria-hidden>
          {!alerte &&
            // Les points éteints : une seule ligne en pointillé par rangée, au lieu de mille petits ronds.
            Array.from({ length: HAUTEUR_POINTS }, (_, y) => (
              <Line
                key={y}
                x1={pas / 2}
                x2={largeur}
                y1={(y + 0.5) * pas}
                y2={(y + 0.5) * pas}
                stroke={ETEINT}
                strokeWidth={pas * 0.5}
                strokeLinecap="round"
                strokeDasharray={`0.01 ${pas - 0.01}`}
              />
            ))}
          {!alerte && <Path {...trait} stroke={ALLUME} strokeOpacity={0.22} strokeWidth={pas * 1.7} />}
          <Path {...trait} stroke={alerte ? FOND : ALLUME} strokeWidth={pas * (alerte ? 0.96 : 0.86)} />
        </Svg>
      </Animated.View>
    </Appui>
  );
}

/** Deux éclats rapides quand le chiffre change, comme un vrai panneau qui se met à jour. */
function useClignotement(valeur: number) {
  const eclat = useValeurAnimee(1);
  const precedente = useRef(valeur);

  useEffect(() => {
    if (precedente.current === valeur) return;
    precedente.current = valeur;
    void AccessibilityInfo.isReduceMotionEnabled().then((immobile) => {
      if (immobile) return;
      const vers = (toValue: number) => Animated.timing(eclat, { toValue, duration: 110, useNativeDriver: true });
      Animated.sequence([vers(0.15), vers(1), vers(0.15), vers(1)]).start();
    });
  }, [valeur, eclat]);

  return eclat;
}

const styles = StyleSheet.create({
  panneau: { padding: 10, borderRadius: 10, backgroundColor: FOND, borderWidth: 3, borderColor: '#24272E' },
  rangee: { minHeight: 44, justifyContent: 'center', borderRadius: 4 },
});
