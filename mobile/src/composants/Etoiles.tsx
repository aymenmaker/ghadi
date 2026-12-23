import Star from 'lucide-react-native/icons/star';
import { View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { note } from '@/utiles/texte';
import { vibrer } from '@/utiles/vibrer';
import { Appui } from './Appui';

/** « ★ 4,6 (28) », ou « Nouveau » sans avis. */
export function NoteMoyenne({ valeur, nbAvis }: { valeur: number; nbAvis: number }) {
  const c = useCouleurs();
  if (nbAvis === 0) {
    return (
      <Texte v="note" c="texteDoux">
        Nouveau
      </Texte>
    );
  }
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: E.xs }}
      accessibilityLabel={`${note(valeur)} sur 5, ${nbAvis} avis`}
    >
      <Star size={15} color={c.sombre ? c.balise : '#C98F00'} fill={c.balise} />
      <Texte v="note">{note(valeur)}</Texte>
      <Texte v="note" c="texteDoux">
        ({nbAvis})
      </Texte>
    </View>
  );
}

/** Cinq étoiles, à toucher pour donner une note ou simplement à lire. */
export function Etoiles({ valeur, onChange, taille = 18 }: { valeur: number; onChange?: (n: number) => void; taille?: number }) {
  const c = useCouleurs();
  return (
    <View style={{ flexDirection: 'row', gap: onChange ? E.s : 2 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const etoile = (
          <Star
            size={taille}
            color={n <= valeur ? (c.sombre ? c.balise : '#C98F00') : c.ligne}
            fill={n <= valeur ? c.balise : 'transparent'}
          />
        );
        if (!onChange) return <View key={n}>{etoile}</View>;
        return (
          <Appui
            key={n}
            hitSlop={6}
            accessibilityLabel={`${n} étoile${n > 1 ? 's' : ''}`}
            accessibilityState={{ selected: n === valeur }}
            onPress={() => {
              vibrer.choix();
              onChange(n);
            }}
          >
            {etoile}
          </Appui>
        );
      })}
    </View>
  );
}
