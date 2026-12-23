import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import type { Evenement } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { pluriel } from '@/utiles/texte';
import { Appui } from '../Appui';
import { Quand, useStylesRegistre } from './Bloc';

/** Ce que la personne a fait. Le nom est écrit avant, en gras. */
function raconter({ genre, detail, nb }: Evenement): string {
  switch (genre) {
    case 'inscription':
      return `s’inscrit${detail ? `, ${detail}` : ''}`;
    case 'publication':
      return nb > 1 ? `publie ${nb} trajets, ${detail}` : `publie ${detail}`;
    case 'demande':
      return `demande ${pluriel(nb, 'place')}, ${detail}`;
    case 'reservation':
      return `réserve ${pluriel(nb, 'place')}, ${detail}`;
    case 'depart':
      return `part, ${detail}`;
    case 'arrivee':
      return `arrive, ${detail}`;
    case 'annulation':
      return `ne part plus, ${detail}`;
    case 'signalement':
      return `signale ${detail}`;
  }
}

/** Les derniers événements de la plateforme. Une nouvelle ligne arrive sans recharger la page. */
export function Journal({ evenements }: { evenements: Evenement[] }) {
  const routeur = useRouter();
  const registre = useStylesRegistre();

  const ouvrir = (e: Evenement) => {
    if (e.genre === 'signalement') routeur.navigate('/admin/signalements');
    else if (e.trajetId) routeur.push(`/trajet/${e.trajetId}`);
    else routeur.push(`/utilisateur/${e.personne.id}`);
  };

  return evenements.map((e) => (
    <Appui key={`${e.genre}-${e.quand}-${e.personne.id}-${e.trajetId}`} onPress={() => ouvrir(e)} style={[registre.ligne, styles.ligne]}>
      <Quand date={e.quand} v="petit" avecJour />
      <Texte v="note" style={{ flex: 1 }}>
        <Texte v="note" style={styles.nom}>
          {e.personne.nom}
        </Texte>{' '}
        {raconter(e)}
      </Texte>
    </Appui>
  ));
}

const styles = StyleSheet.create({
  ligne: { minHeight: 48, alignItems: 'flex-start', paddingVertical: E.s + 2 },
  nom: { fontFamily: 'Barlow_600SemiBold' },
});
