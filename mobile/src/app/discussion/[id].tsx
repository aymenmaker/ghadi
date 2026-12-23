import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import SendHorizontal from 'lucide-react-native/icons/send-horizontal';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Platform, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/api/client';
import { cleMessages, useMessagesTrajet, useTrajet } from '@/api/requetes';
import type { Message } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur, EtatVide } from '@/composants/Etats';
import { useMessages } from '@/composants/Messages';
import { useMonProfil } from '@/session/Session';
import { useSocket } from '@/session/TempsReel';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, SANS_CONTOUR, useCouleurs } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';

/** « Yassine écrit… » disparaît après 3 secondes sans nouvelle frappe. */
const DUREE_ECRITURE_MS = 3000;

export default function PageDiscussion() {
  const routeur = useRouter();
  const trajetId = Number(useLocalSearchParams<{ id: string }>().id);
  const moi = useMonProfil();
  const cache = useQueryClient();
  const { annoncerErreur } = useMessages();
  const trajet = useTrajet(trajetId).data;
  const messages = useMessagesTrajet(trajetId);
  const socket = useSocket();
  const [quiEcrit, setQuiEcrit] = useState('');
  const dernierId = messages.data?.at(-1)?.id;

  // Entre dans le salon du trajet, et en sort quand on quitte l'écran.
  useEffect(() => {
    if (!socket) return;
    let minuterie: ReturnType<typeof setTimeout>;
    const rejoindre = () => socket.emit('discussion:rejoindre', trajetId, () => {});
    const surEcriture = (info: { trajetId: number; prenom: string }) => {
      if (info.trajetId !== trajetId) return;
      setQuiEcrit(info.prenom);
      clearTimeout(minuterie);
      minuterie = setTimeout(() => setQuiEcrit(''), DUREE_ECRITURE_MS);
    };
    // Le message attendu est arrivé : plus besoin de dire que la personne écrit.
    const surMessage = (message: Message) => {
      if (message.trajetId === trajetId) setQuiEcrit('');
    };
    if (socket.connected) rejoindre();
    socket.on('connect', rejoindre); // et à nouveau après une coupure
    socket.on('ecriture', surEcriture);
    socket.on('message', surMessage);
    return () => {
      clearTimeout(minuterie);
      socket.off('connect', rejoindre);
      socket.off('ecriture', surEcriture);
      socket.off('message', surMessage);
      socket.emit('discussion:quitter', trajetId);
    };
  }, [socket, trajetId]);

  // À chaque nouveau message affiché, on dit au serveur que tout est lu.
  useEffect(() => {
    if (!dernierId) return;
    void api
      .post(`/discussions/${trajetId}/lu`)
      .then(() => Promise.all(['compteurs', 'discussions'].map((cle) => cache.invalidateQueries({ queryKey: [cle] }))))
      .catch(() => {});
  }, [dernierId, trajetId, cache]);

  const envoyer = async (contenu: string): Promise<boolean> => {
    try {
      const message = await api.post<Message>(`/discussions/${trajetId}/messages`, { contenu });
      // Le même message peut aussi arriver par le temps réel : on évite le doublon.
      cache.setQueryData<Message[]>(cleMessages(trajetId), (anciens = []) =>
        anciens.some((m) => m.id === message.id) ? anciens : [...anciens, message],
      );
      return true;
    } catch (erreur) {
      annoncerErreur(erreur);
      return false;
    }
  };

  return (
    <Ecran
      titre={trajet ? `${trajet.depart.nom} vers ${trajet.arrivee.nom}` : 'Discussion'}
      retour="fleche"
      defiler={false}
      droite={<Bouton titre="Trajet" genre="discret" petit onPress={() => routeur.push(`/trajet/${trajetId}`)} />}
    >
      {messages.isError ? (
        <EtatErreur erreur={messages.error} onReessayer={messages.refetch} />
      ) : !messages.data ? (
        <Chargement />
      ) : messages.data.length === 0 ? (
        <EtatVide
          titre="Personne n’a encore écrit"
          texte="Dis bonjour, et précise où tu attends la voiture."
        />
      ) : (
        <Fil messages={messages.data} monId={moi.id} conducteurId={trajet?.conducteur.id} />
      )}
      <Texte v="note" c="texteDoux" style={{ paddingHorizontal: E.l, height: 22 }} accessibilityLiveRegion="polite">
        {quiEcrit && `${quiEcrit} écrit…`}
      </Texte>
      <Redaction onEnvoyer={envoyer} onEcrire={() => socket?.emit('ecriture', trajetId)} />
    </Ecran>
  );
}

function Fil({ messages, monId, conducteurId }: { messages: Message[]; monId: number; conducteurId?: number }) {
  // Une liste « inversée » commence en bas : le dernier message est toujours visible.
  const inverses = [...messages].reverse();
  return (
    <FlatList
      inverted
      data={inverses}
      keyExtractor={(message) => String(message.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: E.l, paddingVertical: E.m }}
      renderItem={({ item, index }) => {
        const avant = inverses[index + 1];
        return (
          <Bulle
            message={item}
            deMoi={item.expediteur.id === monId}
            conducteur={item.expediteur.id === conducteurId}
            nouveauJour={!avant || avant.creeLe.slice(0, 10) !== item.creeLe.slice(0, 10)}
            memePersonne={avant?.expediteur.id === item.expediteur.id}
          />
        );
      }}
    />
  );
}

interface PropsBulle {
  message: Message;
  deMoi: boolean;
  conducteur: boolean;
  nouveauJour: boolean;
  /** Le message d'avant vient de la même personne : on ne répète pas son nom. */
  memePersonne: boolean;
}

function Bulle({ message, deMoi, conducteur, nouveauJour, memePersonne }: PropsBulle) {
  const styles = useStyles();
  const { jourEnClair } = useTemps();
  const { expediteur } = message;
  const debut = nouveauJour || !memePersonne;
  return (
    <View>
      {nouveauJour && (
        <Texte v="note" c="texteDoux" centre style={{ paddingVertical: E.m }}>
          {jourEnClair(message.creeLe)}
        </Texte>
      )}
      <View style={[styles.rangee, deMoi && { justifyContent: 'flex-end' }, { marginTop: debut ? E.m : 3 }]}>
        {!deMoi && (
          <View style={{ width: 32 }}>
            {debut && <Avatar prenom={expediteur.prenom} photoUrl={expediteur.photoUrl} taille={32} />}
          </View>
        )}
        <View style={[styles.bulle, deMoi ? styles.bulleMoi : styles.bulleAutre]}>
          {!deMoi && debut && (
            <Texte v="note" c="texteDoux">
              {expediteur.prenom}
              {conducteur && ', au volant'}
            </Texte>
          )}
          <Texte c={deMoi ? 'surAction' : 'texte'}>{message.contenu}</Texte>
          <Texte v="mini" c={deMoi ? 'surAction' : 'texteDoux'} style={{ alignSelf: 'flex-end', opacity: deMoi ? 0.75 : 1 }}>
            {heure(message.creeLe)}
          </Texte>
        </View>
      </View>
    </View>
  );
}

function Redaction({ onEnvoyer, onEcrire }: { onEnvoyer: (contenu: string) => Promise<boolean>; onEcrire: () => void }) {
  const c = useCouleurs();
  const styles = useStyles();
  const marges = useSafeAreaInsets();
  const [texte, setTexte] = useState('');
  const [occupe, setOccupe] = useState(false);
  const dernierSignal = useRef(0);
  const vide = texte.trim() === '';

  const envoyer = async () => {
    if (vide || occupe) return;
    setOccupe(true);
    if (await onEnvoyer(texte.trim())) setTexte('');
    setOccupe(false);
  };

  return (
    <View style={[styles.redaction, { paddingBottom: Math.max(marges.bottom, E.m) }]}>
      <TextInput
        value={texte}
        onChangeText={(nouveau) => {
          setTexte(nouveau);
          // Un signal par seconde suffit pour dire « j'écris ».
          if (nouveau && Date.now() - dernierSignal.current > 1000) {
            dernierSignal.current = Date.now();
            onEcrire();
          }
        }}
        placeholder="Écris un message"
        placeholderTextColor={c.texteDoux}
        accessibilityLabel="Écris un message"
        multiline
        maxLength={1000}
        // Sur ordinateur, la touche Entrée envoie le message.
        onKeyPress={(e) => {
          if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter') {
            e.preventDefault();
            void envoyer();
          }
        }}
        style={styles.saisie}
      />
      <Appui
        onPress={() => void envoyer()}
        disabled={vide || occupe}
        accessibilityLabel="Envoyer"
        style={[styles.envoyer, vide && { opacity: 0.35 }]}
      >
        <SendHorizontal size={21} color={c.surAction} />
      </Appui>
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  rangee: { flexDirection: 'row', gap: E.s },
  bulle: { maxWidth: '78%', paddingHorizontal: E.m, paddingVertical: E.s, borderRadius: R.carte },
  bulleMoi: { backgroundColor: c.action, borderBottomRightRadius: 3 },
  bulleAutre: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.ligne, borderBottomLeftRadius: 3 },
  redaction: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: E.s,
    paddingHorizontal: E.l,
    paddingTop: E.m,
    backgroundColor: c.surface,
    borderTopWidth: 1,
    borderTopColor: c.ligne,
  },
  saisie: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    paddingHorizontal: E.m + 2,
    paddingVertical: 11,
    fontFamily: 'Barlow_400Regular',
    fontSize: 16,
    color: c.texte,
    backgroundColor: c.creux,
    borderRadius: R.carte,
    borderWidth: 1,
    borderColor: c.ligne,
    ...SANS_CONTOUR,
  },
  envoyer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.action,
  },
}));
