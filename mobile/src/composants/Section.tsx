import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R } from '@/theme/Theme';

export function Section({ titre, droite, children }: { titre: string; droite?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: E.s + 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.s }}>
        <Texte v="titre" style={{ flex: 1 }} accessibilityRole="header">
          {titre}
        </Texte>
        {droite}
      </View>
      {children}
    </View>
  );
}

/** Un cadre blanc avec un filet. */
export function Cadre({ children, gap = E.m }: { children: ReactNode; gap?: number }) {
  const styles = useStyles();
  return <View style={[styles.cadre, { gap }]}>{children}</View>;
}

const useStyles = creerStyles((c) => ({
  cadre: { padding: E.l, backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne },
}));
