import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { useState } from 'react';
import { View } from 'react-native';
import { api, ErreurApi } from '@/api/client';
import type { MonProfil } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Bouton } from '@/composants/Bouton';
import { CadreChamp, Champ } from '@/composants/Champ';
import { Ecran } from '@/composants/Ecran';
import { useMessages } from '@/composants/Messages';
import { SelecteurEtablissement } from '@/composants/SelecteurListe';
import { useMonProfil, useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { useRetour } from '@/utiles/retour';
import { telephone } from '@/utiles/texte';

export default function ModifierProfil() {
  const revenir = useRetour();
  const c = useCouleurs();
  const styles = useStyles();
  const moi = useMonProfil();
  const { mettreAJourProfil } = useSession();
  const { annoncer } = useMessages();
  const [valeurs, setValeurs] = useState({
    prenom: moi.prenom,
    nom: moi.nom,
    telephone: telephone(moi.telephone),
    bio: moi.bio ?? '',
  });
  const [ecole, setEcole] = useState(moi.etablissement);
  const [listeOuverte, setListeOuverte] = useState(false);
  const [erreur, setErreur] = useState<unknown>(null);
  const [occupe, setOccupe] = useState(false);
  const champs = erreur instanceof ErreurApi ? erreur.champs : {};
  const changer = (nom: keyof typeof valeurs) => (valeur: string) => setValeurs((v) => ({ ...v, [nom]: valeur }));

  const enregistrer = async () => {
    setOccupe(true);
    setErreur(null);
    try {
      mettreAJourProfil(await api.patch<MonProfil>('/profil', { ...valeurs, etablissementId: ecole?.id }));
      annoncer({ titre: 'Profil enregistré' });
      revenir();
    } catch (e) {
      setErreur(e);
      setOccupe(false);
    }
  };

  return (
    <Ecran
      titre="Modifier mon profil"
      retour="fleche"
      pied={
        <>
          {erreur instanceof Error && (
            <Texte v="note" c="danger">
              {erreur.message}
            </Texte>
          )}
          <Bouton titre="Enregistrer" onPress={() => void enregistrer()} occupe={occupe} />
        </>
      }
    >
      <View style={{ gap: E.l }}>
        <Champ etiquette="Prénom" value={valeurs.prenom} onChangeText={changer('prenom')} erreur={champs.prenom} />
        <Champ etiquette="Nom" value={valeurs.nom} onChangeText={changer('nom')} erreur={champs.nom} />
        <Champ
          etiquette="Téléphone"
          value={valeurs.telephone}
          onChangeText={changer('telephone')}
          erreur={champs.telephone}
          keyboardType="phone-pad"
        />
        <CadreChamp etiquette="Établissement" erreur={champs.etablissementId}>
          <Appui onPress={() => setListeOuverte(true)} accessibilityLabel="Changer d’établissement" style={styles.liste}>
            <Texte style={{ flex: 1 }}>{ecole?.nom ?? 'Choisir dans la liste'}</Texte>
            <ChevronDown size={20} color={c.texteDoux} />
          </Appui>
        </CadreChamp>
        <Champ
          etiquette="À propos de moi"
          value={valeurs.bio}
          onChangeText={changer('bio')}
          erreur={champs.bio}
          aide="Les autres étudiants lisent ce texte avant de voyager avec toi."
          maxLength={280}
          multiline
        />
      </View>
      <SelecteurEtablissement
        visible={listeOuverte}
        titre="Ton établissement"
        onFermer={() => setListeOuverte(false)}
        onChoisir={(choix) => {
          setEcole(choix);
          setListeOuverte(false);
        }}
      />
    </Ecran>
  );
}

const useStyles = creerStyles((c) => ({
  liste: {
    minHeight: 52,
    paddingHorizontal: E.m + 2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.ligne,
    borderRadius: R.panneau,
  },
}));
