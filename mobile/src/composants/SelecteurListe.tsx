import type { UseQueryResult } from '@tanstack/react-query';
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import { useState, type ReactNode } from 'react';
import { FlatList, Modal, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReseau, useEtablissements } from '@/api/requetes';
import type { Etablissement, Ville } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, SANS_CONTOUR, useCouleurs } from '@/theme/Theme';
import { sansAccent } from '@/utiles/texte';
import { Appui } from './Appui';
import { AuDessusDuClavier } from './AuDessusDuClavier';
import { Borne } from './Borne';
import { Chargement, EtatErreur } from './Etats';

interface Props<T> {
  visible: boolean;
  titre: string;
  indication: string;
  elements: T[];
  requete: Pick<UseQueryResult, 'isPending' | 'isError' | 'error' | 'refetch'>;
  /** Le texte dans lequel on cherche, sans accents. */
  enTexte: (element: T) => string;
  rendre: (element: T) => ReactNode;
  onChoisir: (element: T) => void;
  onFermer: () => void;
}

/** Une longue liste en plein écran, avec une recherche. */
function SelecteurListe<T extends { id: number; nom: string }>(props: Props<T>) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onFermer} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider>
        <Contenu {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Contenu<T extends { id: number; nom: string }>({
  titre,
  indication,
  elements,
  requete,
  enTexte,
  rendre,
  onChoisir,
  onFermer,
}: Props<T>) {
  const c = useCouleurs();
  const styles = useStyles();
  const marges = useSafeAreaInsets();
  const [recherche, setRecherche] = useState('');
  const mot = sansAccent(recherche);

  return (
    <AuDessusDuClavier style={[styles.ecran, { paddingTop: marges.top }]}>
      <View style={styles.enTete}>
        <Texte v="titre" style={{ flex: 1 }} accessibilityRole="header">
          {titre}
        </Texte>
        <Appui onPress={onFermer} hitSlop={12} accessibilityLabel="Fermer">
          <X size={24} color={c.texte} />
        </Appui>
      </View>
      <View style={styles.recherche}>
        <Search size={20} color={c.texteDoux} />
        <TextInput
          value={recherche}
          onChangeText={setRecherche}
          placeholder={indication}
          placeholderTextColor={c.texteDoux}
          accessibilityLabel={indication}
          autoCorrect={false}
          style={styles.saisie}
        />
      </View>

      {requete.isPending ? (
        <Chargement />
      ) : requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={() => void requete.refetch()} />
      ) : (
        <FlatList
          data={elements.filter((element) => sansAccent(enTexte(element)).includes(mot))}
          keyExtractor={(element) => String(element.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: marges.bottom + E.xl }}
          ListEmptyComponent={
            <Texte c="texteDoux" style={{ padding: E.xl }} centre>
              Aucun résultat. Vérifie l’orthographe.
            </Texte>
          }
          renderItem={({ item }) => (
            <Appui onPress={() => onChoisir(item)} accessibilityLabel={item.nom} style={styles.ligne}>
              {rendre(item)}
            </Appui>
          )}
        />
      )}
    </AuDessusDuClavier>
  );
}

interface PropsSelecteur<T> {
  visible: boolean;
  titre: string;
  onChoisir: (element: T) => void;
  onFermer: () => void;
}

export function SelecteurVille({ exclure, ...props }: PropsSelecteur<Ville> & { exclure?: number }) {
  const reseau = useReseau();
  return (
    <SelecteurListe
      {...props}
      indication="Écris une ville ou une région"
      requete={reseau}
      // On ne propose pas la ville déjà choisie de l'autre côté.
      elements={(reseau.data?.villes ?? []).filter((ville) => ville.id !== exclure)}
      enTexte={(ville) => `${ville.nom} ${ville.nomAr} ${ville.region}`}
      rendre={(ville) => (
        <>
          <Borne couleur={ville.couleur} taille={34} />
          <View style={{ flex: 1 }}>
            <Texte v="moyen">{ville.nom}</Texte>
            <Texte v="note" c="texteDoux">
              {ville.region}
            </Texte>
          </View>
          <Texte v="arabe" accessibilityLanguage="ar">
            {ville.nomAr}
          </Texte>
        </>
      )}
    />
  );
}

export function SelecteurEtablissement(props: PropsSelecteur<Etablissement>) {
  const etablissements = useEtablissements();
  return (
    <SelecteurListe
      {...props}
      indication="Écris ton école ou ta ville"
      requete={etablissements}
      elements={etablissements.data ?? []}
      enTexte={(ecole) => `${ecole.nom} ${ecole.ville}`}
      rendre={(ecole) => (
        <View style={{ flex: 1 }}>
          <Texte v="corpsFort">{ecole.nom}</Texte>
          <Texte v="note" c="texteDoux">
            {ecole.ville}
          </Texte>
        </View>
      )}
    />
  );
}

const useStyles = creerStyles((c) => ({
  ecran: { width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: c.surface },
  enTete: { flexDirection: 'row', alignItems: 'center', padding: E.l, minHeight: 60 },
  recherche: {
    marginHorizontal: E.l,
    marginBottom: E.s,
    paddingHorizontal: E.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.s,
    backgroundColor: c.creux,
    borderRadius: R.panneau,
    borderWidth: 1.5,
    borderColor: c.ligne,
  },
  saisie: {
    flex: 1,
    minHeight: 50,
    fontFamily: 'Barlow_400Regular',
    fontSize: 16,
    color: c.texte,
    ...SANS_CONTOUR,
  },
  ligne: {
    minHeight: 68,
    paddingHorizontal: E.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.l,
    borderBottomWidth: 1,
    borderBottomColor: c.ligne,
  },
}));
