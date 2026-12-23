import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Camera from 'lucide-react-native/icons/camera';
import Car from 'lucide-react-native/icons/car';
import ChartColumn from 'lucide-react-native/icons/chart-column';
import KeyRound from 'lucide-react-native/icons/key-round';
import Pencil from 'lucide-react-native/icons/pencil';
import Server from 'lucide-react-native/icons/server';
import Star from 'lucide-react-native/icons/star';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import type { MonProfil } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { ChoixApparence, LigneDeconnexion } from '@/composants/Compte';
import { Ecran } from '@/composants/Ecran';
import { NoteMoyenne } from '@/composants/Etoiles';
import { attendreFermeture, Feuille } from '@/composants/Feuille';
import { LigneMenu, Liste } from '@/composants/Liste';
import { useMessages } from '@/composants/Messages';
import { useMonProfil, useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, useCouleurs } from '@/theme/Theme';

export default function Profil() {
  const routeur = useRouter();
  const moi = useMonProfil();
  const { adresse } = useSession();

  return (
    <Ecran titre="Profil" grandTitre>
      <Identite />

      <Liste>
        <LigneMenu icone={ChartColumn} titre="Mon impact" onPress={() => routeur.push('/impact')} />
        <LigneMenu icone={Star} titre="Mes avis" onPress={() => routeur.push(`/utilisateur/${moi.id}`)} />
        <LigneMenu icone={Car} titre="Mes voitures" onPress={() => routeur.push('/voitures')} />
        <LigneMenu icone={BellRing} titre="Mes alertes" onPress={() => routeur.push('/alertes')} />
      </Liste>

      <ChoixApparence />

      <Liste>
        <LigneMenu icone={Pencil} titre="Modifier mon profil" onPress={() => routeur.push('/reglages/profil')} />
        <LigneMenu icone={KeyRound} titre="Changer le mot de passe" onPress={() => routeur.push('/reglages/mot-de-passe')} />
        <LigneMenu icone={Server} titre="Adresse du serveur" aide={adresse} onPress={() => routeur.push('/serveur')} />
        <LigneDeconnexion />
      </Liste>
    </Ecran>
  );
}

function Identite() {
  const c = useCouleurs();
  const styles = useStyles();
  const moi = useMonProfil();
  const { mettreAJourProfil } = useSession();
  const { annoncer, annoncerErreur } = useMessages();
  const [choixPhoto, setChoixPhoto] = useState(false);
  const [occupe, setOccupe] = useState(false);

  const changerPhoto = async () => {
    if (choixPhoto) {
      setChoixPhoto(false);
      await attendreFermeture();
    }
    const choix = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true, // l'utilisateur recadre lui-même sa photo en carré
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    const image = choix.assets?.[0]?.base64;
    if (choix.canceled || !image) return;
    setOccupe(true);
    try {
      mettreAJourProfil(await api.post<MonProfil>('/profil/photo', { image }));
      annoncer({ titre: 'Photo enregistrée' });
    } catch (erreur) {
      annoncerErreur(erreur);
    }
    setOccupe(false);
  };

  const enleverPhoto = async () => {
    setChoixPhoto(false);
    try {
      mettreAJourProfil(await api.delete<MonProfil>('/profil/photo'));
    } catch (erreur) {
      annoncerErreur(erreur);
    }
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.l }}>
      <Appui
        onPress={() => (moi.photoUrl ? setChoixPhoto(true) : void changerPhoto())}
        disabled={occupe}
        accessibilityLabel="Changer ma photo"
        style={occupe && { opacity: 0.5 }}
      >
        <Avatar prenom={moi.prenom} photoUrl={moi.photoUrl} taille={76} />
        <View style={styles.camera}>
          <Camera size={15} color={c.surAction} />
        </View>
      </Appui>
      <View style={{ flex: 1, gap: 2 }}>
        <Texte v="grand" numberOfLines={1} adjustsFontSizeToFit>
          {moi.prenom} {moi.nom}
        </Texte>
        <Texte v="note" c="texteDoux">
          {moi.etablissement?.nom ?? moi.email}
        </Texte>
        <NoteMoyenne valeur={moi.noteMoyenne} nbAvis={moi.nbAvis} />
      </View>

      <Feuille visible={choixPhoto} onFermer={() => setChoixPhoto(false)} titre="Ma photo">
        <View style={{ gap: E.s }}>
          <Bouton titre="Choisir une autre photo" onPress={() => void changerPhoto()} />
          <Bouton titre="Enlever la photo" genre="danger" onPress={() => void enleverPhoto()} />
        </View>
      </Feuille>
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.action,
    borderWidth: 2,
    borderColor: c.fond,
  },
}));
