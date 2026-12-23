import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, ErreurApi } from '@/api/client';
import { useAction, useTrajet } from '@/api/requetes';
import type { TrajetDetail } from '@/api/types';
import { Bouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { Compteur } from '@/composants/Choix';
import { ChoixPreferences } from '@/composants/ChoixPreferences';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { useMessages } from '@/composants/Messages';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { useRetour } from '@/utiles/retour';

export default function ModifierTrajet() {
  const requete = useTrajet(Number(useLocalSearchParams<{ id: string }>().id));
  if (requete.data) return <Formulaire trajet={requete.data} />;
  return (
    <Ecran titre="Modifier le trajet" retour="croix">
      {requete.isError ? <EtatErreur erreur={requete.error} onReessayer={requete.refetch} /> : <Chargement />}
    </Ecran>
  );
}

function Formulaire({ trajet }: { trajet: TrajetDetail }) {
  const revenir = useRetour();
  const { annoncer } = useMessages();
  const [lieuRdv, setLieuRdv] = useState(trajet.lieuRdv);
  const [lieuDepose, setLieuDepose] = useState(trajet.lieuDepose);
  const [commentaire, setCommentaire] = useState(trajet.commentaire ?? '');
  const [placesTotal, setPlacesTotal] = useState(trajet.placesTotal);
  const [preferences, setPreferences] = useState(trajet.preferences);

  const modification = useAction(
    () => api.patch(`/trajets/${trajet.id}`, { lieuRdv, lieuDepose, commentaire, placesTotal, ...preferences }),
    ['trajets', 'reservations'],
  );
  const erreur = modification.error;
  const champs = erreur instanceof ErreurApi ? erreur.champs : {};

  return (
    <Ecran
      titre="Modifier le trajet"
      retour="croix"
      pied={
        <>
          {erreur && (
            <Texte v="note" c="danger">
              {erreur.message}
            </Texte>
          )}
          <Bouton
            titre="Enregistrer"
            occupe={modification.isPending}
            onPress={() =>
              modification.mutate(undefined, {
                onSuccess: () => {
                  annoncer({ titre: 'Trajet enregistré' });
                  revenir();
                },
              })
            }
          />
        </>
      }
    >
      <View style={{ gap: E.l }}>
        <Champ
          etiquette={`Rendez-vous à ${trajet.depart.nom}`}
          value={lieuRdv}
          onChangeText={setLieuRdv}
          erreur={champs.lieuRdv}
          aide="Si tu changes ce lieu, tes passagers reçoivent une notification."
          maxLength={120}
        />
        <Champ
          etiquette={`Arrivée à ${trajet.arrivee.nom}`}
          value={lieuDepose}
          onChangeText={setLieuDepose}
          erreur={champs.lieuDepose}
          maxLength={120}
        />
        <Champ etiquette="Message pour les passagers" value={commentaire} onChangeText={setCommentaire} maxLength={280} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Texte style={{ flex: 1 }}>Places proposées</Texte>
          <Compteur etiquette="Places proposées" valeur={placesTotal} onChange={setPlacesTotal} min={1} max={8} />
        </View>
      </View>
      <ChoixPreferences valeur={preferences} onChange={setPreferences} />
      <Texte v="note" c="texteDoux">
        La route, l’heure et le prix ne changent plus après la publication. Pour les changer, annule ce trajet et publie-en un
        autre.
      </Texte>
    </Ecran>
  );
}
