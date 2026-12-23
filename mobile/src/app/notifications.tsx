import type { Href } from 'expo-router';
import { useRouter } from 'expo-router';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Check from 'lucide-react-native/icons/check';
import Flag from 'lucide-react-native/icons/flag';
import Hand from 'lucide-react-native/icons/hand';
import MapPin from 'lucide-react-native/icons/map-pin';
import Play from 'lucide-react-native/icons/play';
import Star from 'lucide-react-native/icons/star';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useNotifications } from '@/api/requetes';
import type { Notification, TypeNotification } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { useMonProfil } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { useTemps } from '@/utiles/horloge';

const ICONES: Record<TypeNotification, LucideIcon> = {
  demande: Hand,
  confirmation: Check,
  refus: X,
  annulation: X,
  modification: MapPin,
  depart: Play,
  arrivee: Flag,
  alerte: BellRing,
  avis: Star,
};

export default function Notifications() {
  const routeur = useRouter();
  const moi = useMonProfil();
  const requete = useNotifications();
  const { mutate: toutLire } = useAction(() => api.post('/notifications/lues'), ['compteurs']);

  // Ouvrir l'écran suffit pour tout marquer comme lu. Le point jaune reste visible cette fois-ci.
  const nonLues = requete.data?.some((n) => !n.lue);
  useEffect(() => {
    if (nonLues) toutLire();
  }, [nonLues, toutLire]);

  const destination = (n: Notification): Href | null => {
    if (n.type === 'avis') return `/utilisateur/${moi.id}`;
    if (n.type === 'arrivee') return '/avis';
    return n.trajetId ? `/trajet/${n.trajetId}` : null;
  };

  return (
    <Ecran
      titre="Notifications"
      retour="fleche"
      onRafraichir={requete.refetch}
      droite={<Bouton titre="Mes alertes" genre="discret" petit onPress={() => routeur.push('/alertes')} />}
    >
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : requete.data.length === 0 ? (
        <EtatVide
          titre="Rien de nouveau"
          texte="Les réponses des conducteurs et les alertes arrivent ici."
          action={{ titre: 'Créer une alerte', onPress: () => routeur.push('/alertes') }}
        />
      ) : (
        <Liste
          notifications={requete.data}
          onOuvrir={(n) => {
            const adresse = destination(n);
            if (adresse) routeur.push(adresse);
          }}
        />
      )}
    </Ecran>
  );
}

function Liste({ notifications, onOuvrir }: { notifications: Notification[]; onOuvrir: (n: Notification) => void }) {
  const c = useCouleurs();
  const styles = useStyles();
  const { ilYA } = useTemps();
  return (
    <View style={styles.liste}>
      {notifications.map((n) => {
        const Icone = ICONES[n.type];
        return (
          <Appui key={n.id} onPress={() => onOuvrir(n)} style={styles.ligne}>
            <View style={styles.icone}>
              <Icone size={20} color={c.texte} />
              {!n.lue && <View style={styles.point} accessibilityLabel="Nouveau" />}
            </View>
            <View style={{ flex: 1 }}>
              <Texte v="corpsFort">{n.titre}</Texte>
              <Texte v="note" c="texteDoux">
                {n.corps}
              </Texte>
              <Texte v="mini" c="texteDoux" style={{ marginTop: 2 }}>
                {ilYA(n.creeLe)}
              </Texte>
            </View>
          </Appui>
        );
      })}
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  liste: { backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne, overflow: 'hidden' },
  ligne: {
    padding: E.l,
    flexDirection: 'row',
    gap: E.m,
    borderBottomWidth: 1,
    borderBottomColor: c.ligne,
    marginBottom: -1,
  },
  icone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.creux,
  },
  point: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: c.balise,
    borderWidth: 2,
    borderColor: c.surface,
  },
}));
