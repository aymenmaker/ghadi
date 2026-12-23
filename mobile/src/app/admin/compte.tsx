import { useRouter } from 'expo-router';
import KeyRound from 'lucide-react-native/icons/key-round';
import Server from 'lucide-react-native/icons/server';
import { View } from 'react-native';
import { ChoixApparence, LigneDeconnexion } from '@/composants/Compte';
import { Ecran } from '@/composants/Ecran';
import { LigneMenu, Liste } from '@/composants/Liste';
import { useMonProfil, useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';

export default function Compte() {
  const routeur = useRouter();
  const moi = useMonProfil();
  const { adresse } = useSession();

  return (
    <Ecran titre="Compte" grandTitre contenu={{ paddingTop: E.xl, width: '100%', maxWidth: 640 }}>
      <View>
        <Texte v="grand">
          {moi.prenom} {moi.nom}
        </Texte>
        <Texte c="texteDoux">{moi.email}</Texte>
      </View>
      <ChoixApparence />
      <Liste>
        <LigneMenu icone={KeyRound} titre="Changer le mot de passe" onPress={() => routeur.push('/reglages/mot-de-passe')} />
        <LigneMenu icone={Server} titre="Adresse du serveur" aide={adresse} onPress={() => routeur.push('/serveur')} />
        <LigneDeconnexion />
      </Liste>
    </Ecran>
  );
}
