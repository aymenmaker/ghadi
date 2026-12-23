import Car from 'lucide-react-native/icons/car';
import Pencil from 'lucide-react-native/icons/pencil';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useVehicules } from '@/api/requetes';
import type { Vehicule } from '@/api/types';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { FormulaireVoiture } from '@/composants/FormulaireVoiture';
import { useMessages } from '@/composants/Messages';
import { Cadre } from '@/composants/Section';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { pluriel } from '@/utiles/texte';

export default function Voitures() {
  const c = useCouleurs();
  const requete = useVehicules();
  const { confirmer, annoncer, annoncerErreur } = useMessages();
  const [formulaire, setFormulaire] = useState<{ ouvert: boolean; voiture?: Vehicule }>({ ouvert: false });
  const suppression = useAction((id: number) => api.delete(`/vehicules/${id}`), ['vehicules']);

  const supprimer = async (voiture: Vehicule) => {
    const oui = await confirmer({
      titre: `Supprimer la ${voiture.marque} ${voiture.modele} ?`,
      texte: 'Tes anciens trajets restent dans ton historique.',
      action: 'Supprimer la voiture',
      dangereuse: true,
    });
    if (oui) {
      suppression.mutate(voiture.id, {
        onSuccess: () => annoncer({ titre: 'Voiture supprimée' }),
        onError: annoncerErreur,
      });
    }
  };

  return (
    <Ecran
      titre="Mes voitures"
      retour="fleche"
      pied={
        !!requete.data?.length && (
          <Bouton titre="Ajouter une voiture" icone={Plus} onPress={() => setFormulaire({ ouvert: true })} />
        )
      }
    >
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : requete.data.length === 0 ? (
        <EtatVide
          titre="Aucune voiture"
          texte="Ajoute ta voiture pour proposer des places aux autres étudiants."
          action={{ titre: 'Ajouter ma voiture', onPress: () => setFormulaire({ ouvert: true }) }}
        />
      ) : (
        requete.data.map((voiture) => (
          <Cadre key={voiture.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}>
              <Car size={28} color={c.texte} />
              <View style={{ flex: 1 }}>
                <Texte v="corpsFort">
                  {voiture.marque} {voiture.modele}
                </Texte>
                <Texte v="note" c="texteDoux">
                  {voiture.couleur}, {pluriel(voiture.nbPlaces, 'place')}
                </Texte>
              </View>
              <Texte v="petit">{voiture.immatriculation}</Texte>
            </View>
            <View style={{ flexDirection: 'row', gap: E.s }}>
              <Bouton
                titre="Modifier"
                genre="contour"
                petit
                icone={Pencil}
                onPress={() => setFormulaire({ ouvert: true, voiture })}
                style={{ flex: 1 }}
              />
              <Bouton
                titre="Supprimer"
                genre="danger"
                petit
                icone={Trash2}
                onPress={() => void supprimer(voiture)}
                style={{ flex: 1 }}
              />
            </View>
          </Cadre>
        ))
      )}
      <FormulaireVoiture
        visible={formulaire.ouvert}
        voiture={formulaire.voiture}
        onFermer={() => setFormulaire((f) => ({ ...f, ouvert: false }))}
        onEnregistree={() => annoncer({ titre: 'Voiture enregistrée' })}
      />
    </Ecran>
  );
}
