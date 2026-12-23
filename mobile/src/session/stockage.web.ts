import type { Jetons } from '@/api/client';

/** SecureStore n'existe pas dans un navigateur : cette version sert seulement à tester sur ordinateur. */
const CLE = 'ghadi.jetons';

export async function lireJetons(): Promise<Jetons | null> {
  try {
    const texte = localStorage.getItem(CLE);
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
}

export async function ecrireJetons(jetons: Jetons) {
  localStorage.setItem(CLE, JSON.stringify(jetons));
}

export async function effacerJetons() {
  localStorage.removeItem(CLE);
}
