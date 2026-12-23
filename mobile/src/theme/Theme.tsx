import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { JOUR, NUIT, type Couleurs } from './couleurs';

export type Apparence = 'auto' | 'jour' | 'nuit';

interface ValeurTheme {
  couleurs: Couleurs;
  apparence: Apparence;
  changerApparence: (apparence: Apparence) => void;
}

const ContexteTheme = createContext<ValeurTheme | null>(null);
const CLE = 'ghadi.apparence';

export function FournisseurTheme({ children }: { children: ReactNode }) {
  const schemaDuTelephone = useColorScheme();
  const [apparence, setApparence] = useState<Apparence>('auto');

  useEffect(() => {
    AsyncStorage.getItem(CLE).then((valeur) => {
      if (valeur === 'jour' || valeur === 'nuit') setApparence(valeur);
    });
  }, []);

  const sombre = apparence === 'auto' ? schemaDuTelephone === 'dark' : apparence === 'nuit';

  const changerApparence = (nouvelle: Apparence) => {
    setApparence(nouvelle);
    void AsyncStorage.setItem(CLE, nouvelle);
  };

  return (
    <ContexteTheme value={{ couleurs: sombre ? NUIT : JOUR, apparence, changerApparence }}>{children}</ContexteTheme>
  );
}

export function useTheme(): ValeurTheme {
  const valeur = use(ContexteTheme);
  if (!valeur) throw new Error('useTheme doit être utilisé dans <FournisseurTheme>.');
  return valeur;
}

export const useCouleurs = () => useTheme().couleurs;

/**
 * Des styles qui changent entre le jour et la nuit.
 *
 *   const useStyles = creerStyles((c) => ({ carte: { backgroundColor: c.surface } }));
 *   // dans le composant :
 *   const styles = useStyles();
 *
 * Chaque feuille est fabriquée une seule fois par thème, puis réutilisée.
 */
export function creerStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(
  fabrique: (couleurs: Couleurs) => T,
) {
  const cache = new Map<Couleurs, T>();
  return function useStyles(): T {
    const couleurs = useCouleurs();
    let styles = cache.get(couleurs);
    if (!styles) {
      styles = StyleSheet.create(fabrique(couleurs)) as T;
      cache.set(couleurs, styles);
    }
    return styles;
  };
}

/** L'échelle des espaces : tout est un multiple de 4. */
export const E = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

/** Les coins : un panneau est moins rond qu'un bouton. */
export const R = { petit: 6, panneau: 10, carte: 14, rond: 999 } as const;

/** Le navigateur dessine un cadre bleu autour du champ actif, en plus du nôtre. Sur un téléphone, il n'y en a pas. */
export const SANS_CONTOUR: TextStyle = Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {};
