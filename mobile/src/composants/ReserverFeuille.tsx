import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useAction } from '@/api/requetes';
import type { StatutReservation, TrajetDetail } from '@/api/types';
import { Bouton } from '@/composants/Bouton';
import { CadreChamp, Champ } from '@/composants/Champ';
import { Compteur, Puce } from '@/composants/Choix';
import { Feuille } from '@/composants/Feuille';
import { useMessages } from '@/composants/Messages';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { prixSegment } from '@/utiles/prix';
import { placesLibresSur } from '@/utiles/sieges';
import { pluriel } from '@/utiles/texte';
import { vibrer } from '@/utiles/vibrer';

interface Props {
  trajet: TrajetDetail;
  montee: number;
  descente: number;
  onSegment: (montee: number, descente: number) => void;
  placesVoulues: number;
  visible: boolean;
  onFermer: () => void;
}

export function ReserverFeuille({ trajet, montee, descente, onSegment, placesVoulues, visible, onFermer }: Props) {
  const routeur = useRouter();
  const { annoncer } = useMessages();
  const [places, setPlaces] = useState(placesVoulues);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  const arrets = trajet.etapes.filter((etape) => etape.arret);
  const libres = placesLibresSur(trajet.etapes, montee, descente);
  const nbPlaces = Math.min(places, Math.max(1, libres));
  const km = trajet.etapes[descente].km - trajet.etapes[montee].km;
  const prix = prixSegment(trajet.prix, km, trajet.distanceKm);
  const immediate = trajet.preferences.reservationAuto;

  const reservation = useAction(
    () =>
      api.post<{ id: number; statut: StatutReservation }>('/reservations', {
        trajetId: trajet.id,
        etapeMontee: montee,
        etapeDescente: descente,
        nbPlaces,
        message,
      }),
    ['trajets', 'reservations', 'discussions'],
  );

  const reserver = () => {
    setErreur('');
    reservation.mutate(undefined, {
      onSuccess: ({ id, statut }) => {
        vibrer.succes();
        onFermer();
        if (statut === 'confirmee') routeur.push(`/billet/${id}`);
        else {
          annoncer({
            titre: 'Demande envoyée',
            corps: `${trajet.conducteur.prenom} va te répondre. Tu recevras une notification.`,
          });
        }
      },
      onError: (e) => {
        vibrer.erreur();
        setErreur(e.message);
      },
    });
  };

  return (
    <Feuille visible={visible} onFermer={onFermer} titre="Réserver">
      {arrets.length > 2 && (
        <>
          <CadreChamp etiquette="Je monte à">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.s }}>
              {arrets.slice(0, -1).map((etape) => (
                <Puce
                  key={etape.ordre}
                  titre={`${etape.ville.nom} ${heure(etape.heure)}`}
                  actif={etape.ordre === montee}
                  onPress={() => {
                    // Si je monte après ma ville de descente, je descends au prochain arrêt.
                    const suivante = arrets.find((a) => a.ordre > etape.ordre)!;
                    onSegment(etape.ordre, descente > etape.ordre ? descente : suivante.ordre);
                  }}
                />
              ))}
            </View>
          </CadreChamp>
          <CadreChamp etiquette="Je descends à">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.s }}>
              {arrets
                .filter((etape) => etape.ordre > montee)
                .map((etape) => (
                  <Puce
                    key={etape.ordre}
                    titre={`${etape.ville.nom} ${heure(etape.heure)}`}
                    actif={etape.ordre === descente}
                    onPress={() => onSegment(montee, etape.ordre)}
                  />
                ))}
            </View>
          </CadreChamp>
        </>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Texte>Nombre de places</Texte>
          <Texte v="note" c={libres ? 'texteDoux' : 'danger'}>
            {libres ? `${pluriel(libres, 'place libre', 'places libres')}` : 'Complet sur cette partie'}
          </Texte>
        </View>
        <Compteur etiquette="Nombre de places" valeur={nbPlaces} onChange={setPlaces} min={1} max={Math.min(4, Math.max(1, libres))} />
      </View>

      <Champ
        etiquette={`Un mot pour ${trajet.conducteur.prenom} (facultatif)`}
        value={message}
        onChangeText={setMessage}
        placeholder="Où tu montes, si tu as une valise…"
        maxLength={280}
        multiline
      />

      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <Texte style={{ flex: 1 }}>À payer au conducteur, en espèces</Texte>
        <Texte v="grand">{prix * nbPlaces} DH</Texte>
      </View>

      {erreur !== '' && (
        <Texte v="note" c="danger">
          {erreur}
        </Texte>
      )}
      <Bouton
        titre={immediate ? 'Réserver' : 'Envoyer ma demande'}
        onPress={reserver}
        occupe={reservation.isPending}
        desactive={libres === 0}
      />
    </Feuille>
  );
}
