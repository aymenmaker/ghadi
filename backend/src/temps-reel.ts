import type { Server as ServeurHttp } from 'node:http';
import { Server } from 'socket.io';
import { lireJetonAcces, type Identite } from './securite.ts';

/** Les événements que le serveur envoie aux téléphones. */
interface VersMobile {
  notification: (notification: unknown) => void;
  message: (message: unknown) => void;
  ecriture: (qui: { trajetId: number; utilisateurId: number; prenom: string }) => void;
  /** « Ce trajet a changé » : l'application recharge ses données. */
  trajet: (info: { trajetId: number }) => void;
  /** Pour l'administrateur : « il s'est passé quelque chose ». L'annonce est affichée si elle existe. */
  poste: (annonce: AnnoncePoste | null) => void;
  sessionFermee: () => void;
}

export interface AnnoncePoste {
  titre: string;
  corps: string;
}

/** Les événements que les téléphones envoient au serveur. */
interface VersServeur {
  'discussion:rejoindre': (trajetId: number, reponse: (accepte: boolean) => void) => void;
  'discussion:quitter': (trajetId: number) => void;
  ecriture: (trajetId: number) => void;
}

interface DonneesSocket {
  moi: Identite;
  prenom: string;
}

type ServeurTempsReel = Server<VersServeur, VersMobile, Record<string, never>, DonneesSocket>;

let io: ServeurTempsReel | undefined;

/** Fournies par le module « messages », pour ne pas mélanger le temps réel et le SQL. */
interface Dependances {
  lirePrenom: (utilisateurId: number) => Promise<string>;
  estMembre: (trajetId: number, utilisateurId: number) => Promise<boolean>;
}

const salonUtilisateur = (id: number) => `utilisateur:${id}`;
const salonDiscussion = (trajetId: number) => `discussion:${trajetId}`;
/** Le salon des administrateurs. Le rôle vient du jeton signé : un étudiant ne peut pas y entrer. */
const SALON_POSTE = 'poste';

export function demarrerTempsReel(serveur: ServeurHttp, { lirePrenom, estMembre }: Dependances): ServeurTempsReel {
  io = new Server(serveur, { cors: { origin: '*' } });

  // On refuse la connexion si le jeton est absent ou faux, comme pour l'API REST.
  io.use(async (socket, suite) => {
    const moi = lireJetonAcces(String(socket.handshake.auth.jeton ?? ''));
    if (!moi) return suite(new Error('NON_CONNECTE'));
    socket.data.moi = moi;
    socket.data.prenom = await lirePrenom(moi.id);
    suite();
  });

  io.on('connection', (socket) => {
    const { moi, prenom } = socket.data;
    // Chaque personne a son salon privé : ses notifications arrivent sur tous ses téléphones.
    void socket.join(salonUtilisateur(moi.id));
    if (moi.role === 'admin') void socket.join(SALON_POSTE);

    socket.on('discussion:rejoindre', async (trajetId, reponse) => {
      const accepte = Number.isInteger(trajetId) && (await estMembre(trajetId, moi.id));
      if (accepte) await socket.join(salonDiscussion(trajetId));
      if (typeof reponse === 'function') reponse(accepte);
    });

    socket.on('discussion:quitter', (trajetId) => {
      void socket.leave(salonDiscussion(trajetId));
    });

    socket.on('ecriture', (trajetId) => {
      // socket.to() = tout le monde dans le salon, sauf moi. Et seulement si je suis dans le salon.
      if (!socket.rooms.has(salonDiscussion(trajetId))) return;
      socket.to(salonDiscussion(trajetId)).emit('ecriture', { trajetId, utilisateurId: moi.id, prenom });
    });
  });

  return io;
}

// Ces fonctions ne font rien si le temps réel n'est pas démarré (par exemple pendant les tests).

export function envoyerNotification(utilisateurId: number, notification: unknown) {
  io?.to(salonUtilisateur(utilisateurId)).emit('notification', notification);
}

export function envoyerMessage(trajetId: number, membres: number[], message: unknown) {
  // Le message va aussi dans les salons privés, pour mettre à jour le compteur de non lus.
  io?.to([salonDiscussion(trajetId), ...membres.map(salonUtilisateur)]).emit('message', message);
}

export function signalerChangementTrajet(trajetId: number, utilisateurs: number[]) {
  if (utilisateurs.length) io?.to(utilisateurs.map(salonUtilisateur)).emit('trajet', { trajetId });
  prevenirPoste();
}

/** Le poste de contrôle recharge ses chiffres, sa carte et son journal. */
export function prevenirPoste(annonce: AnnoncePoste | null = null) {
  io?.to(SALON_POSTE).emit('poste', annonce);
}

export function fermerSessions(utilisateurId: number) {
  io?.to(salonUtilisateur(utilisateurId)).emit('sessionFermee');
  io?.in(salonUtilisateur(utilisateurId)).disconnectSockets(true);
}
