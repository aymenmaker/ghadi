import { useState } from 'react';
import { Animated } from 'react-native';

/** Une valeur animée créée une seule fois, à la première apparition du composant. */
export function useValeurAnimee(depart: number): Animated.Value {
  const [valeur] = useState(() => new Animated.Value(depart));
  return valeur;
}
