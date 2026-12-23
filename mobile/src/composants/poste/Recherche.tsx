import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import { TextInput, View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, SANS_CONTOUR, useCouleurs } from '@/theme/Theme';
import { Appui } from '../Appui';

/** Le champ de recherche dans l'en-tête jaune. */
export function Recherche({ valeur, onChange, exemple }: { valeur: string; onChange: (valeur: string) => void; exemple: string }) {
  const c = useCouleurs();
  const styles = useStyles();
  return (
    <View style={styles.boite}>
      <Search size={19} color={c.texteDoux} />
      <TextInput
        value={valeur}
        onChangeText={onChange}
        placeholder={exemple}
        accessibilityLabel={`Chercher : ${exemple.toLowerCase()}`}
        placeholderTextColor={c.texteDoux}
        selectionColor={c.texte}
        maxFontSizeMultiplier={1.25}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={styles.saisie}
      />
      {valeur !== '' && (
        <Appui onPress={() => onChange('')} hitSlop={12} accessibilityLabel="Effacer la recherche">
          <X size={19} color={c.texteDoux} />
        </Appui>
      )}
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  boite: {
    height: 48,
    paddingHorizontal: E.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.s,
    borderRadius: R.panneau,
    backgroundColor: c.surface,
  },
  saisie: { flex: 1, height: '100%', fontFamily: 'Barlow_400Regular', fontSize: 16, color: c.texte, ...SANS_CONTOUR },
}));

/** Le serveur envoie au plus 100 lignes à la fois. */
export const MAXIMUM = 100;

/** Sous une liste coupée : on dit comment trouver le reste. */
export function FinDeListe({ nb }: { nb: number }) {
  if (nb < MAXIMUM) return null;
  return (
    <Texte v="note" c="texteDoux" centre style={{ padding: E.xl }}>
      Voici les {MAXIMUM} premières lignes. Écris une recherche pour trouver les autres.
    </Texte>
  );
}
