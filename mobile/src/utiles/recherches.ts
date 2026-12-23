import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { VilleCourte } from '@/api/types';

/** La dernière ligne cherchée, gardée sur le téléphone : un étudiant fait souvent le même trajet. */
export interface LigneChoisie {
  depart: VilleCourte | null;
  arrivee: VilleCourte | null;
}

const CLE = 'ghadi.derniereLigne';

export function useDerniereLigne() {
  const [ligne, setLigne] = useState<LigneChoisie>({ depart: null, arrivee: null });

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((texte) => {
        if (texte) setLigne(JSON.parse(texte));
      })
      .catch(() => {});
  }, []);

  const changer = (nouvelle: LigneChoisie) => {
    setLigne(nouvelle);
    if (nouvelle.depart && nouvelle.arrivee) void AsyncStorage.setItem(CLE, JSON.stringify(nouvelle));
  };
  return [ligne, changer] as const;
}
