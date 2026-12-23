import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Cairo_700Bold } from '@expo-google-fonts/cairo/700Bold';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { mettreEnForme } from '@/utiles/typographie';
import { useCouleurs } from './Theme';
import type { Couleurs } from './couleurs';

/**
 * Barlow est dessinée d'après les panneaux d'autoroute et les plaques de voiture.
 * La version Condensed sert aux villes, aux heures et aux prix, comme sur un vrai panneau.
 * Cairo écrit les noms de villes en arabe.
 */
export const POLICES = {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  Cairo_700Bold,
};

const VARIANTES = {
  // Panneaux : villes, heures, prix
  panneau: { fontFamily: 'BarlowCondensed_700Bold', fontSize: 36, lineHeight: 46 },
  grand: { fontFamily: 'BarlowCondensed_700Bold', fontSize: 30, lineHeight: 38 },
  moyen: { fontFamily: 'BarlowCondensed_600SemiBold', fontSize: 23, lineHeight: 29 },
  petit: { fontFamily: 'BarlowCondensed_600SemiBold', fontSize: 18, lineHeight: 23 },
  // Texte courant
  titre: { fontFamily: 'Barlow_600SemiBold', fontSize: 18, lineHeight: 24 },
  corps: { fontFamily: 'Barlow_400Regular', fontSize: 16, lineHeight: 23 },
  corpsFort: { fontFamily: 'Barlow_600SemiBold', fontSize: 16, lineHeight: 23 },
  note: { fontFamily: 'Barlow_500Medium', fontSize: 14, lineHeight: 20 },
  mini: { fontFamily: 'Barlow_500Medium', fontSize: 12, lineHeight: 16 },
  // Arabe
  arabe: { fontFamily: 'Cairo_700Bold', fontSize: 20, lineHeight: 34 },
} satisfies Record<string, TextStyle>;

export type Variante = keyof typeof VARIANTES;
type NomCouleur = Exclude<keyof Couleurs, 'sombre'>;

interface Props extends TextProps {
  v?: Variante;
  /** Un nom de couleur du thème (« texteDoux ») ou une couleur directe (« #FFFFFF »). */
  c?: NomCouleur | (string & {});
  centre?: boolean;
}

export function Texte({ v = 'corps', c = 'texte', centre, style, children, ...reste }: Props) {
  const couleurs = useCouleurs();
  const couleur = c in couleurs ? (couleurs[c as NomCouleur] as string) : c;
  return (
    <Text
      // Le texte grandit avec le réglage du téléphone, mais pas au point de casser les panneaux.
      maxFontSizeMultiplier={1.25}
      style={[VARIANTES[v], { color: couleur, includeFontPadding: false }, centre && { textAlign: 'center' }, style]}
      {...reste}
    >
      {mettreEnForme(children)}
    </Text>
  );
}
