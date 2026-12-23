import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { encreSur, estClaire } from '@/theme/couleurs';
import { Texte } from '@/theme/Texte';
import { E, R, useCouleurs } from '@/theme/Theme';
import { Appui } from './Appui';

interface Props {
  ville: { nom: string; nomAr: string; couleur: string } | null;
  /** Le texte affiché quand aucune ville n'est choisie. */
  question?: string;
  onPress?: () => void;
  /** Des panneaux empilés n'ont des coins ronds qu'à l'extérieur. */
  place?: 'seul' | 'haut' | 'milieu' | 'bas';
  hauteur?: number;
  /** L'heure de passage, écrite à droite de la ville. */
  heure?: string;
  /** La distance, écrite à droite comme sur les panneaux d'autoroute. */
  km?: number;
  style?: ViewStyle;
}

/**
 * Un panneau de direction marocain : le nom en français et en arabe, avec un filet à l'intérieur.
 * Son fond est la couleur des petits taxis de la ville.
 */
export function Panneau({ ville, question = '', onPress, place = 'seul', hauteur = 76, heure, km, style }: Props) {
  const c = useCouleurs();
  const etroit = useWindowDimensions().width < 350;
  const fond = ville?.couleur ?? c.surface;
  const encre = ville ? encreSur(ville.couleur) : c.texteDoux;
  const bord = !ville || estClaire(fond) ? c.ligne : fond;
  const coins = (rayon: number): ViewStyle => {
    const haut = place === 'seul' || place === 'haut' ? rayon : 2;
    const bas = place === 'seul' || place === 'bas' ? rayon : 2;
    return {
      borderTopLeftRadius: haut,
      borderTopRightRadius: haut,
      borderBottomLeftRadius: bas,
      borderBottomRightRadius: bas,
    };
  };

  // Avec une heure, l'arabe passe sous le français : même « Casablanca » garde toute sa place.
  const arabe = ville && (
    <Texte v="arabe" c={encre} style={heure ? styles.arabeDessous : styles.arabe} numberOfLines={1} accessibilityLanguage="ar">
      {ville.nomAr}
    </Texte>
  );
  const contenu = (
    <View style={[styles.filet, coins(R.panneau - 3), { borderColor: ville ? encre : 'transparent' }, etroit && { gap: E.s }]}>
      <View style={{ flex: 1 }}>
        <Texte
          v={!ville ? 'moyen' : etroit ? 'grand' : 'panneau'}
          c={encre}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {ville?.nom ?? question}
        </Texte>
        {heure && arabe}
      </View>
      {!heure && arabe}
      {heure && (
        <Texte v={etroit ? 'grand' : 'panneau'} c={encre} style={{ fontVariant: ['tabular-nums'] }}>
          {heure}
        </Texte>
      )}
      {km !== undefined && (
        <Texte v="grand" c={encre} style={styles.km} accessibilityLabel={`${km} kilomètres`}>
          {km}
        </Texte>
      )}
    </View>
  );
  const boite = [styles.panneau, coins(R.panneau), { minHeight: hauteur, backgroundColor: fond, borderColor: bord }, style];

  if (!onPress) return <View style={boite}>{contenu}</View>;
  return (
    <Appui onPress={onPress} accessibilityLabel={ville ? `${question} ${ville.nom}. Changer de ville` : question} style={boite}>
      {contenu}
    </Appui>
  );
}

const styles = StyleSheet.create({
  panneau: { borderWidth: 1, padding: 3 },
  filet: {
    flex: 1,
    borderWidth: 2,
    paddingHorizontal: E.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
  },
  arabe: { flexShrink: 0, textAlign: 'right' },
  arabeDessous: { fontSize: 15, lineHeight: 24, marginTop: -4, textAlign: 'left' },
  km: { minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
