import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useAvisADonner } from '@/api/requetes';
import type { AvisADonner } from '@/api/types';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { Etoiles } from '@/composants/Etoiles';
import { useMessages } from '@/composants/Messages';
import { Cadre } from '@/composants/Section';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { useTemps } from '@/utiles/horloge';
import { vibrer } from '@/utiles/vibrer';

const MOTS = ['', 'Très mauvais', 'Pas terrible', 'Correct', 'Bien', 'Excellent'];

export default function Avis() {
  const routeur = useRouter();
  const requete = useAvisADonner();
  return (
    <Ecran titre="Donner une note" retour="fleche">
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : requete.data.length === 0 ? (
        <EtatVide
          titre="Tout est noté"
          texte="Après un voyage, tu peux noter les personnes de la voiture ici."
          action={{ titre: 'Voir mes trajets', onPress: () => routeur.push('/trajets') }}
        />
      ) : (
        requete.data.map((avis) => <FicheAvis key={`${avis.trajetId}-${avis.personne.id}`} avis={avis} />)
      )}
    </Ecran>
  );
}

function FicheAvis({ avis }: { avis: AvisADonner }) {
  const { jourEnClair } = useTemps();
  const { annoncer, annoncerErreur } = useMessages();
  const { personne } = avis;
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const envoi = useAction(
    () => api.post('/avis', { trajetId: avis.trajetId, destinataireId: personne.id, note, commentaire }),
    ['avis', 'utilisateurs', 'reservations'],
  );

  return (
    <Cadre>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}>
        <Avatar prenom={personne.prenom} photoUrl={personne.photoUrl} taille={52} />
        <View style={{ flex: 1 }}>
          <Texte v="corpsFort">{personne.nom}</Texte>
          <Texte v="note" c="texteDoux">
            {personne.estConducteur ? 'Au volant' : 'À bord'}, {avis.ligne}, {jourEnClair(avis.departPrevu).toLowerCase()}
          </Texte>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}>
        <Etoiles valeur={note} onChange={setNote} taille={32} />
        <Texte v="note" c="texteDoux" style={{ flex: 1 }}>
          {MOTS[note]}
        </Texte>
      </View>
      {/* Le commentaire apparaît seulement après la note : l'écran reste court. */}
      {note > 0 && (
        <>
          <Champ
            etiquette="Un commentaire (facultatif)"
            value={commentaire}
            onChangeText={setCommentaire}
            placeholder={personne.estConducteur ? 'Ponctuel, conduite calme…' : 'À l’heure, sympa…'}
            maxLength={400}
            multiline
          />
          <Bouton
            titre="Envoyer mon avis"
            petit
            occupe={envoi.isPending}
            onPress={() =>
              envoi.mutate(undefined, {
                onSuccess: () => {
                  vibrer.succes();
                  annoncer({ titre: `Merci ! ${personne.prenom} a reçu ton avis.` });
                },
                onError: annoncerErreur,
              })
            }
          />
        </>
      )}
    </Cadre>
  );
}
