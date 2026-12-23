import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { Appui } from './Appui';

export function Liste({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.liste}>{children}</View>;
}

/** Une ligne de menu. La flèche dit « ceci ouvre un écran » : on l'enlève pour une action directe. */
export function LigneMenu({
  icone: Icone,
  titre,
  aide,
  onPress,
  droite,
  fleche = true,
}: {
  icone: LucideIcon;
  titre: string;
  aide?: string;
  onPress: () => void;
  droite?: ReactNode;
  fleche?: boolean;
}) {
  const c = useCouleurs();
  const styles = useStyles();
  return (
    <Appui onPress={onPress} style={styles.ligne} accessibilityLabel={titre}>
      <Icone size={21} color={c.texte} />
      <View style={{ flex: 1 }}>
        <Texte>{titre}</Texte>
        {aide && (
          <Texte v="note" c="texteDoux" numberOfLines={1}>
            {aide}
          </Texte>
        )}
      </View>
      {droite}
      {fleche && <ChevronRight size={20} color={c.texteDoux} />}
    </Appui>
  );
}

/** Une ligne « nom, valeur » pour les chiffres. */
export function LigneValeur({ titre, valeur }: { titre: string; valeur: string }) {
  const styles = useStyles();
  return (
    <View style={styles.ligne}>
      <Texte style={{ flex: 1 }}>{titre}</Texte>
      <Texte v="petit" style={{ fontVariant: ['tabular-nums'] }}>
        {valeur}
      </Texte>
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  liste: { backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne, overflow: 'hidden' },
  ligne: {
    minHeight: 56,
    paddingHorizontal: E.l,
    paddingVertical: E.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    borderBottomWidth: 1,
    borderBottomColor: c.ligne,
    marginBottom: -1,
  },
}));
