import { useLocalSearchParams, useRouter } from 'expo-router';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Phone from 'lucide-react-native/icons/phone';
import Star from 'lucide-react-native/icons/star';
import { Linking, View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useRechargerAuRetour, useReservation, useTrajet } from '@/api/requetes';
import type { Reservation } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Avatar } from '@/composants/Avatar';
import { BilletBorne } from '@/composants/BilletBorne';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { useMessages } from '@/composants/Messages';
import { Cadre } from '@/composants/Section';
import { StatutDeReservation } from '@/composants/Statut';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { useTemps } from '@/utiles/horloge';

export default function Billet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { jourEnClair, dansCombien } = useTemps();
  const requete = useReservation(Number(id));
  useRechargerAuRetour(requete.refetch);
  const reservation = requete.data;

  if (!reservation) {
    return (
      <Ecran titre="Mon billet" retour="fleche">
        {requete.isError ? <EtatErreur erreur={requete.error} onReessayer={requete.refetch} /> : <Chargement />}
      </Ecran>
    );
  }

  const attente = dansCombien(reservation.montee.heure);
  return (
    <Ecran
      titre={jourEnClair(reservation.montee.heure)}
      retour="fleche"
      droite={<StatutDeReservation statut={reservation.statut} />}
      onRafraichir={requete.refetch}
    >
      {reservation.codeBillet ? (
        <BilletBorne reservation={{ ...reservation, codeBillet: reservation.codeBillet }} />
      ) : (
        <EtatVide
          titre="Pas encore de billet"
          texte="Le billet apparaît ici quand le conducteur accepte ta demande."
        />
      )}
      {reservation.statut === 'confirmee' && (
        <Texte centre c="texteDoux">
          {attente ? `Départ ${attente}. ` : ''}Montre ce code au conducteur quand tu montes, puis paie {reservation.montant} DH.
        </Texte>
      )}
      {reservation.statut === 'embarquee' && (
        <Texte centre c="texteDoux">
          Tu es à bord. Bonne route !
        </Texte>
      )}
      <Infos reservation={reservation} />
    </Ecran>
  );
}

function Infos({ reservation }: { reservation: Reservation }) {
  const routeur = useRouter();
  const { confirmer, annoncer, annoncerErreur } = useMessages();
  const { trajet, statut, montee } = reservation;
  const { conducteur, vehicule } = trajet;
  // Le téléphone du conducteur est dans le détail du trajet, visible seulement après la confirmation.
  const contact = useTrajet(trajet.id).data?.contact;
  const annulation = useAction(() => api.post(`/reservations/${reservation.id}/annuler`), ['trajets', 'reservations']);

  const annuler = async () => {
    const oui = await confirmer({
      titre: 'Annuler ta place ?',
      texte: `${conducteur.prenom} reçoit un message, et ta place est proposée à quelqu’un d’autre.`,
      action: 'Annuler ma place',
      refuser: 'Garder ma place',
      dangereuse: true,
    });
    if (!oui) return;
    annulation.mutate(undefined, {
      onSuccess: () => {
        annoncer({ titre: 'Place annulée' });
        routeur.replace('/trajets');
      },
      onError: annoncerErreur,
    });
  };

  return (
    <>
      <Cadre>
        <Appui
          onPress={() => routeur.push(`/utilisateur/${conducteur.id}`)}
          accessibilityLabel={`Profil de ${conducteur.nom}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}
        >
          <Avatar prenom={conducteur.prenom} photoUrl={conducteur.photoUrl} />
          <View style={{ flex: 1 }}>
            <Texte v="corpsFort">{conducteur.nom}</Texte>
            <Texte v="note" c="texteDoux">
              {vehicule.marque} {vehicule.modele}, {vehicule.couleur.toLowerCase()}
            </Texte>
          </View>
          {/* La plaque, pour trouver la bonne voiture sur le parking. */}
          {reservation.immatriculation && <Texte v="petit">{reservation.immatriculation}</Texte>}
        </Appui>
        <View>
          <Texte v="note" c="texteDoux">
            Rendez-vous
          </Texte>
          <Texte v="corpsFort">
            {montee.ordre === 0 ? trajet.lieuRdv : `${montee.ville.nom}, lieu à décider dans la discussion`}
          </Texte>
        </View>
        <View style={{ flexDirection: 'row', gap: E.s }}>
          <Bouton
            titre="Discussion"
            genre="contour"
            petit
            icone={MessageCircle}
            onPress={() => routeur.push(`/discussion/${trajet.id}`)}
            style={{ flex: 1 }}
          />
          {contact && (
            <Bouton
              titre="Appeler"
              genre="contour"
              petit
              icone={Phone}
              onPress={() => void Linking.openURL(`tel:${contact.telephone}`)}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Cadre>

      <View style={{ gap: E.s }}>
        {statut === 'terminee' && !reservation.avisDonne && (
          <Bouton titre={`Donner une note à ${conducteur.prenom}`} icone={Star} onPress={() => routeur.push('/avis')} />
        )}
        <Bouton titre="Voir le trajet" genre="contour" onPress={() => routeur.push(`/trajet/${trajet.id}`)} />
        {(statut === 'confirmee' || statut === 'en_attente') && trajet.statut === 'planifie' && (
          <Bouton titre="Annuler ma place" genre="danger" onPress={() => void annuler()} occupe={annulation.isPending} />
        )}
      </View>
    </>
  );
}
