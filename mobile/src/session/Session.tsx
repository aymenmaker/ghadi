import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { chargerAdresse, lireAdresse } from '@/api/adresse';
import { api, configurerJetons, estHorsLigne, type Jetons } from '@/api/client';
import type { MonProfil } from '@/api/types';
import { ecrireJetons, effacerJetons, lireJetons } from './stockage';

type ReponseConnexion = Jetons & { utilisateur: MonProfil };

export interface DonneesInscription {
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  genre: 'femme' | 'homme';
  etablissementId: number;
  motDePasse: string;
}

interface ValeurSession {
  /** « hors-ligne » : un compte est enregistré, mais le serveur ne répond pas. */
  etat: 'chargement' | 'hors-ligne' | 'pret';
  /** Relance la lecture du compte, après une panne ou un changement d'adresse. */
  reessayer: () => Promise<void>;
  /** L'adresse du serveur utilisée en ce moment. */
  adresse: string;
  /** null = personne n'est connecté. */
  profil: MonProfil | null;
  connecter: (email: string, motDePasse: string) => Promise<void>;
  inscrire: (donnees: DonneesInscription) => Promise<void>;
  changerMotDePasse: (ancien: string, nouveau: string) => Promise<void>;
  deconnecter: () => Promise<void>;
  mettreAJourProfil: (profil: MonProfil) => void;
}

const ContexteSession = createContext<ValeurSession | null>(null);

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<ValeurSession['etat']>('chargement');
  const [profil, setProfil] = useState<MonProfil | null>(null);
  const [adresse, setAdresse] = useState(lireAdresse);
  const cache = useQueryClient();

  /** Oublie tout : jetons, profil et données en mémoire du compte précédent. */
  const fermer = useCallback(() => {
    configurerJetons(null);
    void effacerJetons();
    cache.clear();
    setProfil(null);
  }, [cache]);

  /** Si un jeton est enregistré, on retrouve son compte sans redemander le mot de passe. */
  const reprendre = useCallback(async () => {
    setAdresse(lireAdresse());
    const jetons = await lireJetons();
    configurerJetons(jetons, (nouveaux) => {
      if (nouveaux) void ecrireJetons(nouveaux);
      else fermer();
    });
    if (!jetons) return setEtat('pret');
    try {
      setProfil(await api.get<MonProfil>('/auth/moi'));
      setEtat('pret');
    } catch (erreur) {
      if (estHorsLigne(erreur)) return setEtat('hors-ligne');
      fermer();
      setEtat('pret');
    }
  }, [fermer]);

  useEffect(() => {
    void chargerAdresse().then(reprendre);
  }, [reprendre]);

  const ouvrir = async ({ utilisateur, ...jetons }: ReponseConnexion) => {
    configurerJetons(jetons);
    await ecrireJetons(jetons);
    setProfil(utilisateur);
    setEtat('pret');
  };

  const valeur: ValeurSession = {
    etat,
    profil,
    reessayer: reprendre,
    adresse,
    connecter: async (email, motDePasse) =>
      ouvrir(await api.post<ReponseConnexion>('/auth/connexion', { email, motDePasse })),
    inscrire: async (donnees) => ouvrir(await api.post<ReponseConnexion>('/auth/inscription', donnees)),
    changerMotDePasse: async (ancien, nouveau) =>
      ouvrir(await api.patch<ReponseConnexion>('/auth/mot-de-passe', { ancien, nouveau })),
    deconnecter: async () => {
      const jetons = await lireJetons();
      if (jetons) {
        await api.post('/auth/deconnexion', { jetonRafraichissement: jetons.jetonRafraichissement }).catch(() => {});
      }
      fermer();
    },
    mettreAJourProfil: setProfil,
  };

  return <ContexteSession value={valeur}>{children}</ContexteSession>;
}

export function useSession(): ValeurSession {
  const valeur = use(ContexteSession);
  if (!valeur) throw new Error('useSession doit être utilisé dans <FournisseurSession>.');
  return valeur;
}

/** Mon profil, dans les écrans où l'on est forcément connecté. */
export function useMonProfil(): MonProfil {
  const { profil } = useSession();
  if (!profil) throw new Error('Cet écran demande une connexion.');
  return profil;
}

/** L'administrateur a son propre espace, et des en-têtes jaunes partout. */
export const useEstAdmin = () => useSession().profil?.role === 'admin';
