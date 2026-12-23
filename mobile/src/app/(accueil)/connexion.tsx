import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { ErreurApi, estHorsLigne } from '@/api/client';
import { Bouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { Puce } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { vibrer } from '@/utiles/vibrer';

/** Pour la présentation du projet. Ces boutons n'existent pas dans l'application finale (__DEV__). */
const COMPTES_DEMO = [
  { titre: 'Yassine, conducteur', email: 'yassine@ghadi.test' },
  { titre: 'Salma, passagère', email: 'salma@ghadi.test' },
  { titre: 'Administrateur', email: 'admin@ghadi.test' },
];

export default function Connexion() {
  const routeur = useRouter();
  const { connecter } = useSession();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<unknown>(null);
  const [occupe, setOccupe] = useState(false);
  const champMotDePasse = useRef<TextInputInstance>(null);

  const envoyer = async (adresse = email, secret = motDePasse) => {
    setOccupe(true);
    setErreur(null);
    try {
      await connecter(adresse, secret);
    } catch (e) {
      vibrer.erreur();
      setErreur(e);
      setOccupe(false);
    }
  };

  const champs = erreur instanceof ErreurApi ? erreur.champs : {};

  return (
    <Ecran titre="Se connecter" retour="fleche">
      <View style={{ gap: E.l }}>
        <Champ
          etiquette="Adresse e-mail"
          value={email}
          onChangeText={setEmail}
          erreur={champs.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => champMotDePasse.current?.focus()}
        />
        <Champ
          ref={champMotDePasse}
          etiquette="Mot de passe"
          value={motDePasse}
          onChangeText={setMotDePasse}
          erreur={champs.motDePasse}
          secret
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => void envoyer()}
        />
        {erreur instanceof Error && Object.keys(champs).length === 0 && (
          <Texte v="note" c="danger" accessibilityLiveRegion="polite">
            {erreur.message}
          </Texte>
        )}
        <Bouton titre="Se connecter" onPress={() => void envoyer()} occupe={occupe} />
        {estHorsLigne(erreur) && (
          <Bouton titre="Changer l’adresse du serveur" genre="contour" onPress={() => routeur.push('/serveur')} />
        )}
        <Bouton titre="Créer un compte" genre="discret" onPress={() => routeur.replace('/inscription')} />
      </View>

      {__DEV__ && (
        <View style={{ gap: E.s, marginTop: 'auto' }}>
          <Texte v="note" c="texteDoux">
            Comptes de démonstration
          </Texte>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.s }}>
            {COMPTES_DEMO.map((compte) => (
              <Puce
                key={compte.email}
                titre={compte.titre}
                actif={false}
                onPress={() => void envoyer(compte.email, 'Ghadi2026!')}
              />
            ))}
          </View>
        </View>
      )}
    </Ecran>
  );
}
