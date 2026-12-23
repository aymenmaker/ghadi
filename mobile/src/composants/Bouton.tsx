import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, type ViewStyle } from 'react-native';
import { Texte } from '@/theme/Texte';
import { E, R, useCouleurs } from '@/theme/Theme';
import { Appui } from './Appui';

interface Props {
  titre: string;
  onPress: () => void;
  genre?: 'plein' | 'contour' | 'danger' | 'discret';
  icone?: LucideIcon;
  occupe?: boolean;
  desactive?: boolean;
  petit?: boolean;
  style?: ViewStyle;
}

export function Bouton({ titre, onPress, genre = 'plein', icone: Icone, occupe, desactive, petit, style }: Props) {
  const c = useCouleurs();
  const apparence = {
    plein: { fond: c.action, encre: c.surAction, bord: c.action },
    contour: { fond: 'transparent', encre: c.texte, bord: c.texte },
    danger: { fond: 'transparent', encre: c.danger, bord: c.danger },
    discret: { fond: 'transparent', encre: c.texte, bord: 'transparent' },
  }[genre];
  const inactif = desactive || occupe;

  return (
    <Appui
      onPress={onPress}
      disabled={inactif}
      accessibilityLabel={titre}
      accessibilityState={{ disabled: inactif, busy: occupe }}
      style={[
        styles.bouton,
        petit && styles.petit,
        { backgroundColor: apparence.fond, borderColor: apparence.bord },
        desactive && { opacity: 0.4 },
        style,
      ]}
    >
      {occupe ? (
        <ActivityIndicator color={apparence.encre} />
      ) : (
        <>
          {Icone && <Icone size={petit ? 18 : 20} color={apparence.encre} strokeWidth={2.2} />}
          <Texte v={petit ? 'note' : 'corpsFort'} c={apparence.encre} style={[styles.texte, petit && styles.texteFort]} numberOfLines={2} centre>
            {titre}
          </Texte>
        </>
      )}
    </Appui>
  );
}

const styles = StyleSheet.create({
  bouton: {
    minHeight: 54,
    paddingHorizontal: E.xl,
    borderRadius: R.panneau,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: E.s,
  },
  petit: { minHeight: 44, paddingHorizontal: E.l },
  texte: { flexShrink: 1 },
  texteFort: { fontFamily: 'Barlow_600SemiBold' },
});
