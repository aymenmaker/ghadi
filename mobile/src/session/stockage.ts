import * as SecureStore from 'expo-secure-store';
import type { Jetons } from '@/api/client';

/** Sur le téléphone, les jetons sont dans le coffre chiffré du système (Keychain ou Keystore). */
const CLE = 'ghadi.jetons';

export async function lireJetons(): Promise<Jetons | null> {
  try {
    const texte = await SecureStore.getItemAsync(CLE);
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null; // coffre illisible, par exemple après une restauration du téléphone
  }
}

export const ecrireJetons = (jetons: Jetons) => SecureStore.setItemAsync(CLE, JSON.stringify(jetons));
export const effacerJetons = () => SecureStore.deleteItemAsync(CLE).catch(() => {});
