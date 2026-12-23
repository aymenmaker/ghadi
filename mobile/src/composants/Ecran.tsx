import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import X from 'lucide-react-native/icons/x';
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode, type Ref } from 'react';
import { BackHandler, Platform, RefreshControl, ScrollView, View, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEstAdmin } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, useCouleurs } from '@/theme/Theme';
import { useRetour } from '@/utiles/retour';
import { Appui } from './Appui';
import { AuDessusDuClavier } from './AuDessusDuClavier';

interface Props {
  children: ReactNode;
  titre?: string;
  /** Un titre plus grand, pour les cinq écrans principaux. */
  grandTitre?: boolean;
  /** « fleche » pour revenir, « croix » pour fermer une fenêtre. */
  retour?: 'fleche' | 'croix';
  onRetour?: () => void;
  /** false : sur iPhone, glisser depuis le bord ne ferme pas l'écran (formulaire en plusieurs étapes). */
  gesteRetour?: boolean;
  /** Un bouton en haut à droite. */
  droite?: ReactNode;
  /** Sous le titre, dans l'en-tête : une recherche ou un filtre qui ne défile pas. */
  sousTitre?: ReactNode;
  /** Une zone fixe en bas, pour le bouton principal. */
  pied?: ReactNode;
  /** false pour les listes, qui défilent toutes seules. */
  defiler?: boolean;
  /** Tirer la page vers le bas recharge les données. */
  onRafraichir?: () => Promise<unknown>;
  /** La couleur du rond de chargement sur iPhone, si le haut de la page n'a pas la couleur du fond. */
  couleurRond?: string;
  contenu?: ViewStyle;
  refDefilement?: Ref<ScrollViewInstance>;
}

/** La structure commune à tous les écrans : en-tête, contenu qui défile, pied fixe. */
export function Ecran({
  children,
  titre,
  grandTitre,
  retour,
  onRetour,
  gesteRetour,
  droite,
  sousTitre,
  pied,
  defiler = true,
  onRafraichir,
  couleurRond,
  contenu,
  refDefilement,
}: Props) {
  const c = useCouleurs();
  const styles = useStyles();
  const marges = useSafeAreaInsets();
  const estAdmin = useEstAdmin();
  const [rafraichissement, setRafraichissement] = useState(false);
  // Une page ouverte sur un ordinateur : le texte reste au milieu, facile à lire.
  const etroit = estAdmin && retour !== undefined;
  useBoutonRetourAndroid(retour ? onRetour : undefined);

  // Le rond de chargement tourne seulement si la personne a tiré la page. Sur iPhone, il pousse le contenu
  // vers le bas : il ne doit pas apparaître quand le serveur annonce un changement.
  const rafraichir = async () => {
    setRafraichissement(true);
    await onRafraichir?.();
    setRafraichissement(false);
  };

  return (
    <View style={styles.ecran}>
      {gesteRetour !== undefined && <Stack.Screen options={{ gestureEnabled: gesteRetour }} />}
      {/* Jaune pour l'administrateur, comme les panneaux posés par le service des routes. */}
      <View style={[{ paddingTop: marges.top }, estAdmin && { backgroundColor: c.balise }]}>
        {(titre || retour || droite) && (
          <EnTete titre={titre} grandTitre={grandTitre} retour={retour} onRetour={onRetour} droite={droite} />
        )}
        {sousTitre && <View style={styles.sousTitre}>{sousTitre}</View>}
      </View>
      <AuDessusDuClavier>
        {defiler ? (
          <ScrollView
            ref={refDefilement}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.contenu,
              estAdmin && { paddingTop: E.l },
              etroit && styles.etroit,
              { paddingBottom: E.xxl + (pied ? 0 : marges.bottom) },
              contenu,
            ]}
            refreshControl={
              onRafraichir && (
                <RefreshControl
                  refreshing={rafraichissement}
                  onRefresh={() => void rafraichir()}
                  tintColor={couleurRond ?? c.texteDoux}
                  // Sur Android, le rond est toujours posé sur un disque blanc.
                  colors={[c.surBalise]}
                />
              )
            }
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
        {pied && (
          <View style={[styles.pied, { paddingBottom: Math.max(marges.bottom, E.l) }]}>
            <View style={[{ gap: E.s }, etroit && styles.etroit]}>{pied}</View>
          </View>
        )}
      </AuDessusDuClavier>
    </View>
  );
}

/** Dans un formulaire en plusieurs étapes, le bouton « retour » d'Android fait comme la flèche de l'en-tête. */
function useBoutonRetourAndroid(onRetour?: () => void) {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !onRetour) return;
      const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
        onRetour();
        return true; // sinon, Android quitte aussi l'écran
      });
      return () => abonnement.remove();
    }, [onRetour]),
  );
}

type PropsEnTete = Pick<Props, 'titre' | 'grandTitre' | 'retour' | 'onRetour' | 'droite'>;

function EnTete({ titre, grandTitre, retour, onRetour, droite }: PropsEnTete) {
  const c = useCouleurs();
  const styles = useStyles();
  const revenir = useRetour();
  const encre = useEstAdmin() ? c.surBalise : c.texte;
  const Icone = retour === 'croix' ? X : ArrowLeft;

  return (
    <View style={styles.enTete}>
      {retour && (
        <Appui onPress={onRetour ?? revenir} hitSlop={8} accessibilityLabel={retour === 'croix' ? 'Fermer' : 'Retour'} style={styles.boutonRond}>
          <Icone size={24} color={encre} />
        </Appui>
      )}
      <Texte v={grandTitre ? 'grand' : 'titre'} c={encre} style={{ flex: 1 }} numberOfLines={1} accessibilityRole="header">
        {titre}
      </Texte>
      {droite && <View>{droite}</View>}
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  ecran: { flex: 1, backgroundColor: c.fond },
  enTete: {
    minHeight: 60,
    paddingHorizontal: E.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.s,
  },
  sousTitre: { paddingHorizontal: E.l, paddingBottom: E.m },
  boutonRond: { width: 40, height: 40, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
  contenu: { paddingHorizontal: E.l, paddingTop: E.s, gap: E.xl, flexGrow: 1 },
  pied: {
    paddingHorizontal: E.l,
    paddingTop: E.m,
    backgroundColor: c.surface,
    borderTopWidth: 1,
    borderTopColor: c.ligne,
  },
  etroit: { width: '100%', maxWidth: 720, alignSelf: 'center' },
}));
