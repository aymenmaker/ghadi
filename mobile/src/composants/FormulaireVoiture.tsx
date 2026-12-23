import { useState } from 'react';
import { View } from 'react-native';
import { api, ErreurApi } from '@/api/client';
import { useAction } from '@/api/requetes';
import type { Vehicule } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { vibrer } from '@/utiles/vibrer';
import { Bouton } from './Bouton';
import { Champ } from './Champ';
import { Compteur } from './Choix';
import { Feuille } from './Feuille';

interface Props {
  visible: boolean;
  /** La voiture à modifier, ou rien pour en ajouter une. */
  voiture?: Vehicule;
  onFermer: () => void;
  onEnregistree?: (voiture: Vehicule) => void;
}

export function FormulaireVoiture(props: Props) {
  return (
    <Feuille visible={props.visible} onFermer={props.onFermer} titre={props.voiture ? 'Modifier la voiture' : 'Ajouter ma voiture'}>
      {/* « key » : le formulaire repart de zéro à chaque voiture. */}
      <Formulaire key={props.voiture?.id ?? 'nouvelle'} {...props} />
    </Feuille>
  );
}

function Formulaire({ voiture, onFermer, onEnregistree }: Props) {
  const [valeurs, setValeurs] = useState({
    marque: voiture?.marque ?? '',
    modele: voiture?.modele ?? '',
    couleur: voiture?.couleur ?? '',
    immatriculation: voiture?.immatriculation ?? '',
    nbPlaces: voiture?.nbPlaces ?? 4,
  });
  const enregistrement = useAction(
    () =>
      voiture ? api.patch<Vehicule>(`/vehicules/${voiture.id}`, valeurs) : api.post<Vehicule>('/vehicules', valeurs),
    ['vehicules'],
  );
  const erreur = enregistrement.error;
  const champs = erreur instanceof ErreurApi ? erreur.champs : {};
  const changer = (nom: keyof typeof valeurs) => (valeur: string) => setValeurs((v) => ({ ...v, [nom]: valeur }));

  const enregistrer = () =>
    enregistrement.mutate(undefined, {
      onSuccess: (resultat) => {
        vibrer.succes();
        onFermer();
        onEnregistree?.(resultat);
      },
      onError: () => vibrer.erreur(),
    });

  return (
    <View style={{ gap: E.l }}>
      <Champ etiquette="Marque" value={valeurs.marque} onChangeText={changer('marque')} erreur={champs.marque} placeholder="Dacia" />
      <Champ etiquette="Modèle" value={valeurs.modele} onChangeText={changer('modele')} erreur={champs.modele} placeholder="Logan" />
      <Champ etiquette="Couleur" value={valeurs.couleur} onChangeText={changer('couleur')} erreur={champs.couleur} placeholder="Grise" />
      <Champ
        etiquette="Immatriculation"
        value={valeurs.immatriculation}
        onChangeText={changer('immatriculation')}
        erreur={champs.immatriculation}
        aide="Écris la lettre arabe en lettre latine : 12345-A-6. Seuls tes passagers confirmés la voient."
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Texte>Places pour les passagers</Texte>
          <Texte v="note" c="texteDoux">
            Sans compter le conducteur
          </Texte>
        </View>
        <Compteur
          etiquette="Places pour les passagers"
          valeur={valeurs.nbPlaces}
          onChange={(nbPlaces) => setValeurs((v) => ({ ...v, nbPlaces }))}
          min={1}
          max={8}
        />
      </View>
      {erreur && Object.keys(champs).length === 0 && (
        <Texte v="note" c="danger">
          {erreur.message}
        </Texte>
      )}
      <Bouton titre="Enregistrer la voiture" onPress={enregistrer} occupe={enregistrement.isPending} />
    </View>
  );
}
