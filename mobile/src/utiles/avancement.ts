import type { Trajet } from '@/api/types';
import { lireDate } from './dates';

/**
 * De 0 à 1 : la part du trajet déjà faite, estimée avec l'heure du départ.
 * On s'arrête à 0,98 : seul le conducteur dit que la voiture est arrivée.
 */
export function avancement({ demarreLe, dureeMin }: Pick<Trajet, 'demarreLe' | 'dureeMin'>, maintenant: Date): number {
  if (!demarreLe) return 0;
  const minutes = (maintenant.getTime() - lireDate(demarreLe).getTime()) / 60_000;
  return Math.min(0.98, Math.max(0, minutes / dureeMin));
}
