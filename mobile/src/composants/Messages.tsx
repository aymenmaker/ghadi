import { createContext, use, useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ErreurApi } from '@/api/client';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { useValeurAnimee } from '@/utiles/animation';
import { vibrer } from '@/utiles/vibrer';
import { Appui } from './Appui';
import { Borne } from './Borne';
import { Bouton } from './Bouton';
import { Feuille } from './Feuille';

interface Annonce {
  titre: string;
  corps?: string;
  onPress?: () => void;
}

interface Question {
  titre: string;
  texte: string;
  /** Le verbe de l'action : « Annuler le trajet », jamais « OK ». */
  action: string;
  refuser?: string;
  dangereuse?: boolean;
}

interface ValeurMessages {
  /** Un message qui descend du haut de l'écran pendant quelques secondes. */
  annoncer: (annonce: Annonce) => void;
  /** Montre une erreur de l'API à l'utilisateur. */
  annoncerErreur: (erreur: unknown) => void;
  /** Demande une confirmation : if (await confirmer({…})) … */
  confirmer: (question: Question) => Promise<boolean>;
}

const ContexteMessages = createContext<ValeurMessages | null>(null);

export function useMessages(): ValeurMessages {
  const valeur = use(ContexteMessages);
  if (!valeur) throw new Error('useMessages doit être utilisé dans <FournisseurMessages>.');
  return valeur;
}

export function FournisseurMessages({ children }: { children: ReactNode }) {
  const [annonce, setAnnonce] = useState<(Annonce & { cle: number }) | null>(null);
  // La question reste en mémoire pendant que la feuille se ferme : sinon, elle se viderait sous les yeux.
  const [question, setQuestion] = useState<Question>({ titre: '', texte: '', action: '' });
  const [feuilleOuverte, setFeuilleOuverte] = useState(false);
  const repondre = useRef<(reponse: boolean) => void>(() => {});
  const compteur = useRef(0);

  const annoncer = useCallback((nouvelle: Annonce) => {
    compteur.current += 1;
    setAnnonce({ ...nouvelle, cle: compteur.current });
  }, []);

  const annoncerErreur = useCallback(
    (erreur: unknown) => {
      vibrer.erreur();
      annoncer({
        titre: erreur instanceof ErreurApi || erreur instanceof Error ? erreur.message : 'Une erreur est arrivée.',
      });
    },
    [annoncer],
  );

  const confirmer = useCallback(
    (nouvelle: Question) =>
      new Promise<boolean>((resoudre) => {
        repondre.current = resoudre;
        setQuestion(nouvelle);
        setFeuilleOuverte(true);
      }),
    [],
  );

  const fermer = (reponse: boolean) => {
    setFeuilleOuverte(false);
    repondre.current(reponse);
  };

  return (
    <ContexteMessages value={{ annoncer, annoncerErreur, confirmer }}>
      {children}
      {annonce && <Bandeau key={annonce.cle} annonce={annonce} onFin={() => setAnnonce(null)} />}
      <Feuille visible={feuilleOuverte} onFermer={() => fermer(false)} titre={question.titre}>
        <Texte c="texteDoux">{question.texte}</Texte>
        <View style={{ gap: E.s }}>
          <Bouton
            titre={question.action}
            genre={question.dangereuse ? 'danger' : 'plein'}
            onPress={() => fermer(true)}
          />
          <Bouton titre={question.refuser ?? 'Revenir'} genre="discret" onPress={() => fermer(false)} />
        </View>
      </Feuille>
    </ContexteMessages>
  );
}

const DUREE_MS = 4500;
/** Assez haut pour sortir de l'écran, même avec deux lignes de texte et l'encoche du téléphone. */
const HAUTEUR_CACHEE = 200;

function Bandeau({ annonce, onFin }: { annonce: Annonce; onFin: () => void }) {
  const styles = useStyles();
  const c = useCouleurs();
  const marges = useSafeAreaInsets();
  const position = useValeurAnimee(-HAUTEUR_CACHEE);
  const finir = useEffectEvent(onFin);

  useEffect(() => {
    Animated.spring(position, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    const minuterie = setTimeout(() => {
      Animated.timing(position, { toValue: -HAUTEUR_CACHEE, duration: 200, useNativeDriver: true }).start(() => finir());
    }, DUREE_MS);
    return () => clearTimeout(minuterie);
  }, [position]);

  return (
    <Animated.View style={[styles.bandeau, { top: marges.top + E.s, transform: [{ translateY: position }] }]}>
      <Appui
        accessibilityLiveRegion="polite"
        onPress={() => {
          onFin();
          annonce.onPress?.();
        }}
        style={styles.boite}
      >
        <Borne couleur={c.balise} taille={30} />
        <View style={{ flex: 1 }}>
          <Texte v="corpsFort" c="surAction">
            {annonce.titre}
          </Texte>
          {annonce.corps && (
            <Texte v="note" c="surAction">
              {annonce.corps}
            </Texte>
          )}
        </View>
      </Appui>
    </Animated.View>
  );
}

const useStyles = creerStyles((c) => ({
  bandeau: { position: 'absolute', left: E.m, right: E.m, alignItems: 'center', zIndex: 100 },
  boite: {
    width: '100%',
    maxWidth: 480,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    paddingVertical: E.m,
    paddingHorizontal: E.l,
    backgroundColor: c.action,
    borderRadius: R.panneau,
  },
}));
