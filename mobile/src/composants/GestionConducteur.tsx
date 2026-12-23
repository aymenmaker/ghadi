import { useRouter } from 'expo-router';
import Check from 'lucide-react-native/icons/check';
import Flag from 'lucide-react-native/icons/flag';
import Phone from 'lucide-react-native/icons/phone';
import Play from 'lucide-react-native/icons/play';
import ScanLine from 'lucide-react-native/icons/scan-line';
import X from 'lucide-react-native/icons/x';
import { Linking, View } from 'react-native';
import { api } from '@/api/client';
import { useAction } from '@/api/requetes';
import type { ReservationDuConducteur, TrajetDetail } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { heure, lireDate } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { placesLibresSur } from '@/utiles/sieges';
import { enumerer, pluriel } from '@/utiles/texte';
import { vibrer } from '@/utiles/vibrer';
import { Appui } from './Appui';
import { Avatar } from './Avatar';
import { Bouton } from './Bouton';
import { Pastille } from './Choix';
import { NoteMoyenne } from './Etoiles';
import { useMessages } from './Messages';
import { PlanSieges } from './PlanSieges';
import { Cadre, Section } from './Section';
import { StatutDeReservation } from './Statut';

const RAFRAICHIR = ['trajets', 'reservations', 'compteurs', 'discussions'];

/** Ce que voit le conducteur : les demandes, le plan des sièges et ses passagers. */
export function GestionConducteur({ trajet }: { trajet: TrajetDetail }) {
  const reservations = trajet.reservations ?? [];
  const demandes = reservations.filter((r) => r.statut === 'en_attente');
  const passagers = reservations.filter((r) => r.statut !== 'en_attente');
  const total = passagers.filter((r) => r.statut !== 'absente').reduce((somme, r) => somme + r.montant, 0);

  return (
    <>
      {demandes.length > 0 && (
        <Section titre="Demandes à traiter" droite={<Pastille n={demandes.length} />}>
          {demandes.map((demande) => (
            <Demande key={demande.id} demande={demande} trajet={trajet} />
          ))}
        </Section>
      )}

      <Section titre="Plan des sièges">
        <PlanSieges
          etapes={trajet.etapes}
          places={trajet.placesTotal}
          occupants={passagers.map((r) => ({ ...r, prenom: r.passager.prenom }))}
        />
      </Section>

      {passagers.length > 0 && (
        <Section titre={pluriel(passagers.length, 'passager')} droite={<Texte v="petit">{total} DH</Texte>}>
          <Cadre>
            {passagers.map((r) => (
              <Passager key={r.id} reservation={r} trajet={trajet} />
            ))}
          </Cadre>
        </Section>
      )}
    </>
  );
}

const segment = (r: ReservationDuConducteur, trajet: TrajetDetail) =>
  `${trajet.etapes[r.etapeMontee].ville.nom} vers ${trajet.etapes[r.etapeDescente].ville.nom}`;

function Demande({ demande, trajet }: { demande: ReservationDuConducteur; trajet: TrajetDetail }) {
  const routeur = useRouter();
  const { annoncer, annoncerErreur } = useMessages();
  const { passager } = demande;
  const reponse = useAction(
    (accepter: boolean) => api.post(`/reservations/${demande.id}/${accepter ? 'accepter' : 'refuser'}`),
    RAFRAICHIR,
  );
  const complet = placesLibresSur(trajet.etapes, demande.etapeMontee, demande.etapeDescente) < demande.nbPlaces;
  const repondre = (accepter: boolean) =>
    reponse.mutate(accepter, {
      onSuccess: () => {
        vibrer.succes();
        annoncer({ titre: accepter ? `${passager.prenom} voyage avec toi` : 'Demande refusée' });
      },
      onError: annoncerErreur,
    });

  return (
    <Cadre>
      <Appui
        onPress={() => routeur.push(`/utilisateur/${passager.id}`)}
        accessibilityLabel={`Profil de ${passager.nom}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}
      >
        <Avatar prenom={passager.prenom} photoUrl={passager.photoUrl} />
        <View style={{ flex: 1 }}>
          <Texte v="corpsFort">{passager.nom}</Texte>
          <NoteMoyenne valeur={passager.noteMoyenne} nbAvis={passager.nbAvis} />
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Texte v="moyen">{demande.montant} DH</Texte>
          <Texte v="note" c="texteDoux">
            {pluriel(demande.nbPlaces, 'place')}
          </Texte>
        </View>
      </Appui>
      <Texte>{segment(demande, trajet)}</Texte>
      {demande.message && <Texte c="texteDoux">« {demande.message} »</Texte>}
      {complet && (
        <Texte v="note" c="attente">
          La voiture est pleine sur cette partie de la route.
        </Texte>
      )}
      <View style={{ flexDirection: 'row', gap: E.s }}>
        <Bouton
          titre="Refuser"
          genre="contour"
          petit
          icone={X}
          onPress={() => repondre(false)}
          desactive={reponse.isPending}
          style={{ flex: 1 }}
        />
        <Bouton
          titre="Accepter"
          petit
          icone={Check}
          onPress={() => repondre(true)}
          occupe={reponse.isPending}
          desactive={complet}
          style={{ flex: 1 }}
        />
      </View>
    </Cadre>
  );
}

function Passager({ reservation, trajet }: { reservation: ReservationDuConducteur; trajet: TrajetDetail }) {
  const routeur = useRouter();
  const c = useCouleurs();
  const styles = useStyles();
  const { passager } = reservation;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.m }}>
      <Appui onPress={() => routeur.push(`/utilisateur/${passager.id}`)} accessibilityLabel={`Profil de ${passager.nom}`}>
        <Avatar prenom={passager.prenom} photoUrl={passager.photoUrl} />
      </Appui>
      <View style={{ flex: 1, gap: 2 }}>
        <Texte v="corpsFort" numberOfLines={1}>
          {passager.nom}
          {reservation.nbPlaces > 1 && ` (${reservation.nbPlaces} places)`}
        </Texte>
        <Texte v="note" c="texteDoux" numberOfLines={1}>
          {segment(reservation, trajet)}, {reservation.montant} DH
        </Texte>
        <StatutDeReservation statut={reservation.statut} />
      </View>
      {passager.telephone && (
        <Appui
          onPress={() => void Linking.openURL(`tel:${passager.telephone}`)}
          accessibilityLabel={`Appeler ${passager.prenom}`}
          style={styles.appeler}
        >
          <Phone size={19} color={c.texte} />
        </Appui>
      )}
    </View>
  );
}

const OUVERTURE_MINUTES = 60;

/** Les boutons du conducteur, fixés en bas : ils suivent les étapes du voyage. */
export function ActionsConducteur({ trajet }: { trajet: TrajetDetail }) {
  const routeur = useRouter();
  const { maintenant } = useTemps();
  const { annoncer, annoncerErreur, confirmer } = useMessages();
  const demarrage = useAction(() => api.post(`/trajets/${trajet.id}/demarrer`), RAFRAICHIR);
  const fin = useAction(() => api.post(`/trajets/${trajet.id}/terminer`), [...RAFRAICHIR, 'impact', 'avis']);

  const attendus = trajet.reservations?.filter((r) => r.statut === 'confirmee') ?? [];
  const minutesAvant = (lireDate(trajet.departPrevu).getTime() - maintenant.getTime()) / 60_000;
  const tropTot = minutesAvant > OUVERTURE_MINUTES;

  /** Prévient si des passagers n'ont pas encore été scannés. */
  const verifierAbsents = async (action: string) =>
    attendus.length === 0 ||
    confirmer({
      titre: `${pluriel(attendus.length, 'billet')} pas encore scanné${attendus.length > 1 ? 's' : ''}`,
      texte: `${enumerer(attendus.map((r) => r.passager.prenom))} ${attendus.length > 1 ? 'ne sont pas' : "n'est pas"} à bord. ${
        action === 'Démarrer'
          ? 'Tu pourras encore scanner en route, par exemple dans une ville du milieu.'
          : 'Un billet non scanné compte comme une absence.'
      }`,
      action,
    });

  const demarrer = async () => {
    if (!(await verifierAbsents('Démarrer'))) return;
    demarrage.mutate(undefined, {
      onSuccess: () => annoncer({ titre: 'Bonne route !', corps: 'Tes passagers sont prévenus.' }),
      onError: annoncerErreur,
    });
  };

  const terminer = async () => {
    if (!(await verifierAbsents('Terminer'))) return;
    fin.mutate(undefined, {
      onSuccess: () => {
        vibrer.succes();
        routeur.push('/avis');
      },
      onError: annoncerErreur,
    });
  };

  if (trajet.statut === 'planifie') {
    if (tropTot) {
      return (
        <Texte v="note" c="texteDoux" centre>
          Tu pourras scanner les billets et démarrer une heure avant le départ ({heure(trajet.departPrevu)}).
        </Texte>
      );
    }
    return (
      <View style={{ flexDirection: 'row', gap: E.s }}>
        <Bouton
          titre="Scanner"
          icone={ScanLine}
          genre="contour"
          onPress={() => routeur.push(`/scanner/${trajet.id}`)}
          style={{ flex: 1 }}
        />
        <Bouton titre="Démarrer" icone={Play} onPress={() => void demarrer()} occupe={demarrage.isPending} style={{ flex: 1 }} />
      </View>
    );
  }
  if (trajet.statut === 'en_cours') {
    return (
      <View style={{ flexDirection: 'row', gap: E.s }}>
        {attendus.length > 0 && (
          <Bouton
            titre="Scanner"
            icone={ScanLine}
            genre="contour"
            onPress={() => routeur.push(`/scanner/${trajet.id}`)}
            style={{ flex: 1 }}
          />
        )}
        <Bouton titre="Terminer" icone={Flag} onPress={() => void terminer()} occupe={fin.isPending} style={{ flex: 1 }} />
      </View>
    );
  }
  return null;
}

const useStyles = creerStyles((c) => ({
  appeler: {
    width: 44,
    height: 44,
    borderRadius: R.rond,
    borderWidth: 1.5,
    borderColor: c.ligne,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
