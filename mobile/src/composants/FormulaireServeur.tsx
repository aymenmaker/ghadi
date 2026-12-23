import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { adresseDevinee, changerAdresse, lireAdresse, normaliserAdresse, testerAdresse } from '@/api/adresse';
import { useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { Bouton } from './Bouton';
import { Champ } from './Champ';
import { useMessages } from './Messages';

interface Props {
  genre?: 'plein' | 'contour';
  onReussite?: () => void;
}

/** Réparer la connexion sans toucher au code : utile quand on change de Wi-Fi. */
export function FormulaireServeur({ genre = 'plein', onReussite }: Props) {
  const cache = useQueryClient();
  const { annoncer } = useMessages();
  const { reessayer } = useSession();
  const [adresse, setAdresse] = useState(lireAdresse);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);

  const enregistrer = async (saisie: string) => {
    const url = normaliserAdresse(saisie);
    setAdresse(url);
    setErreur('');
    setOccupe(true);
    const repond = await testerAdresse(url);
    setOccupe(false);
    if (!repond) {
      return setErreur(
        'Aucun serveur Ghadi ne répond à cette adresse. Vérifie que le backend est lancé et que le pare-feu Windows autorise Node.js.',
      );
    }
    await changerAdresse(url === adresseDevinee ? null : url);
    await reessayer();
    void cache.invalidateQueries();
    annoncer({ titre: 'Connexion au serveur réussie' });
    onReussite?.();
  };

  return (
    <View style={{ gap: E.l }}>
      <Texte c="texteDoux">
        Le téléphone et l’ordinateur doivent être sur le même Wi-Fi. L’adresse s’affiche dans la fenêtre du backend, à la
        ligne « Sur le téléphone ».
      </Texte>
      <Champ
        etiquette="Adresse"
        value={adresse}
        onChangeText={setAdresse}
        erreur={erreur}
        aide="Exemple : 192.168.1.20"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <Bouton titre="Tester et enregistrer" genre={genre} onPress={() => void enregistrer(adresse)} occupe={occupe} />
      {adresse !== adresseDevinee && (
        <Bouton titre="Revenir à l’adresse automatique" genre="discret" onPress={() => void enregistrer(adresseDevinee)} />
      )}
    </View>
  );
}
