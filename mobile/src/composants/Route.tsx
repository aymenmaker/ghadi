import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { useCouleurs } from '@/theme/Theme';
import { useValeurAnimee } from '@/utiles/animation';

const BITUME_JOUR = '#3A3F49';
const BITUME_NUIT = '#4A505C';
export const useBitume = () => (useCouleurs().sombre ? BITUME_NUIT : BITUME_JOUR);

/** Un morceau de route vertical, avec sa ligne blanche. Relie deux bornes. */
export function RouteVerticale({ largeur = 9, style, eteinte }: { largeur?: number; style?: ViewStyle; eteinte?: boolean }) {
  const c = useCouleurs();
  const bitume = useBitume();
  const milieu = largeur / 2;
  return (
    <View style={[{ width: largeur, backgroundColor: eteinte ? c.ligne : bitume }, style]}>
      {/* En position absolue, le dessin prend la hauteur de la route au lieu de lui imposer la sienne. */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Line x1={milieu} y1={3} x2={milieu} y2="100%" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="7 6" />
      </Svg>
    </View>
  );
}

const PAS = 34;

/**
 * Le chargement : la route défile sous nos yeux.
 * C'est la seule animation qui tourne toute seule dans l'application.
 */
export function RouteQuiDefile({ largeur = 180 }: { largeur?: number }) {
  const bitume = useBitume();
  const position = useValeurAnimee(0);
  const [immobile, setImmobile] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setImmobile);
  }, []);

  useEffect(() => {
    if (immobile) return;
    const boucle = Animated.loop(
      Animated.timing(position, { toValue: -PAS, duration: 420, easing: Easing.linear, useNativeDriver: true }),
    );
    boucle.start();
    return () => boucle.stop();
  }, [immobile, position]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Chargement"
      style={{ width: largeur, height: 22, backgroundColor: bitume, borderRadius: 4, overflow: 'hidden', justifyContent: 'center' }}
    >
      <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: position }] }}>
        {Array.from({ length: Math.ceil(largeur / PAS) + 1 }, (_, i) => (
          <View key={i} style={{ width: PAS - 14, height: 3, marginRight: 14, backgroundColor: '#FFFFFF' }} />
        ))}
      </Animated.View>
    </View>
  );
}
