import { useRouter } from 'expo-router';

/**
 * Revient à l'écran précédent.
 * S'il n'y en a pas (page rechargée dans un navigateur, notification ouverte directement), on va à l'accueil.
 */
export function useRetour() {
  const routeur = useRouter();
  return () => {
    if (routeur.canGoBack()) routeur.back();
    else routeur.replace('/');
  };
}
