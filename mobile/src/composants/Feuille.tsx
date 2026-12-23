import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texte } from '@/theme/Texte';
import { creerStyles, E } from '@/theme/Theme';
import { AuDessusDuClavier } from './AuDessusDuClavier';

interface Props {
  visible: boolean;
  onFermer: () => void;
  titre?: string;
  children: ReactNode;
}

/**
 * À attendre après avoir fermé une feuille, avant d'ouvrir une autre fenêtre (confirmation, choix d'une photo).
 * Un iPhone refuse d'ouvrir une fenêtre pendant que la précédente se ferme : elle n'apparaîtrait jamais.
 */
export const attendreFermeture = () =>
  new Promise<void>((suite) => setTimeout(suite, Platform.OS === 'ios' ? 500 : 0));

/** Une feuille qui monte du bas de l'écran. On la ferme en touchant l'extérieur. */
export function Feuille({ visible, onFermer, titre, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onFermer} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider>
        <Contenu onFermer={onFermer} titre={titre}>
          {children}
        </Contenu>
      </SafeAreaProvider>
    </Modal>
  );
}

function Contenu({ onFermer, titre, children }: Omit<Props, 'visible'>) {
  const styles = useStyles();
  const marges = useSafeAreaInsets();
  return (
    <AuDessusDuClavier style={styles.fond}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onFermer} accessibilityLabel="Fermer" />
      <View style={[styles.feuille, { paddingBottom: Math.max(marges.bottom, E.l) }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: E.l }} showsVerticalScrollIndicator={false}>
          {titre && (
            <Texte v="titre" accessibilityRole="header">
              {titre}
            </Texte>
          )}
          {children}
        </ScrollView>
      </View>
    </AuDessusDuClavier>
  );
}

const useStyles = creerStyles((c) => ({
  fond: { justifyContent: 'flex-end', backgroundColor: 'rgba(20, 22, 26, 0.55)' },
  feuille: {
    maxHeight: '88%',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    padding: E.l + 4,
    backgroundColor: c.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
}));
