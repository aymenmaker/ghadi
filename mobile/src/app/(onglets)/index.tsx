import { useRouter } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import { useState } from 'react';
import { View } from 'react-native';
import {
  useCompteurs,
  useLignesPopulaires,
  useProchainTrajet,
  useRechargerAuRetour,
} from '@/api/requetes';
import type { LignePopulaire, ProchainTrajet } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Borne } from '@/composants/Borne';
import { Bouton } from '@/composants/Bouton';
import { Compteur, Pastille } from '@/composants/Choix';
import { ChoixLigne } from '@/composants/ChoixLigne';
import { BandeDates } from '@/composants/Dates';
import { Ecran } from '@/composants/Ecran';
import { useMessages } from '@/composants/Messages';
import { useMonProfil } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { heure, versJour } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { useDerniereLigne } from '@/utiles/recherches';

export default function Chercher() {
  const routeur = useRouter();
  const c = useCouleurs();
  const styles = useStyles();
  const profil = useMonProfil();
  const { annoncer } = useMessages();
  const [ligne, setLigne] = useDerniereLigne();
  const { maintenant } = useTemps();
  const [jourChoisi, setDate] = useState('');
  const [places, setPlaces] = useState(1);

  // Si l'application reste ouverte jusqu'au lendemain, le jour choisi hier n'existe plus.
  const aujourdhui = versJour(maintenant);
  const date = jourChoisi > aujourdhui ? jourChoisi : aujourdhui;

  const prochain = useProchainTrajet();
  const populaires = useLignesPopulaires();
  const { data: compteurs } = useCompteurs();
  useRechargerAuRetour(prochain.refetch);

  const chercher = () => {
    if (!ligne.depart || !ligne.arrivee) {
      return annoncer({ titre: 'Choisis ta ville de départ et ta ville d’arrivée.' });
    }
    routeur.push({
      pathname: '/resultats',
      params: { depart: ligne.depart.id, arrivee: ligne.arrivee.id, date, places },
    });
  };

  return (
    <Ecran
      onRafraichir={() => Promise.all([prochain.refetch(), populaires.refetch()])}
    >
      <View style={styles.enTete}>
        <Texte v="grand" style={{ flex: 1 }} numberOfLines={1}>
          Salam {profil.prenom}
        </Texte>
        <Appui
          onPress={() => routeur.push('/notifications')}
          accessibilityLabel={`Notifications${compteurs?.notifications ? `, ${compteurs.notifications} non lues` : ''}`}
          style={styles.cloche}
        >
          <Bell size={24} color={c.texte} />
          {!!compteurs?.notifications && (
            <View style={styles.pastille}>
              <Pastille n={compteurs.notifications} />
            </View>
          )}
        </Appui>
      </View>

      <View style={{ gap: E.l }}>
        <ChoixLigne {...ligne} onChange={setLigne} />
        <BandeDates valeur={date} onChange={setDate} />
        <View style={styles.places}>
          <Texte style={{ flex: 1 }}>Nombre de places</Texte>
          <Compteur etiquette="Nombre de places" valeur={places} onChange={setPlaces} min={1} max={4} />
        </View>
        <Bouton titre="Chercher une voiture" onPress={chercher} />
      </View>

      {prochain.data && <CarteProchain trajet={prochain.data} />}

      {!!populaires.data?.length && (
        <View style={{ gap: E.s }}>
          <Texte v="titre">Les lignes les plus demandées</Texte>
          <View style={styles.lignes}>
            {populaires.data.map((l) => (
              <LigneFrequente
                key={`${l.depart.id}-${l.arrivee.id}`}
                ligne={l}
                onPress={() =>
                  routeur.push({
                    pathname: '/resultats',
                    params: { depart: l.depart.id, arrivee: l.arrivee.id, date, places },
                  })
                }
              />
            ))}
          </View>
        </View>
      )}
    </Ecran>
  );
}

function CarteProchain({ trajet }: { trajet: ProchainTrajet }) {
  const routeur = useRouter();
  const styles = useStyles();
  const { jourEnClair, dansCombien } = useTemps();
  const enCours = trajet.statut === 'en_cours';
  return (
    <View style={{ gap: E.s }}>
      <Texte v="titre">{enCours ? 'Ton trajet est en cours' : 'Ton prochain trajet'}</Texte>
      <Appui
        style={styles.prochain}
        accessibilityLabel={`${trajet.monDepart} vers ${trajet.monArrivee}, ${jourEnClair(trajet.monHeure)} à ${heure(trajet.monHeure)}`}
        onPress={() =>
          trajet.reservationId ? routeur.push(`/billet/${trajet.reservationId}`) : routeur.push(`/trajet/${trajet.id}`)
        }
      >
        <Texte v="panneau" c="surAction" style={{ fontVariant: ['tabular-nums'] }}>
          {heure(trajet.monHeure)}
        </Texte>
        <View style={{ flex: 1 }}>
          <Texte v="petit" c="surAction" numberOfLines={2}>
            {trajet.monDepart} vers {trajet.monArrivee}
          </Texte>
          <Texte v="note" c="surAction">
            {trajet.jeConduis ? 'Tu conduis' : `Avec ${trajet.conducteur.prenom}`}
            {', '}
            {(!enCours && dansCombien(trajet.monHeure)) || jourEnClair(trajet.monHeure).toLowerCase()}
          </Texte>
        </View>
      </Appui>
    </View>
  );
}

function LigneFrequente({ ligne, onPress }: { ligne: LignePopulaire; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Appui onPress={onPress} style={styles.ligne} accessibilityLabel={`${ligne.depart.nom} vers ${ligne.arrivee.nom}`}>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        <Borne couleur={ligne.depart.couleur} taille={26} />
        <Borne couleur={ligne.arrivee.couleur} taille={26} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte v="petit" numberOfLines={1}>
          {ligne.depart.nom} vers {ligne.arrivee.nom}
        </Texte>
        <Texte v="note" c="texteDoux">
          {ligne.distanceKm} km
        </Texte>
      </View>
      <Texte v="petit">{ligne.prixMoyen} DH</Texte>
    </Appui>
  );
}

const useStyles = creerStyles((c) => ({
  enTete: { flexDirection: 'row', alignItems: 'center', paddingTop: E.s },
  cloche: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  pastille: { position: 'absolute', top: 1, right: 0 },
  places: { flexDirection: 'row', alignItems: 'center' },
  prochain: {
    padding: E.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.l,
    backgroundColor: c.action,
    borderRadius: R.carte,
  },
  lignes: { backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne, paddingHorizontal: E.l },
  ligne: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    borderBottomWidth: 1,
    borderBottomColor: c.ligne,
    // La dernière bordure se confond avec celle du cadre.
    marginBottom: -1,
  },
}));
