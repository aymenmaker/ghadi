import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { createContext, use, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { lireJetonAcces, renouvelerJetons } from '@/api/client';
import { cleMessages } from '@/api/requetes';
import type { AnnoncePoste, Message, Notification } from '@/api/types';
import { useMessages } from '@/composants/Messages';
import { vibrer } from '@/utiles/vibrer';
import { useSession } from './Session';

const ContexteSocket = createContext<Socket | null>(null);
const ContexteEnDirect = createContext<boolean | null>(null);

/** La connexion temps réel, ou null si elle n'est pas encore ouverte. */
export const useSocket = () => use(ContexteSocket);

/** Vrai si le serveur peut nous parler, faux après une coupure, null pendant la première connexion. */
export const useEnDirect = () => use(ContexteEnDirect);

/**
 * Garde une connexion ouverte avec le serveur (Socket.IO).
 * Le serveur dit seulement « ceci a changé » ; l'application recharge alors les données concernées.
 */
export function FournisseurTempsReel({ children }: { children: ReactNode }) {
  const { profil, adresse, deconnecter } = useSession();
  const { annoncer } = useMessages();
  const routeur = useRouter();
  const cache = useQueryClient();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [enDirect, setEnDirect] = useState<boolean | null>(null);
  const monId = profil?.id;

  // useEffectEvent : ces fonctions lisent toujours les dernières valeurs, sans rouvrir la connexion.
  const montrer = useEffectEvent(({ titre, corps, trajetId }: Notification) =>
    annoncer({ titre, corps, onPress: trajetId ? () => routeur.push(`/trajet/${trajetId}`) : undefined }),
  );
  const montrerAnnonce = useEffectEvent(({ titre, corps }: AnnoncePoste) =>
    annoncer({ titre, corps, onPress: () => routeur.navigate('/admin/signalements') }),
  );
  const fermerSession = useEffectEvent(() => {
    void deconnecter();
    annoncer({ titre: 'Ton compte a été bloqué', corps: "Contacte l'administrateur." });
  });

  useEffect(() => {
    if (!monId) return;

    const nouveau = io(adresse, {
      transports: ['websocket'],
      // Appelée à chaque reconnexion : on envoie toujours le jeton le plus récent.
      auth: (envoyer) => envoyer({ jeton: lireJetonAcces() }),
    });
    const recharger = (...cles: string[]) => {
      for (const cle of cles) void cache.invalidateQueries({ queryKey: [cle] });
    };

    nouveau.on('connect', () => {
      setSocket(nouveau);
      setEnDirect(true);
    });
    nouveau.on('disconnect', () => setEnDirect(false));

    nouveau.on('connect_error', async (erreur) => {
      // Le jeton a expiré pendant que l'application dormait.
      if (erreur.message === 'NON_CONNECTE' && (await renouvelerJetons().catch(() => false))) nouveau.connect();
      else setEnDirect(false);
    });

    // Après une coupure, on a peut-être manqué des événements.
    nouveau.io.on('reconnect', () => recharger('notifications', 'compteurs', 'discussions', 'trajets', 'reservations', 'admin'));

    nouveau.on('notification', (notification: Notification) => {
      recharger('notifications', 'compteurs', 'trajets', 'reservations', 'avis');
      vibrer.succes();
      montrer(notification);
    });

    nouveau.on('message', (message: Message) => {
      // On ajoute le message à la discussion ouverte, sans attendre de rechargement.
      cache.setQueryData<Message[]>(cleMessages(message.trajetId), (anciens) =>
        anciens && !anciens.some((m) => m.id === message.id) ? [...anciens, message] : anciens,
      );
      recharger('discussions', 'compteurs');
    });

    nouveau.on('trajet', () => recharger('trajets', 'reservations'));

    // Reçu seulement par un administrateur : quelque chose a changé sur la plateforme.
    nouveau.on('poste', (annonce: AnnoncePoste | null) => {
      recharger('admin', 'trajets');
      if (!annonce) return;
      vibrer.succes();
      montrerAnnonce(annonce);
    });

    nouveau.on('sessionFermee', () => fermerSession());

    // Quand on rouvre l'application, on se reconnecte tout de suite au lieu d'attendre.
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active' && !nouveau.connected) nouveau.connect();
    });

    return () => {
      abonnement.remove();
      nouveau.disconnect();
      setSocket(null);
      setEnDirect(null);
    };
  }, [monId, adresse, cache]);

  return (
    <ContexteSocket value={socket}>
      <ContexteEnDirect value={enDirect}>{children}</ContexteEnDirect>
    </ContexteSocket>
  );
}
