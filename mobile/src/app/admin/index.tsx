import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { usePoste, useRechargerAuRetour } from '@/api/requetes';
import type { Poste } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Borne } from '@/composants/Borne';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { Bloc, useStylesRegistre, Vide } from '@/composants/poste/Bloc';
import { CarteTrafic } from '@/composants/poste/CarteTrafic';
import { GraphiquePlaces } from '@/composants/poste/GraphiquePlaces';
import { Journal } from '@/composants/poste/Journal';
import { LigneEnRoute, LigneTrajet } from '@/composants/poste/LigneTrajet';
import { PanneauLumineux } from '@/composants/poste/PanneauLumineux';
import { useEnDirect } from '@/session/TempsReel';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, useCouleurs } from '@/theme/Theme';
import { useGrandEcran } from '@/utiles/ecran';
import { nombre, pluriel } from '@/utiles/texte';

/** Le poste de contrôle : ce qui roule, ce qui va partir et ce qui demande une décision. */
export default function PosteDeControle() {
  const requete = usePoste();
  const c = useCouleurs();
  useRechargerAuRetour(requete.refetch);

  return (
    <Ecran
      titre="Poste de contrôle"
      grandTitre
      droite={<EnDirect />}
      onRafraichir={requete.refetch}
      couleurRond={requete.data && c.surBalise}
      contenu={requete.data && { paddingHorizontal: 0, paddingTop: 0, gap: 0 }}
    >
      {requete.data ? (
        <Contenu poste={requete.data} />
      ) : requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : (
        <Chargement />
      )}
    </Ecran>
  );
}

/** Le voyant : jaune quand le serveur nous parle, éteint quand la connexion n'est pas ouverte. */
function EnDirect() {
  const enDirect = useEnDirect();
  const c = useCouleurs();
  return (
    <View style={styles.enDirect} accessibilityLiveRegion="polite">
      <View style={[styles.voyant, { backgroundColor: enDirect ? c.balise : '#6B7280' }]} />
      <Texte v="note" c="#FFFFFF">
        {enDirect === null ? 'Connexion…' : enDirect ? 'En direct' : 'Coupé'}
      </Texte>
    </View>
  );
}

function Contenu({ poste }: { poste: Poste }) {
  const c = useCouleurs();
  const routeur = useRouter();
  const registre = useStylesRegistre();
  const adaptes = useStyles();
  const grandEcran = useGrandEcran();
  const { enRoute, prochains, signalementsOuverts, departsDuJour } = poste;

  const panneau = (
    <PanneauLumineux
      lignes={[
        {
          texte: 'En route',
          valeur: enRoute.length,
          lecture: `${pluriel(enRoute.length, 'voiture')} en route. Voir les trajets.`,
          onPress: () => routeur.navigate('/admin/trajets'),
        },
        {
          texte: 'Départs du jour',
          valeur: departsDuJour,
          lecture: `${pluriel(departsDuJour, 'départ')} aujourd’hui. Voir les trajets.`,
          onPress: () => routeur.navigate('/admin/trajets'),
        },
        {
          texte: 'Signalements',
          valeur: signalementsOuverts,
          alerte: signalementsOuverts > 0,
          lecture: `${pluriel(signalementsOuverts, 'signalement')} à traiter. Ouvrir la liste.`,
          onPress: () => routeur.navigate('/admin/signalements'),
        },
      ]}
    />
  );

  const surLaRoute = (
    <View>
      <CarteTrafic trafic={poste.trafic} voitures={enRoute} hauteur={grandEcran ? 470 : 360} />
      {enRoute.slice(0, 5).map((trajet) => (
        <LigneEnRoute key={trajet.id} trajet={trajet} />
      ))}
      {enRoute.length > 5 && (
        <View style={{ padding: E.l }}>
          <Lien titre={`Voir les ${enRoute.length} voitures en route`} onPress={() => routeur.navigate('/admin/trajets')} />
        </View>
      )}
      {enRoute.length === 0 && <Vide texte="Aucune voiture ne roule en ce moment." />}
    </View>
  );

  const departs = (
    <Bloc titre="Prochains départs" droite={<Lien titre="Tout voir" onPress={() => routeur.navigate('/admin/trajets')} />}>
      {prochains.map((trajet) => (
        <LigneTrajet key={trajet.id} trajet={trajet} avecJour />
      ))}
      {prochains.length === 0 && <Vide texte="Aucun départ prévu." />}
    </Bloc>
  );

  const journal = (
    <Bloc titre="Journal">
      <Journal evenements={poste.journal} />
      {poste.journal.length === 0 && <Vide texte="Rien ne s’est encore passé." />}
    </Bloc>
  );

  const places = (
    <Bloc titre="Remplissage des voitures">
      <GraphiquePlaces jours={poste.parJour} />
    </Bloc>
  );

  const maximum = Math.max(1, ...poste.lignes.map((ligne) => ligne.placesReservees));
  const lignes = (
    <Bloc titre="Lignes les plus demandées">
      {poste.lignes.map(({ depart, arrivee, placesReservees }) => (
        <View key={`${depart.id}-${arrivee.id}`} style={registre.ligne}>
          <Borne couleur={depart.couleur} taille={22} />
          <Borne couleur={arrivee.couleur} taille={22} />
          <View style={{ flex: 1 }}>
            <Texte v="petit" numberOfLines={1}>
              {depart.nom} vers {arrivee.nom}
            </Texte>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.s }}>
              <View style={{ flex: 1 }}>
                <View style={[adaptes.barre, { width: `${(100 * placesReservees) / maximum}%` }]} />
              </View>
              <Texte v="note" c="texteDoux" style={{ minWidth: 62, textAlign: 'right' }}>
                {pluriel(placesReservees, 'place')}
              </Texte>
            </View>
          </View>
        </View>
      ))}
      {poste.lignes.length === 0 && <Vide texte="Aucun trajet publié." />}
    </Bloc>
  );

  const totaux = [
    { valeur: nombre(poste.etudiants), nom: 'étudiants inscrits', aide: `${poste.nouveaux} cette semaine` },
    { valeur: nombre(poste.trajetsTermines), nom: 'trajets terminés' },
    { valeur: `${nombre(poste.kmPartages)} km`, nom: 'partagés' },
    { valeur: `${nombre(poste.co2Kg)} kg`, nom: 'de CO₂ évités' },
  ];

  if (grandEcran) {
    return (
      <>
        <View style={[adaptes.bandeau, styles.bandeauLarge]}>
          <View style={{ flex: 1, maxWidth: 600 }}>{panneau}</View>
          <View style={styles.totaux}>
            {totaux.map(({ valeur, nom, aide }) => (
              <View key={nom} style={[styles.total, { borderLeftColor: c.surBalise }]}>
                <Texte v="panneau" c="surBalise">
                  {valeur}
                </Texte>
                <Texte v="note" c="surBalise">
                  {nom}
                  {aide && `, ${aide}`}
                </Texte>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.colonnes}>
          <View style={{ flex: 1.15 }}>
            <View style={adaptes.carteEncadree}>{surLaRoute}</View>
          </View>
          <View style={{ flex: 1, gap: E.xl }}>
            {departs}
            {journal}
          </View>
          <View style={{ flex: 0.9, gap: E.xl }}>
            {places}
            {lignes}
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <View style={adaptes.bandeau}>
        {/* Si l'on tire la page vers le bas, on voit encore du jaune au-dessus. */}
        <View style={adaptes.debord} />
        {panneau}
      </View>
      {surLaRoute}
      <View style={{ gap: E.xl, paddingTop: E.xl }}>
        {departs}
        {journal}
        {places}
        {lignes}
        <Bloc titre="Depuis le début">
          {totaux.map(({ valeur, nom, aide }) => (
            <View key={nom} style={[registre.ligne, { minHeight: 48 }]}>
              <Texte v="petit" style={{ width: 96 }}>
                {valeur}
              </Texte>
              <Texte style={{ flex: 1 }}>
                {nom}
                {aide && `, ${aide}`}
              </Texte>
            </View>
          ))}
        </Bloc>
      </View>
    </>
  );
}

function Lien({ titre, onPress }: { titre: string; onPress: () => void }) {
  return (
    <Appui onPress={onPress} hitSlop={12}>
      <Texte v="note" style={styles.lien}>
        {titre}
      </Texte>
    </Appui>
  );
}

const styles = StyleSheet.create({
  enDirect: {
    height: 30,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 15,
    backgroundColor: '#24272E',
  },
  voyant: { width: 9, height: 9, borderRadius: 5 },
  bandeauLarge: { flexDirection: 'row', gap: E.xl, paddingBottom: E.xl },
  totaux: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-between', rowGap: E.l },
  total: { width: '50%', paddingLeft: E.m, borderLeftWidth: 3, justifyContent: 'center' },
  colonnes: { flexDirection: 'row', gap: E.l, padding: E.l, paddingTop: E.xl },
  lien: { fontFamily: 'Barlow_600SemiBold', textDecorationLine: 'underline' },
});

const useStyles = creerStyles((c) => ({
  bandeau: { paddingHorizontal: E.l, paddingBottom: E.l, backgroundColor: c.balise },
  debord: { position: 'absolute', left: 0, right: 0, top: -600, height: 600, backgroundColor: c.balise },
  carteEncadree: { borderWidth: 1, borderColor: c.ligne, borderRadius: 8, overflow: 'hidden', backgroundColor: c.surface },
  barre: { height: 5, borderRadius: 3, backgroundColor: c.texte },
}));
