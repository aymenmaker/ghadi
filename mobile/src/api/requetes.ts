import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { api } from './client';
import type {
  Alerte,
  AvisADonner,
  Compteurs,
  Discussion,
  Etablissement,
  EtudiantAdmin,
  Impact,
  Itineraire,
  LignePopulaire,
  Message,
  MonTrajet,
  Notification,
  PeriodeTrajets,
  Poste,
  ProchainTrajet,
  ProfilPublic,
  Reseau,
  Reservation,
  ResultatRecherche,
  Signalement,
  TrajetAdmin,
  TrajetDetail,
  Vehicule,
} from './types';

/**
 * Toutes les lectures de l'API, une fonction par type de données.
 *
 * React Query garde chaque réponse en mémoire sous une « clé ». Quand une donnée change
 * (réservation, message…), on invalide la clé, et tous les écrans concernés se mettent à jour.
 */

const JAMAIS_PERIME = { staleTime: Infinity, gcTime: Infinity };

export const useReseau = () =>
  useQuery({ queryKey: ['reseau'], queryFn: () => api.get<Reseau>('/reseau'), ...JAMAIS_PERIME });

export const useEtablissements = () =>
  useQuery({ queryKey: ['etablissements'], queryFn: () => api.get<Etablissement[]>('/etablissements'), ...JAMAIS_PERIME });

export const useItineraire = (depart?: number, arrivee?: number) =>
  useQuery({
    queryKey: ['itineraire', depart, arrivee],
    queryFn: () => api.get<Itineraire>(`/itineraires?depart=${depart}&arrivee=${arrivee}`),
    enabled: !!depart && !!arrivee && depart !== arrivee,
    ...JAMAIS_PERIME,
  });

export interface FiltresRecherche {
  depart: number;
  arrivee: number;
  date: string;
  places: number;
  tri: 'heure' | 'prix' | 'note';
  femmes: boolean;
  confirmationImmediate: boolean;
}

export const useRecherche = (filtres: FiltresRecherche) =>
  useQuery({
    queryKey: ['trajets', 'recherche', filtres],
    queryFn: () => {
      const parametres = Object.entries(filtres).map(([nom, valeur]) => `${nom}=${valeur}`);
      return api.get<ResultatRecherche>(`/trajets/recherche?${parametres.join('&')}`);
    },
    // Quand on change un filtre, on garde l'ancienne liste à l'écran pendant le chargement.
    placeholderData: (precedent) => precedent,
  });

export const useLignesPopulaires = () =>
  useQuery({ queryKey: ['trajets', 'populaires'], queryFn: () => api.get<LignePopulaire[]>('/trajets/populaires') });

export const useProchainTrajet = () =>
  useQuery({
    queryKey: ['trajets', 'prochain'],
    queryFn: async () => (await api.get<{ trajet: ProchainTrajet | null }>('/trajets/prochain')).trajet,
  });

export const useMesTrajets = () =>
  useQuery({ queryKey: ['trajets', 'miens'], queryFn: () => api.get<MonTrajet[]>('/trajets/miens') });

export const useTrajet = (id: number) =>
  useQuery({ queryKey: ['trajets', 'detail', id], queryFn: () => api.get<TrajetDetail>(`/trajets/${id}`) });

export const useMesReservations = () =>
  useQuery({ queryKey: ['reservations'], queryFn: () => api.get<Reservation[]>('/reservations') });

export const useReservation = (id: number) =>
  useQuery({ queryKey: ['reservations', id], queryFn: () => api.get<Reservation>(`/reservations/${id}`) });

export const useVehicules = () =>
  useQuery({ queryKey: ['vehicules'], queryFn: () => api.get<Vehicule[]>('/vehicules') });

export const useDiscussions = () =>
  useQuery({ queryKey: ['discussions'], queryFn: () => api.get<Discussion[]>('/discussions') });

export const cleMessages = (trajetId: number) => ['messages', trajetId];
export const useMessagesTrajet = (trajetId: number) =>
  useQuery({
    queryKey: cleMessages(trajetId),
    queryFn: () => api.get<Message[]>(`/discussions/${trajetId}/messages`),
  });

export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api.get<Notification[]>('/notifications') });

export const useCompteurs = () =>
  useQuery({ queryKey: ['compteurs'], queryFn: () => api.get<Compteurs>('/notifications/compteurs') });

export const useAlertes = () =>
  useQuery({ queryKey: ['alertes'], queryFn: () => api.get<Alerte[]>('/alertes') });

export const useAvisADonner = () =>
  useQuery({ queryKey: ['avis'], queryFn: () => api.get<AvisADonner[]>('/avis/a-donner') });

export const useProfilPublic = (id: number) =>
  useQuery({ queryKey: ['utilisateurs', id], queryFn: () => api.get<ProfilPublic>(`/utilisateurs/${id}`) });

export const useImpact = () => useQuery({ queryKey: ['impact'], queryFn: () => api.get<Impact>('/profil/impact') });

export const usePoste = () =>
  useQuery({
    queryKey: ['admin', 'poste'],
    queryFn: () => api.get<Poste>('/admin/poste'),
    // Le serveur prévient à chaque changement. Mais l'heure passe aussi quand il ne se passe rien.
    refetchInterval: 60_000,
  });

export const useTrajetsAdmin = (periode: PeriodeTrajets, recherche: string) =>
  useQuery({
    queryKey: ['admin', 'trajets', periode, recherche],
    queryFn: () => api.get<TrajetAdmin[]>(`/admin/trajets?periode=${periode}&recherche=${encodeURIComponent(recherche)}`),
    // On garde la liste affichée pendant la frappe, mais pas quand on change de période.
    placeholderData: (precedent, requete) => (requete?.queryKey[2] === periode ? precedent : undefined),
  });

export const useEtudiantsAdmin = (recherche: string) =>
  useQuery({
    queryKey: ['admin', 'etudiants', recherche],
    queryFn: () => api.get<EtudiantAdmin[]>(`/admin/utilisateurs?recherche=${encodeURIComponent(recherche)}`),
    placeholderData: (precedent) => precedent,
  });

export const useSignalements = (statut: Signalement['statut']) =>
  useQuery({
    queryKey: ['admin', 'signalements', statut],
    queryFn: () => api.get<Signalement[]>(`/admin/signalements?statut=${statut}`),
  });

interface Suites<Resultat> {
  onSuccess?: (resultat: Resultat) => unknown;
  onError?: (erreur: Error) => unknown;
}

/**
 * Une action qui modifie des données (réserver, publier, annuler…).
 * « rafraichir » est la liste des données à recharger quand elle réussit.
 */
export function useAction<Donnees = void, Resultat = unknown>(
  action: (donnees: Donnees) => Promise<Resultat>,
  rafraichir: string[],
) {
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: () => Promise.all(rafraichir.map((cle) => cache.invalidateQueries({ queryKey: [cle] }))),
  });

  // Le « mutate » de React Query oublie onSuccess et onError si le composant a disparu avant la réponse.
  // C'est fréquent ici : accepter une demande fait disparaître sa carte. La promesse, elle, va toujours au bout.
  const { mutateAsync } = mutation;
  const mutate = useCallback(
    (donnees: Donnees, { onSuccess, onError = () => {} }: Suites<Resultat> = {}) => {
      mutateAsync(donnees).then(onSuccess, onError);
    },
    [mutateAsync],
  );
  return { ...mutation, mutate };
}

/** Recharge les données quand on revient sur l'écran (mais pas à la première ouverture). */
export function useRechargerAuRetour(recharger: () => unknown) {
  const premiereFois = useRef(true);
  const fonction = useRef(recharger);
  useEffect(() => {
    fonction.current = recharger;
  });
  useFocusEffect(
    useCallback(() => {
      if (premiereFois.current) premiereFois.current = false;
      else void fonction.current();
    }, []),
  );
}
