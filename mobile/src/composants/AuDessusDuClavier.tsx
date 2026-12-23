import type { ReactNode } from 'react';
import { KeyboardAvoidingView, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Pousse son contenu au-dessus du clavier.
 * C'est nécessaire sur iPhone et aussi sur Android : l'application passe sous les barres du système,
 * et dans ce mode la fenêtre ne se réduit plus toute seule quand le clavier s'ouvre.
 */
export function AuDessusDuClavier({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}
