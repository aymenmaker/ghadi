import { useLocalSearchParams, useRouter } from 'expo-router';
import BellPlus from 'lucide-react-native/icons/bell-plus';
import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/api/client';
import { useAction, useRecherche, type FiltresRecherche } from '@/api/requetes';
import type { ResultatRecherche, TrajetTrouve } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Borne } from '@/composants/Borne';
import { Bouton } from '@/composants/Bouton';
import { CarteTrajet } from '@/composants/CarteTrajet';
import { Puce } from '@/composants/Choix';
import { BandeDates } from '@/composants/Dates';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { useMessages } from '@/composants/Messages';
import { useMonProfil } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R } from '@/theme/Theme';
import { useTemps } from '@/utiles/horloge';
import { pluriel } from '@/utiles/texte';

const TRIS: { valeur: FiltresRecherche['tri']; titre: string }[] = [
  { valeur: 'heure', titre: 'Le plus tôt' },
  { valeur: 'prix', titre: 'Le moins cher' },
  { valeur: 'note', titre: 'Le mieux noté' },
];

export default function Resultats() {
  const routeur = useRouter();
  const marges = useSafeAreaInsets();
  const profil = useMonProfil();
  const { jourEnClair } = useTemps();
  const params = useLocalSearchParams<{ depart: string; arrivee: string; date: string; places: string }>();
  const [filtres, setFiltres] = useState<FiltresRecherche>({
    depart: Number(params.depart),
    arrivee: Number(params.arrivee),
    date: params.date,
    places: Number(params.places) || 1,
    tri: 'heure',
    femmes: false,
    confirmationImmediate: false,
  });
  const changer = (partie: Partial<FiltresRecherche>) => setFiltres((f) => ({ ...f, ...partie }));
  const recherche = useRecherche(filtres);
  const resultat = recherche.data;

  const ouvrir = (trajet: TrajetTrouve) =>
    routeur.push({
      pathname: '/trajet/[id]',
      params: {
        id: trajet.id,
        montee: trajet.montee.ordre,
        descente: trajet.descente.ordre,
        places: filtres.places,
      },
    });

  return (
    <Ecran titre={resultat ? `${resultat.depart.nom} vers ${resultat.arrivee.nom}` : 'Recherche'} retour="fleche" defiler={false}>
      <FlatList
        data={recherche.isPlaceholderData ? [] : resultat?.trajets}
        keyExtractor={(trajet) => String(trajet.id)}
        contentContainerStyle={{ padding: E.l, paddingTop: E.s, paddingBottom: marges.bottom + E.xl, gap: E.m, flexGrow: 1 }}
        ListHeaderComponent={
          <View style={{ gap: E.m, paddingBottom: E.xs }}>
            <BandeDates valeur={filtres.date} onChange={(date) => changer({ date })} />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -E.l }}
              contentContainerStyle={{ gap: E.s, paddingHorizontal: E.l }}
            >
              {TRIS.map(({ valeur, titre }) => (
                <Puce key={valeur} titre={titre} actif={filtres.tri === valeur} onPress={() => changer({ tri: valeur })} />
              ))}
              <Puce
                titre="Confirmation immédiate"
                actif={filtres.confirmationImmediate}
                onPress={() => changer({ confirmationImmediate: !filtres.confirmationImmediate })}
              />
              {profil.genre === 'femme' && (
                <Puce titre="Entre femmes" actif={filtres.femmes} onPress={() => changer({ femmes: !filtres.femmes })} />
              )}
            </ScrollView>
            {!!resultat?.trajets.length && !recherche.isPlaceholderData && (
              <Texte v="note" c="texteDoux">
                {jourEnClair(filtres.date)}, {pluriel(resultat.trajets.length, 'voiture')}
              </Texte>
            )}
          </View>
        }
        renderItem={({ item }) => <Resultat trajet={item} onPress={() => ouvrir(item)} />}
        ListEmptyComponent={
          recherche.isError ? (
            <EtatErreur erreur={recherche.error} onReessayer={recherche.refetch} />
          ) : !resultat || recherche.isPlaceholderData ? (
            <Chargement />
          ) : (
            <AucuneVoiture resultat={resultat} date={filtres.date} onDate={(date) => changer({ date })} />
          )
        }
      />
    </Ecran>
  );
}

function Resultat({ trajet, onPress }: { trajet: TrajetTrouve; onPress: () => void }) {
  // La voiture vient de plus loin, ou continue après ma ville.
  const autresVilles = [
    trajet.montee.ordre > 0 && `La voiture part de ${trajet.depart.nom}.`,
    trajet.descente.ville.nom !== trajet.arrivee.nom && `Elle continue vers ${trajet.arrivee.nom}.`,
  ].filter(Boolean);

  return (
    <CarteTrajet
      montee={trajet.montee}
      descente={trajet.descente}
      prix={trajet.prixSegment}
      sousPrix={pluriel(trajet.placesLibres, 'place')}
      conducteur={trajet.conducteur}
      confirmationImmediate={trajet.preferences.reservationAuto}
      precision={autresVilles.join(' ') || undefined}
      onPress={onPress}
    />
  );
}

/** Pas de voiture ce jour-là : on propose les autres jours, puis une alerte. */
function AucuneVoiture({ resultat, date, onDate }: { resultat: ResultatRecherche; date: string; onDate: (date: string) => void }) {
  const styles = useStyles();
  const { jourEnClair } = useTemps();
  const { annoncer, annoncerErreur } = useMessages();
  const alerte = useAction(
    () => api.post('/alertes', { departId: resultat.depart.id, arriveeId: resultat.arrivee.id }),
    ['alertes'],
  );
  const autres = resultat.autresDates.filter((d) => d.date !== date).slice(0, 5);

  return (
    <View style={{ gap: E.xl, paddingTop: E.l }}>
      <View style={{ flexDirection: 'row', gap: E.l, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Borne couleur={resultat.depart.couleur} taille={48} />
          <Borne couleur={resultat.arrivee.couleur} taille={48} />
        </View>
        <View style={{ flex: 1 }}>
          <Texte v="titre">Pas encore de voiture</Texte>
          <Texte c="texteDoux">{jourEnClair(date)}, personne ne propose cette ligne.</Texte>
        </View>
      </View>

      {autres.length > 0 && (
        <View style={{ gap: E.s }}>
          <Texte v="note">Il y a des places les autres jours</Texte>
          {autres.map((autre) => (
            <Appui key={autre.date} onPress={() => onDate(autre.date)} style={styles.autreDate}>
              <Texte v="petit" style={{ flex: 1 }}>
                {jourEnClair(autre.date)}
              </Texte>
              <Texte v="note" c="texteDoux">
                {pluriel(autre.nbTrajets, 'voiture')}
              </Texte>
              <Texte v="petit">dès {autre.prixMin} DH</Texte>
            </Appui>
          ))}
        </View>
      )}

      <Texte c="texteDoux">Crée une alerte : tu reçois une notification dès qu’une voiture est publiée sur cette ligne.</Texte>
      <Bouton
        titre="Créer une alerte"
        genre="contour"
        icone={BellPlus}
        occupe={alerte.isPending}
        onPress={() =>
          alerte.mutate(undefined, {
            onSuccess: () =>
              annoncer({
                titre: 'Alerte créée',
                corps: `Tu recevras une notification pour ${resultat.depart.nom} vers ${resultat.arrivee.nom}.`,
              }),
            onError: annoncerErreur,
          })
        }
      />
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  autreDate: {
    minHeight: 54,
    paddingHorizontal: E.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.ligne,
    borderRadius: R.panneau,
  },
}));
