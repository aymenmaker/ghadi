import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Panneau } from '@/composants/Panneau';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';

/** Un vrai panneau de sortie de Casablanca : quatre directions, avec les kilomètres. */
const DIRECTIONS = [
  { nom: 'Berrechid', nomAr: 'برشيد', couleur: '#12908A', km: 38 },
  { nom: 'Rabat', nomAr: 'الرباط', couleur: '#1F5FBF', km: 88 },
  { nom: 'Marrakech', nomAr: 'مراكش', couleur: '#C98A3D', km: 241 },
  { nom: 'Agadir', nomAr: 'أكادير', couleur: '#EE7A1A', km: 489 },
];

export default function Bienvenue() {
  const routeur = useRouter();
  const etroit = useWindowDimensions().width < 350;
  return (
    <Ecran
      contenu={styles.contenu}
      pied={
        <>
          <Bouton titre="Créer un compte" onPress={() => routeur.push('/inscription')} />
          <Bouton titre="J’ai déjà un compte" genre="discret" onPress={() => routeur.push('/connexion')} />
        </>
      }
    >
      <View style={styles.nom}>
        <Texte style={[styles.question, etroit && { fontSize: 54 }]} maxFontSizeMultiplier={1}>
          Ghadi ?
        </Texte>
        <Texte
          v="arabe"
          style={[styles.questionArabe, etroit && { fontSize: 36 }]}
          accessibilityLanguage="ar"
          maxFontSizeMultiplier={1}
        >
          غادي ؟
        </Texte>
      </View>

      <View style={{ gap: 3 }}>
        {DIRECTIONS.map(({ km, ...ville }, i) => (
          <Panneau
            key={ville.nom}
            ville={ville}
            km={km}
            place={i === 0 ? 'haut' : i === DIRECTIONS.length - 1 ? 'bas' : 'milieu'}
            hauteur={72}
          />
        ))}
      </View>

      <Texte v="titre" style={{ maxWidth: 320 }}>
        Trouve une place dans la voiture d’un étudiant, ou remplis la tienne.
      </Texte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: { justifyContent: 'center', gap: E.xl, paddingVertical: E.xl },
  nom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  question: { fontFamily: 'BarlowCondensed_700Bold', fontSize: 68, lineHeight: 74 },
  questionArabe: { fontSize: 44, lineHeight: 76 },
});
