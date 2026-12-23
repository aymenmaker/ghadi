import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const CLE = 'ghadi.serveur';
const PORT = 4000;

/**
 * L'adresse du serveur, trouvée toute seule dans la plupart des cas.
 *
 * Pendant le développement, le téléphone télécharge l'application depuis ton ordinateur :
 * il connaît donc déjà son adresse IP. L'API est sur le même ordinateur, au port 4000.
 */
function deviner(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'web') return `http://${window.location.hostname}:${PORT}`;
  const ordinateur = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${ordinateur ?? 'localhost'}:${PORT}`;
}

let adresse = deviner();
export const adresseDevinee = adresse;

/** À appeler une fois au démarrage : reprend l'adresse écrite à la main, si elle existe. */
export async function chargerAdresse() {
  adresse = (await AsyncStorage.getItem(CLE)) ?? adresseDevinee;
}

export const lireAdresse = () => adresse;

/** « 192.168.1.20 » devient « http://192.168.1.20:4000 ». */
export function normaliserAdresse(saisie: string): string {
  let texte = saisie.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(texte)) texte = `http://${texte}`;
  return /:\d+$/.test(texte) || texte.startsWith('https://') ? texte : `${texte}:${PORT}`;
}

export async function changerAdresse(nouvelle: string | null) {
  adresse = nouvelle ?? adresseDevinee;
  if (nouvelle) await AsyncStorage.setItem(CLE, nouvelle);
  else await AsyncStorage.removeItem(CLE);
}

/** Abandonne une requête trop longue, au lieu d'attendre sans fin. */
export function signalApres(millisecondes: number): AbortSignal {
  const controleur = new AbortController();
  setTimeout(() => controleur.abort(), millisecondes);
  return controleur.signal;
}

/** Vrai si un serveur Ghadi répond à cette adresse. */
export async function testerAdresse(url: string): Promise<boolean> {
  try {
    const reponse = await fetch(`${url}/api/sante`, { signal: signalApres(5000) });
    return reponse.ok && (await reponse.json()).service === 'ghadi';
  } catch {
    return false;
  }
}
