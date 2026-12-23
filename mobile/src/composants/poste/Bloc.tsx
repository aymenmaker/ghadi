import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, useCouleurs } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';

/** Le gris des routes et des barres : foncé le jour, clair la nuit, toujours bien visible sur le fond. */
export const useEncreRoute = () => (useCouleurs().sombre ? '#98A1B0' : '#3A3F49');

/**
 * Une partie d'une page de l'administrateur : un trait épais, un titre, puis des lignes sur toute la largeur.
 * Les étudiants ont des cartes arrondies ; l'administrateur a un registre.
 */
export function Bloc({ titre, droite, children }: { titre: string; droite?: ReactNode; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View>
      <View style={styles.titre}>
        <Texte v="titre" style={{ flex: 1 }} accessibilityRole="header">
          {titre}
        </Texte>
        {droite}
      </View>
      {children}
    </View>
  );
}

/** Une phrase à la place d'une liste vide. */
export function Vide({ texte }: { texte: string }) {
  return (
    <Texte c="texteDoux" style={{ paddingHorizontal: E.l, paddingVertical: E.m }}>
      {texte}
    </Texte>
  );
}

/** L'heure au début d'une ligne. Avec « avecJour », le jour est écrit en dessous si ce n'est pas aujourd'hui. */
export function Quand({ date, v, c, avecJour }: { date: string; v: 'moyen' | 'petit'; c?: 'texteDoux'; avecJour?: boolean }) {
  const { jourCourt } = useTemps();
  const jour = avecJour ? jourCourt(date) : '';
  return (
    <View style={{ width: 54 }}>
      <Texte v={v} c={c} style={{ fontVariant: ['tabular-nums'] }}>
        {heure(date)}
      </Texte>
      {jour !== '' && (
        <Texte v="mini" c="texteDoux">
          {jour}
        </Texte>
      )}
    </View>
  );
}

/** Une ligne du registre, séparée de la suivante par un filet. */
export const useStylesRegistre = creerStyles((c) => ({
  ligne: {
    minHeight: 60,
    paddingHorizontal: E.l,
    paddingVertical: E.m - 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.sombre ? '#59606D' : '#B3B9C4',
  },
}));

const useStyles = creerStyles((c) => ({
  titre: {
    paddingHorizontal: E.l,
    paddingTop: E.s + 2,
    paddingBottom: E.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.s,
    borderTopWidth: 3,
    borderTopColor: c.texte,
  },
}));
