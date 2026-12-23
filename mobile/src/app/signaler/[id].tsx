import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, ErreurApi } from '@/api/client';
import { useAction } from '@/api/requetes';
import type { MotifSignalement } from '@/api/types';
import { Bouton } from '@/composants/Bouton';
import { CadreChamp, Champ } from '@/composants/Champ';
import { Puce } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { useMessages } from '@/composants/Messages';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { MOTIFS } from '@/utiles/motifs';
import { useRetour } from '@/utiles/retour';

export default function Signaler() {
  const revenir = useRetour();
  const { id, prenom } = useLocalSearchParams<{ id: string; prenom?: string }>();
  const { annoncer } = useMessages();
  const [motif, setMotif] = useState<MotifSignalement | null>(null);
  const [description, setDescription] = useState('');
  const envoi = useAction(() => api.post('/signalements', { cibleId: Number(id), motif, description }), []);
  const champs = envoi.error instanceof ErreurApi ? envoi.error.champs : {};

  return (
    <Ecran titre={`Signaler ${prenom ?? 'cette personne'}`} retour="croix">
      <Texte c="texteDoux">
        L’administrateur lit chaque signalement. {prenom ?? 'La personne'} ne saura pas que c’est toi.
      </Texte>
      <View style={{ gap: E.l }}>
        <CadreChamp etiquette="Quel est le problème ?" erreur={champs.motif}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.s }}>
            {(Object.keys(MOTIFS) as MotifSignalement[]).map((cle) => (
              <Puce key={cle} titre={MOTIFS[cle]} actif={motif === cle} onPress={() => setMotif(cle)} />
            ))}
          </View>
        </CadreChamp>
        <Champ
          etiquette="Que s’est-il passé ?"
          value={description}
          onChangeText={setDescription}
          erreur={champs.description}
          maxLength={500}
          multiline
        />
        <Bouton
          titre="Envoyer le signalement"
          occupe={envoi.isPending}
          onPress={() =>
            envoi.mutate(undefined, {
              onSuccess: () => {
                annoncer({ titre: 'Signalement envoyé', corps: 'Merci, un administrateur va le lire.' });
                revenir();
              },
            })
          }
        />
      </View>
    </Ecran>
  );
}
