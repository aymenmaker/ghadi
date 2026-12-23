import LogOut from 'lucide-react-native/icons/log-out';
import { useSession } from '@/session/Session';
import { useTheme } from '@/theme/Theme';
import { Onglets } from './Choix';
import { LigneMenu } from './Liste';
import { useMessages } from './Messages';
import { Section } from './Section';

/** Les réglages communs aux étudiants et à l'administrateur. */

export function ChoixApparence() {
  const { apparence, changerApparence } = useTheme();
  return (
    <Section titre="Apparence">
      <Onglets
        options={[
          { valeur: 'auto', titre: 'Automatique' },
          { valeur: 'jour', titre: 'Jour' },
          { valeur: 'nuit', titre: 'Nuit' },
        ]}
        valeur={apparence}
        onChange={changerApparence}
      />
    </Section>
  );
}

export function LigneDeconnexion() {
  const { deconnecter } = useSession();
  const { confirmer } = useMessages();

  const quitter = async () => {
    const oui = await confirmer({
      titre: 'Se déconnecter ?',
      texte: 'Tu devras écrire ton mot de passe pour revenir.',
      action: 'Se déconnecter',
      refuser: 'Rester',
    });
    if (oui) await deconnecter();
  };

  return <LigneMenu icone={LogOut} titre="Se déconnecter" fleche={false} onPress={() => void quitter()} />;
}
