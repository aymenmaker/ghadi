import type { MotifSignalement } from '@/api/types';

export const MOTIFS: Record<MotifSignalement, string> = {
  conduite_dangereuse: 'Conduite dangereuse',
  comportement: 'Mauvais comportement',
  absence: 'Personne absente',
  faux_profil: 'Faux profil',
  autre: 'Autre',
};
