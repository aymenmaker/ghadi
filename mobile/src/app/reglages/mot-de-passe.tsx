import { useState } from 'react';
import { View } from 'react-native';
import { ErreurApi } from '@/api/client';
import { Bouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { Ecran } from '@/composants/Ecran';
import { useMessages } from '@/composants/Messages';
import { useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { useRetour } from '@/utiles/retour';

export default function ChangerMotDePasse() {
  const revenir = useRetour();
  const { changerMotDePasse } = useSession();
  const { annoncer } = useMessages();
  const [ancien, setAncien] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [erreur, setErreur] = useState<unknown>(null);
  const [occupe, setOccupe] = useState(false);
  const champs = erreur instanceof ErreurApi ? erreur.champs : {};

  const enregistrer = async () => {
    setOccupe(true);
    setErreur(null);
    try {
      await changerMotDePasse(ancien, nouveau);
      annoncer({ titre: 'Mot de passe changé', corps: 'Tes autres appareils sont déconnectés.' });
      revenir();
    } catch (e) {
      setErreur(e);
      setOccupe(false);
    }
  };

  return (
    <Ecran titre="Changer le mot de passe" retour="fleche">
      <View style={{ gap: E.l }}>
        <Champ
          etiquette="Mot de passe actuel"
          value={ancien}
          onChangeText={setAncien}
          erreur={champs.ancien}
          secret
          autoComplete="current-password"
        />
        <Champ
          etiquette="Nouveau mot de passe"
          value={nouveau}
          onChangeText={setNouveau}
          erreur={champs.nouveau}
          aide="8 caractères au minimum, avec au moins un chiffre."
          secret
          autoComplete="new-password"
        />
        {erreur instanceof Error && Object.keys(champs).length === 0 && (
          <Texte v="note" c="danger">
            {erreur.message}
          </Texte>
        )}
        <Bouton
          titre="Changer le mot de passe"
          onPress={() => void enregistrer()}
          occupe={occupe}
          desactive={!ancien || !nouveau}
        />
      </View>
    </Ecran>
  );
}
