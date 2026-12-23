import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { TrajetAdmin } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { avancement } from '@/utiles/avancement';
import { ajouterMinutes, heure, lireDate } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { Appui } from '../Appui';
import { Borne } from '../Borne';
import { Etiquette } from '../Statut';
import { Quand, useEncreRoute, useStylesRegistre } from './Bloc';

/**
 * Un départ, comme sur le tableau d'une gare : l'heure, la ligne, le conducteur et les places.
 * « complete » ajoute la voiture, la distance et le prix, quand il y a la place.
 */
export function LigneTrajet({ trajet, avecJour, complete }: { trajet: TrajetAdmin; avecJour?: boolean; complete?: boolean }) {
  const routeur = useRouter();
  const registre = useStylesRegistre();
  const { maintenant } = useTemps();
  const { depart, arrivee, conducteur, statut, placesPrises, placesTotal } = trajet;
  const passe = statut === 'termine' || statut === 'annule';
  const enRetard = statut === 'planifie' && lireDate(trajet.departPrevu) < maintenant;

  return (
    <Appui
      onPress={() => routeur.push(`/trajet/${trajet.id}`)}
      accessibilityLabel={`${heure(trajet.departPrevu)}, ${depart.nom} vers ${arrivee.nom}, ${conducteur.nom}, ${placesPrises} places prises sur ${placesTotal}`}
      style={registre.ligne}
    >
      <Quand date={trajet.departPrevu} v="moyen" c={passe ? 'texteDoux' : undefined} avecJour={avecJour} />
      <View style={{ flex: 1 }}>
        <Texte v="petit" c={passe ? 'texteDoux' : 'texte'} numberOfLines={2}>
          {depart.nom} vers {arrivee.nom}
        </Texte>
        <Texte v="note" c="texteDoux" numberOfLines={1}>
          {conducteur.nom}
        </Texte>
      </View>
      {complete &&
        [`${trajet.vehicule.marque} ${trajet.vehicule.modele}`, `${trajet.distanceKm} km`, `${trajet.prix} DH`].map((detail) => (
          <Texte key={detail} v="note" c="texteDoux" style={{ flex: 0.5 }} numberOfLines={1}>
            {detail}
          </Texte>
        ))}
      <View style={complete && { width: 110, alignItems: 'flex-end' }}>
        {statut === 'annule' ? (
          <Etiquette texte="Annulé" ton="danger" />
        ) : statut === 'en_cours' ? (
          <Etiquette texte="En route" ton="succes" />
        ) : enRetard ? (
          <Etiquette texte="En retard" ton="attente" />
        ) : (
          <Sieges prises={placesPrises} total={placesTotal} pale={passe} />
        )}
      </View>
    </Appui>
  );
}

/** Un carré par siège : plein s'il est pris, vide s'il est libre. */
function Sieges({ prises, total, pale }: { prises: number; total: number; pale: boolean }) {
  const c = useCouleurs();
  const couleur = pale ? c.texteDoux : c.texte;
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[styles.siege, { borderColor: couleur }, i < prises && { backgroundColor: couleur }]}
        />
      ))}
    </View>
  );
}

/** Une voiture qui roule : la route horizontale montre le chemin déjà fait. */
export function LigneEnRoute({ trajet }: { trajet: TrajetAdmin }) {
  const c = useCouleurs();
  const encre = useEncreRoute();
  const routeur = useRouter();
  const registre = useStylesRegistre();
  const { maintenant } = useTemps();
  const { depart, arrivee, conducteur } = trajet;
  const part = avancement(trajet, maintenant);
  const arriveA = heure(ajouterMinutes(trajet.demarreLe ?? trajet.departPrevu, trajet.dureeMin));

  return (
    <Appui
      onPress={() => routeur.push(`/trajet/${trajet.id}`)}
      accessibilityLabel={`${conducteur.nom}, ${depart.nom} vers ${arrivee.nom}, arrivée vers ${arriveA}`}
      style={[registre.ligne, { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}
    >
      <Texte v="petit" numberOfLines={1}>
        {depart.nom} vers {arrivee.nom}
      </Texte>
      <View style={styles.route}>
        <Borne couleur={depart.couleur} taille={20} />
        <View style={[styles.voie, { backgroundColor: c.ligne }]}>
          <View style={{ width: `${part * 100}%`, height: '100%', backgroundColor: encre, borderRadius: 4 }} />
          <View style={[styles.voiture, { left: `${part * 100}%`, borderColor: c.sombre ? '#121417' : '#24272E' }]} />
        </View>
        <Borne couleur={arrivee.couleur} taille={20} />
      </View>
      <View style={{ flexDirection: 'row', gap: E.m }}>
        <Texte v="note" c="texteDoux" style={{ flex: 1 }} numberOfLines={1}>
          {conducteur.nom}, {trajet.placesPrises} à bord
        </Texte>
        <Texte v="note">Arrivée vers {arriveA}</Texte>
      </View>
    </Appui>
  );
}

const styles = StyleSheet.create({
  siege: { width: 9, height: 13, borderWidth: 1.5, borderRadius: 2 },
  route: { height: 22, flexDirection: 'row', alignItems: 'center', gap: E.s },
  voie: { flex: 1, height: 8, borderRadius: 4 },
  voiture: { position: 'absolute', top: -5, width: 18, height: 18, marginLeft: -9, borderRadius: 9, backgroundColor: '#FFC629', borderWidth: 3 },
});
