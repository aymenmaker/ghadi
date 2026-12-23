import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import { useState, type ReactNode, type Ref } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, SANS_CONTOUR, useCouleurs } from '@/theme/Theme';
import { Appui } from './Appui';

interface Props extends TextInputProps {
  etiquette: string;
  erreur?: string;
  aide?: string;
  /** Ajoute l'œil pour montrer ou cacher le mot de passe. */
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
}

export function Champ({ etiquette, erreur, aide, secret, multiline, style, onFocus, onBlur, ...reste }: Props) {
  const c = useCouleurs();
  const styles = useStyles();
  const [actif, setActif] = useState(false);
  const [visible, setVisible] = useState(false);
  const Oeil = visible ? EyeOff : Eye;

  return (
    <CadreChamp etiquette={etiquette} erreur={erreur} aide={aide}>
      <View style={[styles.boite, multiline && styles.boiteHaute, actif && styles.boiteActive, erreur && styles.boiteErreur]}>
        <TextInput
          accessibilityLabel={etiquette}
          placeholderTextColor={c.texteDoux}
          selectionColor={c.texte}
          maxFontSizeMultiplier={1.25}
          secureTextEntry={secret && !visible}
          autoCapitalize={secret ? 'none' : undefined}
          multiline={multiline}
          onFocus={(e) => {
            setActif(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setActif(false);
            onBlur?.(e);
          }}
          style={[styles.saisie, multiline && styles.saisieHaute, style]}
          {...reste}
        />
        {secret && (
          <Appui
            onPress={() => setVisible(!visible)}
            hitSlop={10}
            accessibilityLabel={visible ? 'Cacher le mot de passe' : 'Montrer le mot de passe'}
          >
            <Oeil size={20} color={c.texteDoux} />
          </Appui>
        )}
      </View>
    </CadreChamp>
  );
}

/** L'étiquette au-dessus et l'erreur en dessous, communes à tous les champs. */
export function CadreChamp({ etiquette, erreur, aide, children }: Pick<Props, 'etiquette' | 'erreur' | 'aide'> & { children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Texte v="note">{etiquette}</Texte>
      {children}
      {erreur ? (
        <Texte v="note" c="danger" accessibilityLiveRegion="polite">
          {erreur}
        </Texte>
      ) : aide ? (
        <Texte v="note" c="texteDoux">
          {aide}
        </Texte>
      ) : null}
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  boite: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: E.m + 2,
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.ligne,
    borderRadius: R.panneau,
  },
  boiteHaute: { minHeight: 96, alignItems: 'flex-start' },
  boiteActive: { borderColor: c.texte },
  boiteErreur: { borderColor: c.danger },
  saisie: {
    flex: 1,
    paddingVertical: E.m,
    fontFamily: 'Barlow_400Regular',
    fontSize: 16,
    color: c.texte,
    ...SANS_CONTOUR,
  },
  saisieHaute: { minHeight: 92, textAlignVertical: 'top' },
}));
