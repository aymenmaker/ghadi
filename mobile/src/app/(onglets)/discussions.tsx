import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useDiscussions, useRechargerAuRetour } from '@/api/requetes';
import type { Discussion } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Borne } from '@/composants/Borne';
import { Pastille } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { pluriel } from '@/utiles/texte';

export default function Discussions() {
  const routeur = useRouter();
  const styles = useStyles();
  const requete = useDiscussions();
  useRechargerAuRetour(requete.refetch);

  return (
    <Ecran titre="Messages" grandTitre onRafraichir={requete.refetch}>
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : requete.data.length === 0 ? (
        <EtatVide
          titre="Aucune discussion"
          texte="Chaque trajet a sa discussion, avec le conducteur et les passagers. Elle s’ouvre quand tu réserves une place."
          action={{ titre: 'Chercher une voiture', onPress: () => routeur.push('/') }}
        />
      ) : (
        <View style={styles.liste}>
          {requete.data.map((d) => (
            <Ligne key={d.trajetId} discussion={d} onPress={() => routeur.push(`/discussion/${d.trajetId}`)} />
          ))}
        </View>
      )}
    </Ecran>
  );
}

function Ligne({ discussion: d, onPress }: { discussion: Discussion; onPress: () => void }) {
  const styles = useStyles();
  const { ilYA, jourEnClair } = useTemps();
  const { dernierMessage } = d;
  return (
    <Appui
      onPress={onPress}
      accessibilityLabel={`${d.depart.nom} vers ${d.arrivee.nom}${d.nonLus ? `, ${pluriel(d.nonLus, 'message non lu', 'messages non lus')}` : ''}`}
      style={styles.ligne}
    >
      <View style={{ flexDirection: 'row', gap: 3 }}>
        <Borne couleur={d.depart.couleur} taille={30} />
        <Borne couleur={d.arrivee.couleur} taille={30} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte v="petit" numberOfLines={1}>
          {d.depart.nom} vers {d.arrivee.nom}
        </Texte>
        <Texte v="note" c="texteDoux" numberOfLines={1}>
          {jourEnClair(d.departPrevu)} à {heure(d.departPrevu)}, {pluriel(d.nbMembres, 'personne')}
        </Texte>
        <Texte v="note" c={d.nonLus ? 'texte' : 'texteDoux'} numberOfLines={1}>
          {dernierMessage
            ? `${dernierMessage.deMoi ? 'Toi' : dernierMessage.prenom} : ${dernierMessage.contenu}`
            : 'Dis bonjour à tes compagnons de route.'}
        </Texte>
      </View>
      <View style={{ alignItems: 'flex-end', gap: E.xs }}>
        {dernierMessage && (
          <Texte v="mini" c="texteDoux">
            {ilYA(dernierMessage.creeLe).replace('il y a ', '')}
          </Texte>
        )}
        {d.nonLus > 0 && <Pastille n={d.nonLus} />}
      </View>
    </Appui>
  );
}

const useStyles = creerStyles((c) => ({
  liste: { backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne, overflow: 'hidden' },
  ligne: {
    minHeight: 84,
    paddingHorizontal: E.l,
    paddingVertical: E.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    borderBottomWidth: 1,
    borderBottomColor: c.ligne,
    marginBottom: -1,
  },
}));
