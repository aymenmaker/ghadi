import { useLocalSearchParams, useRouter } from 'expo-router';
import Car from 'lucide-react-native/icons/car';
import Cigarette from 'lucide-react-native/icons/cigarette';
import CigaretteOff from 'lucide-react-native/icons/cigarette-off';
import Luggage from 'lucide-react-native/icons/luggage';
import MapPin from 'lucide-react-native/icons/map-pin';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Music from 'lucide-react-native/icons/music';
import Navigation from 'lucide-react-native/icons/navigation';
import Phone from 'lucide-react-native/icons/phone';
import Users from 'lucide-react-native/icons/users';
import VolumeX from 'lucide-react-native/icons/volume-x';
import Zap from 'lucide-react-native/icons/zap';
import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useRechargerAuRetour, useTrajet } from '@/api/requetes';
import type { TrajetDetail } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { CarteReseau } from '@/composants/CarteReseau';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { NoteMoyenne } from '@/composants/Etoiles';
import { ActionsConducteur, GestionConducteur } from '@/composants/GestionConducteur';
import { Itineraire } from '@/composants/Itineraire';
import { useMessages } from '@/composants/Messages';
import { Panneau } from '@/composants/Panneau';
import { ReserverFeuille } from '@/composants/ReserverFeuille';
import { Cadre, Section } from '@/composants/Section';
import { StatutDeReservation, StatutDeTrajet } from '@/composants/Statut';
import { useEstAdmin } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { avancement } from '@/utiles/avancement';
import { duree, heure } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { prixSegment } from '@/utiles/prix';
import { placesLibresSur } from '@/utiles/sieges';
import { pluriel, telephone } from '@/utiles/texte';

export default function PageTrajet() {
  const params = useLocalSearchParams<{ id: string; montee?: string; descente?: string; places?: string }>();
  const requete = useTrajet(Number(params.id));
  useRechargerAuRetour(requete.refetch);

  if (requete.isError) {
    return (
      <Ecran titre="Trajet" retour="fleche">
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      </Ecran>
    );
  }
  if (!requete.data) {
    return (
      <Ecran titre="Trajet" retour="fleche">
        <Chargement />
      </Ecran>
    );
  }
  return (
    <Contenu
      // Les étapes choisies dépendent du trajet : on repart de zéro si l'adresse change.
      key={params.id}
      trajet={requete.data}
      montee={params.montee}
      descente={params.descente}
      places={Number(params.places) || 1}
      onRafraichir={requete.refetch}
    />
  );
}

interface PropsContenu {
  trajet: TrajetDetail;
  montee?: string;
  descente?: string;
  places: number;
  onRafraichir: () => Promise<unknown>;
}

function Contenu({ trajet, montee, descente, places, onRafraichir }: PropsContenu) {
  const { maReservation, jeConduis, etapes } = trajet;
  const { maintenant, jourEnClair } = useTemps();
  const estAdmin = useEstAdmin();
  const [feuilleOuverte, setFeuilleOuverte] = useState(false);
  const [choix, setChoix] = useState({
    // Dans l'ordre : ce que j'ai cherché, ce que j'attendais avec une alerte, ou tout le trajet.
    montee: montee === undefined ? (trajet.monAlerte?.montee ?? 0) : Number(montee),
    descente: descente === undefined ? (trajet.monAlerte?.descente ?? etapes.length - 1) : Number(descente),
  });

  const active = maReservation && ['en_attente', 'confirmee', 'embarquee', 'terminee'].includes(maReservation.statut);
  // La partie du trajet qui me concerne : ma réservation, ma recherche, ou tout le trajet si je conduis.
  const segment = active
    ? { montee: maReservation.etapeMontee, descente: maReservation.etapeDescente }
    : jeConduis
      ? { montee: 0, descente: etapes.length - 1 }
      : choix;
  const [depart, arrivee] = [etapes[segment.montee], etapes[segment.descente]];

  return (
    <Ecran
      titre={jourEnClair(depart.heure)}
      retour="fleche"
      droite={trajet.statut !== 'planifie' && <StatutDeTrajet statut={trajet.statut} />}
      onRafraichir={onRafraichir}
      pied={
        estAdmin
          ? trajet.statut === 'planifie' && <ActionAdministrateur trajet={trajet} />
          : jeConduis
            ? (trajet.statut === 'planifie' || trajet.statut === 'en_cours') && <ActionsConducteur trajet={trajet} />
            : // Rien à faire pour une voiture déjà partie sans moi : pas de zone vide en bas.
              (active || trajet.statut === 'planifie') && (
                <ActionPassager trajet={trajet} segment={segment} onReserver={() => setFeuilleOuverte(true)} />
              )
      }
    >
      <View style={{ gap: 3 }}>
        <Panneau ville={depart.ville} heure={heure(depart.heure)} place="haut" />
        <Panneau ville={arrivee.ville} heure={heure(arrivee.heure)} place="bas" />
      </View>

      {jeConduis && trajet.statut !== 'annule' && <GestionConducteur trajet={trajet} />}

      <Section
        titre="La route"
        droite={
          <Texte v="note" c="texteDoux">
            {arrivee.km - depart.km} km, {duree(arrivee.minutes - depart.minutes)}
          </Texte>
        }
      >
        <CarteReseau chemin={etapes.map((etape) => etape.ville)} />
        <Cadre>
          <Itineraire
            etapes={etapes}
            segment={segment}
            avancement={trajet.statut === 'en_cours' ? avancement(trajet, maintenant) : undefined}
          />
          <OuvrirCarte depart={depart} arrivee={arrivee} />
        </Cadre>
      </Section>

      <RendezVous trajet={trajet} segment={segment} />
      <Voiture trajet={trajet} />
      {!jeConduis && trajet.passagers.length > 0 && <AvecQui trajet={trajet} />}
      {jeConduis && trajet.statut === 'planifie' && <GererTrajet trajet={trajet} />}

      <ReserverFeuille
        trajet={trajet}
        montee={choix.montee}
        descente={choix.descente}
        onSegment={(m, d) => setChoix({ montee: m, descente: d })}
        placesVoulues={places}
        visible={feuilleOuverte}
        onFermer={() => setFeuilleOuverte(false)}
      />
    </Ecran>
  );
}

type Segment = { montee: number; descente: number };

/** L'administrateur peut arrêter un trajet dangereux avant le départ. */
function ActionAdministrateur({ trajet }: { trajet: TrajetDetail }) {
  const { confirmer, annoncer, annoncerErreur } = useMessages();
  const annulation = useAction(() => api.post(`/admin/trajets/${trajet.id}/annuler`), ['admin', 'trajets']);

  const annuler = async () => {
    const nb = trajet.passagers.length;
    const oui = await confirmer({
      titre: 'Annuler ce trajet ?',
      texte: nb
        ? `${trajet.conducteur.prenom} et ${pluriel(nb, 'passager')} reçoivent un message tout de suite.`
        : `${trajet.conducteur.prenom} reçoit un message tout de suite.`,
      action: 'Annuler le trajet',
      refuser: 'Garder le trajet',
      dangereuse: true,
    });
    if (!oui) return;
    annulation.mutate(undefined, {
      onSuccess: () => annoncer({ titre: 'Trajet annulé' }),
      onError: annoncerErreur,
    });
  };

  return <Bouton titre="Annuler ce trajet" genre="danger" occupe={annulation.isPending} onPress={() => void annuler()} />;
}

/** Le bouton du bas pour un passager : il dépend de l'état de sa réservation. */
function ActionPassager({ trajet, segment, onReserver }: { trajet: TrajetDetail; segment: Segment; onReserver: () => void }) {
  const routeur = useRouter();
  const { confirmer, annoncer, annoncerErreur } = useMessages();
  const { maReservation, etapes } = trajet;
  const annulation = useAction((id: number) => api.post(`/reservations/${id}/annuler`), ['trajets', 'reservations']);

  if (maReservation?.statut === 'en_attente') {
    const annuler = async () => {
      const oui = await confirmer({
        titre: 'Annuler ta demande ?',
        texte: `${trajet.conducteur.prenom} ne pourra plus l’accepter.`,
        action: 'Annuler ma demande',
        dangereuse: true,
      });
      if (!oui) return;
      annulation.mutate(maReservation.id, {
        onSuccess: () => annoncer({ titre: 'Demande annulée' }),
        onError: annoncerErreur,
      });
    };
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}>
        <View style={{ flex: 1 }}>
          <StatutDeReservation statut="en_attente" />
        </View>
        <Bouton titre="Annuler" genre="danger" petit onPress={() => void annuler()} occupe={annulation.isPending} />
      </View>
    );
  }
  if (maReservation && ['confirmee', 'embarquee', 'terminee'].includes(maReservation.statut)) {
    return <Bouton titre="Voir mon billet" onPress={() => routeur.push(`/billet/${maReservation.id}`)} />;
  }

  const libres = placesLibresSur(etapes, segment.montee, segment.descente);
  const prix = prixSegment(trajet.prix, etapes[segment.descente].km - etapes[segment.montee].km, trajet.distanceKm);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.l }}>
      <View>
        <Texte v="grand">{prix} DH</Texte>
        <Texte v="note" c={libres ? 'texteDoux' : 'danger'}>
          {libres ? pluriel(libres, 'place libre', 'places libres') : 'Complet'}
        </Texte>
      </View>
      <Bouton titre="Réserver" onPress={onReserver} style={{ flex: 1 }} />
    </View>
  );
}

function OuvrirCarte({ depart, arrivee }: { depart: TrajetDetail['etapes'][number]; arrivee: TrajetDetail['etapes'][number] }) {
  const position = ({ ville }: typeof depart) => `${ville.latitude},${ville.longitude}`;
  const url = `https://www.google.com/maps/dir/?api=1&origin=${position(depart)}&destination=${position(arrivee)}&travelmode=driving`;
  return <Bouton titre="Ouvrir dans Google Maps" genre="contour" petit icone={Navigation} onPress={() => void Linking.openURL(url)} />;
}

function RendezVous({ trajet, segment }: { trajet: TrajetDetail; segment: Segment }) {
  const c = useCouleurs();
  const derniere = trajet.etapes.length - 1;
  const { prenom } = trajet.conducteur;
  const lieux = [
    {
      titre: segment.montee === 0 ? trajet.lieuRdv : `${trajet.etapes[segment.montee].ville.nom}, lieu à décider`,
      aide: segment.montee === 0 ? 'Rendez-vous' : `Choisis l’endroit avec ${prenom} dans la discussion.`,
    },
    {
      titre: segment.descente === derniere ? trajet.lieuDepose : `${trajet.etapes[segment.descente].ville.nom}, lieu à décider`,
      aide: segment.descente === derniere ? 'Arrivée' : `Choisis l’endroit avec ${prenom} dans la discussion.`,
    },
  ];
  return (
    <Section titre="Rendez-vous">
      <Cadre>
        {lieux.map(({ titre, aide }, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: E.m }}>
            <MapPin size={21} color={c.texte} fill={trajet.etapes[i === 0 ? segment.montee : segment.descente].ville.couleur} />
            <View style={{ flex: 1 }}>
              <Texte v="corpsFort">{titre}</Texte>
              <Texte v="note" c="texteDoux">
                {aide}
              </Texte>
            </View>
          </View>
        ))}
        {trajet.commentaire && <Texte c="texteDoux">« {trajet.commentaire} »</Texte>}
      </Cadre>
    </Section>
  );
}

function Voiture({ trajet }: { trajet: TrajetDetail }) {
  const routeur = useRouter();
  const { conducteur, vehicule, preferences: p, contact, jeConduis, maReservation } = trajet;
  const enDiscussion = jeConduis || (maReservation && !['refusee', 'annulee', 'absente'].includes(maReservation.statut));
  const details: [LucideIcon, string][] = [
    p.reservationAuto ? [Zap, 'Confirmation immédiate'] : [Users, 'Chaque demande est confirmée à la main'],
    ...(p.femmesUniquement ? ([[Users, 'Trajet entre femmes']] as [LucideIcon, string][]) : []),
    p.musique ? [Music, 'Musique pendant la route'] : [VolumeX, 'Trajet calme, sans musique'],
    p.fumeur ? [Cigarette, 'On peut fumer'] : [CigaretteOff, 'Voiture non-fumeur'],
    ...(p.grandBagage ? ([[Luggage, 'Place pour une valise']] as [LucideIcon, string][]) : []),
  ];

  return (
    <Section titre={jeConduis ? 'Ta voiture' : 'Au volant'}>
      <Cadre>
        {!jeConduis && (
          <Appui
            onPress={() => routeur.push(`/utilisateur/${conducteur.id}`)}
            accessibilityLabel={`Profil de ${conducteur.nom}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}
          >
            <Avatar prenom={conducteur.prenom} photoUrl={conducteur.photoUrl} taille={52} />
            <View style={{ flex: 1 }}>
              <Texte v="corpsFort">{conducteur.nom}</Texte>
              <Texte v="note" c="texteDoux" numberOfLines={1}>
                {conducteur.etablissement}
              </Texte>
            </View>
            <NoteMoyenne valeur={conducteur.noteMoyenne} nbAvis={conducteur.nbAvis} />
          </Appui>
        )}

        <Detail
          icone={Car}
          texte={`${vehicule.marque} ${vehicule.modele}, ${vehicule.couleur.toLowerCase()}${contact ? `, ${contact.immatriculation}` : ''}`}
        />
        {details.map(([icone, texte]) => (
          <Detail key={texte} icone={icone} texte={texte} />
        ))}

        {!jeConduis && !contact && maReservation?.statut !== 'refusee' && (
          <Texte v="note" c="texteDoux">
            Le téléphone et la plaque s’affichent quand ta place est confirmée.
          </Texte>
        )}

        {(enDiscussion || contact) && (
          <View style={{ flexDirection: 'row', gap: E.s }}>
            {enDiscussion && (
              <Bouton
                titre="Discussion"
                genre="contour"
                petit
                icone={MessageCircle}
                onPress={() => routeur.push(`/discussion/${trajet.id}`)}
                style={{ flex: 1 }}
              />
            )}
            {!jeConduis && contact && (
              <Bouton
                titre={telephone(contact.telephone)}
                genre="contour"
                petit
                icone={Phone}
                onPress={() => void Linking.openURL(`tel:${contact.telephone}`)}
                style={{ flex: 1 }}
              />
            )}
          </View>
        )}
      </Cadre>
    </Section>
  );
}

function Detail({ icone: Icone, texte }: { icone: LucideIcon; texte: string }) {
  const c = useCouleurs();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}>
      <Icone size={20} color={c.texte} />
      <Texte style={{ flex: 1 }}>{texte}</Texte>
    </View>
  );
}

function AvecQui({ trajet }: { trajet: TrajetDetail }) {
  const routeur = useRouter();
  return (
    <Section titre="Dans la voiture">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.l }}>
        {trajet.passagers.map((passager) => (
          <Appui
            key={passager.id}
            onPress={() => routeur.push(`/utilisateur/${passager.id}`)}
            accessibilityLabel={`Profil de ${passager.prenom}`}
            style={{ alignItems: 'center', gap: E.xs, maxWidth: 84 }}
          >
            <Avatar prenom={passager.prenom} photoUrl={passager.photoUrl} />
            <Texte v="note" numberOfLines={1}>
              {passager.prenom}
            </Texte>
          </Appui>
        ))}
      </View>
    </Section>
  );
}

function GererTrajet({ trajet }: { trajet: TrajetDetail }) {
  const routeur = useRouter();
  const { confirmer, annoncer, annoncerErreur } = useMessages();
  const annulation = useAction(
    (touteLaSerie: boolean) => api.post<{ nbAnnules: number }>(`/trajets/${trajet.id}/annuler`, { touteLaSerie }),
    ['trajets', 'reservations'],
  );
  const nb = trajet.reservations?.length ?? 0;

  const annuler = async (touteLaSerie: boolean) => {
    const oui = await confirmer({
      titre: touteLaSerie ? 'Annuler ce trajet et les suivants ?' : 'Annuler ce trajet ?',
      texte: nb
        ? `${pluriel(nb, 'personne sera prévenue', 'personnes seront prévenues')} tout de suite. Tu ne pourras pas revenir en arrière.`
        : 'Personne n’a encore réservé. Tu ne pourras pas revenir en arrière.',
      action: touteLaSerie ? 'Annuler toute la série' : 'Annuler le trajet',
      refuser: 'Garder le trajet',
      dangereuse: true,
    });
    if (!oui) return;
    annulation.mutate(touteLaSerie, {
      onSuccess: ({ nbAnnules }) =>
        annoncer({ titre: nbAnnules > 1 ? `${nbAnnules} trajets annulés` : 'Trajet annulé' }),
      onError: annoncerErreur,
    });
  };

  return (
    <View style={{ gap: E.s }}>
      <Bouton titre="Modifier le trajet" genre="contour" onPress={() => routeur.push(`/trajet/modifier/${trajet.id}`)} />
      <Bouton titre="Annuler ce trajet" genre="danger" onPress={() => void annuler(false)} />
      {trajet.serieId && <Bouton titre="Annuler ce trajet et les suivants" genre="danger" onPress={() => void annuler(true)} />}
    </View>
  );
}
