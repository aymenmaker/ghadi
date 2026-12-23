import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { estHorsLigne } from '@/api/client';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { Borne } from './Borne';
import { Bouton } from './Bouton';
import { RouteQuiDefile } from './Route';

const CENTRE = { flex: 1, alignItems: 'center', justifyContent: 'center', padding: E.xl, gap: E.m } as const;

export function Chargement() {
  return (
    <View style={[CENTRE, { minHeight: 220 }]}>
      <RouteQuiDefile />
    </View>
  );
}

interface PropsVide {
  titre: string;
  texte: string;
  action?: { titre: string; onPress: () => void };
}

/** Un écran vide explique quoi faire ensuite. */
export function EtatVide({ titre, texte, action }: PropsVide) {
  const c = useCouleurs();
  return (
    <View style={[CENTRE, { minHeight: 260 }]}>
      <Borne couleur={c.balise} taille={56} />
      <View style={{ gap: E.xs, maxWidth: 300 }}>
        <Texte v="titre" centre>
          {titre}
        </Texte>
        <Texte c="texteDoux" centre>
          {texte}
        </Texte>
      </View>
      {action && <Bouton titre={action.titre} onPress={action.onPress} genre="contour" petit />}
    </View>
  );
}

/** L'erreur dit ce qui s'est passé et comment la réparer. */
export function EtatErreur({ erreur, onReessayer }: { erreur: unknown; onReessayer: () => void }) {
  const routeur = useRouter();
  const horsLigne = estHorsLigne(erreur);
  return (
    <View style={[CENTRE, { minHeight: 260 }]}>
      <View style={{ gap: E.xs, maxWidth: 320 }}>
        <Texte v="titre" centre>
          {horsLigne ? 'Le serveur ne répond pas' : 'Chargement impossible'}
        </Texte>
        <Texte c="texteDoux" centre>
          {horsLigne
            ? 'Vérifie que le backend est lancé et que le téléphone est sur le même Wi-Fi que l’ordinateur.'
            : erreur instanceof Error
              ? erreur.message
              : 'Une erreur est arrivée.'}
        </Texte>
      </View>
      <Bouton titre="Réessayer" onPress={onReessayer} petit />
      {horsLigne && <Bouton titre="Changer l’adresse du serveur" onPress={() => routeur.push('/serveur')} genre="discret" petit />}
    </View>
  );
}
