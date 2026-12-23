import { useRouter } from 'expo-router';
import Star from 'lucide-react-native/icons/star';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useAvisADonner, useMesReservations, useMesTrajets, useRechargerAuRetour } from '@/api/requetes';
import type { MonTrajet, Reservation } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Borne } from '@/composants/Borne';
import { Bouton } from '@/composants/Bouton';
import { CarteTrajet } from '@/composants/CarteTrajet';
import { Onglets } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { Liste } from '@/composants/Liste';
import { Etiquette, StatutDeReservation, StatutDeTrajet } from '@/composants/Statut';
import { Texte } from '@/theme/Texte';
import { creerStyles, E } from '@/theme/Theme';
import { useTemps } from '@/utiles/horloge';
import { pluriel } from '@/utiles/texte';

const NB_PASSES = 15;

export default function MesTrajets() {
  const routeur = useRouter();
  const [role, setRole] = useState<'passager' | 'conducteur'>('passager');
  const reservations = useMesReservations();
  const trajets = useMesTrajets();
  const avis = useAvisADonner();
  const rafraichir = () => Promise.all([reservations.refetch(), trajets.refetch(), avis.refetch()]);
  useRechargerAuRetour(rafraichir);

  const requete = role === 'passager' ? reservations : trajets;
  const demandes = trajets.data?.reduce((n, t) => n + (t.statut === 'planifie' ? t.nbDemandes : 0), 0);

  return (
    <Ecran titre="Mes trajets" grandTitre onRafraichir={rafraichir}>
      <Onglets
        options={[
          { valeur: 'passager', titre: 'Passager' },
          { valeur: 'conducteur', titre: 'Conducteur', compteur: demandes },
        ]}
        valeur={role}
        onChange={setRole}
      />

      {!!avis.data?.length && (
        <Bouton
          titre={`${pluriel(avis.data.length, 'personne')} à noter`}
          genre="contour"
          icone={Star}
          petit
          onPress={() => routeur.push('/avis')}
        />
      )}

      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : role === 'passager' ? (
        reservations.data ? (
          <CotePassager reservations={reservations.data} />
        ) : (
          <Chargement />
        )
      ) : trajets.data ? (
        <CoteConducteur trajets={trajets.data} />
      ) : (
        <Chargement />
      )}
    </Ecran>
  );
}

function CotePassager({ reservations }: { reservations: Reservation[] }) {
  const routeur = useRouter();
  const { jourEnClair } = useTemps();
  const aVenir = reservations
    .filter((r) => ['en_attente', 'confirmee', 'embarquee'].includes(r.statut))
    .reverse(); // l'API envoie le plus récent d'abord ; ici on veut le prochain d'abord
  const passes = reservations.filter((r) => !aVenir.includes(r)).slice(0, NB_PASSES);

  if (!reservations.length) {
    return (
      <EtatVide
        titre="Aucun voyage pour le moment"
        texte="Cherche une voiture et réserve ta première place."
        action={{ titre: 'Chercher une voiture', onPress: () => routeur.push('/') }}
      />
    );
  }
  const carte = (r: Reservation) => (
    <CarteTrajet
      key={r.id}
      montee={r.montee}
      descente={r.descente}
      prix={r.montant}
      sousPrix={r.nbPlaces > 1 ? `${r.nbPlaces} places` : undefined}
      precision={jourEnClair(r.montee.heure)}
      onPress={() => routeur.push(r.codeBillet ? `/billet/${r.id}` : `/trajet/${r.trajet.id}`)}
      pied={<StatutDeReservation statut={r.statut} />}
    />
  );
  return (
    <Listes
      aVenir={aVenir.map(carte)}
      passes={passes.map((r) => (
        <LignePassee
          key={r.id}
          depart={r.montee.ville}
          arrivee={r.descente.ville}
          detail={`${jourEnClair(r.montee.heure)}, avec ${r.trajet.conducteur.prenom}`}
          montant={r.statut === 'terminee' ? r.montant : undefined}
          statut={r.statut !== 'terminee' && <StatutDeReservation statut={r.statut} />}
          onPress={() => routeur.push(r.codeBillet ? `/billet/${r.id}` : `/trajet/${r.trajet.id}`)}
        />
      ))}
    />
  );
}

function CoteConducteur({ trajets }: { trajets: MonTrajet[] }) {
  const routeur = useRouter();
  const { jourEnClair } = useTemps();
  const aVenir = trajets.filter((t) => t.statut === 'planifie' || t.statut === 'en_cours').reverse();
  const passes = trajets.filter((t) => !aVenir.includes(t)).slice(0, NB_PASSES);

  if (!trajets.length) {
    return (
      <EtatVide
        titre="Tu ne conduis pas encore"
        texte="Propose les places libres de ta voiture et partage l’essence."
        action={{ titre: 'Publier un trajet', onPress: () => routeur.push('/publier') }}
      />
    );
  }
  const carte = (t: MonTrajet) => (
    <CarteTrajet
      key={t.id}
      montee={{ ville: t.depart, heure: t.departPrevu }}
      descente={{ ville: t.arrivee, heure: t.arriveePrevue }}
      prix={t.prix}
      sousPrix="la place"
      precision={jourEnClair(t.departPrevu)}
      onPress={() => routeur.push(`/trajet/${t.id}`)}
      pied={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.s }}>
          {t.statut !== 'planifie' && <StatutDeTrajet statut={t.statut} />}
          {t.statut === 'planifie' && t.nbDemandes > 0 && (
            <Etiquette texte={pluriel(t.nbDemandes, 'demande à traiter', 'demandes à traiter')} ton="attente" />
          )}
          {t.statut !== 'annule' && (
            <Etiquette texte={t.nbPassagers ? pluriel(t.nbPassagers, 'passager') : 'Aucun passager'} ton="neutre" />
          )}
        </View>
      }
    />
  );
  return (
    <Listes
      aVenir={aVenir.map(carte)}
      passes={passes.map((t) => (
        <LignePassee
          key={t.id}
          depart={t.depart}
          arrivee={t.arrivee}
          detail={`${jourEnClair(t.departPrevu)}, ${t.nbPassagers ? pluriel(t.nbPassagers, 'passager') : 'aucun passager'}`}
          statut={t.statut === 'annule' && <StatutDeTrajet statut="annule" />}
          onPress={() => routeur.push(`/trajet/${t.id}`)}
        />
      ))}
    />
  );
}

/** L'historique tient en une ligne par voyage : on le parcourt, on ne le lit pas en détail. */
function LignePassee(props: {
  depart: { nom: string; couleur: string };
  arrivee: { nom: string; couleur: string };
  detail: string;
  montant?: number;
  statut?: ReactNode;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { depart, arrivee, detail, montant, statut, onPress } = props;
  return (
    <Appui onPress={onPress} style={styles.ligne} accessibilityLabel={`${depart.nom} vers ${arrivee.nom}, ${detail}`}>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        <Borne couleur={depart.couleur} />
        <Borne couleur={arrivee.couleur} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte v="petit" numberOfLines={1}>
          {depart.nom} vers {arrivee.nom}
        </Texte>
        <Texte v="note" c="texteDoux" numberOfLines={2}>
          {detail}
        </Texte>
      </View>
      {montant !== undefined && <Texte v="petit">{montant} DH</Texte>}
      {statut && <View>{statut}</View>}
    </Appui>
  );
}

function Listes({ aVenir, passes }: { aVenir: ReactNode[]; passes: ReactNode[] }) {
  return (
    <>
      <View style={{ gap: E.m }}>
        <Texte v="titre">À venir</Texte>
        {aVenir.length ? aVenir : <Texte c="texteDoux">Rien de prévu.</Texte>}
      </View>
      {passes.length > 0 && (
        <View style={{ gap: E.m }}>
          <Texte v="titre">Passés</Texte>
          <Liste>{passes}</Liste>
        </View>
      )}
    </>
  );
}

const useStyles = creerStyles((c) => ({
  ligne: {
    minHeight: 64,
    paddingVertical: E.s,
    paddingHorizontal: E.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    borderBottomWidth: 1,
    borderBottomColor: c.ligne,
    marginBottom: -1,
  },
}));
