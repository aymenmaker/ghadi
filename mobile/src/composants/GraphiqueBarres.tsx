import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { vibrer } from '@/utiles/vibrer';

export interface Barre {
  /** Le texte court sous la barre : « Juil », « 24 ». */
  etiquette: string;
  /** Le texte complet, lu par un lecteur d'écran et affiché au-dessus du graphique. */
  nom: string;
  valeur: number;
  /** Une barre plus claire : une période qui n'est pas encore finie. */
  claire?: boolean;
}

interface Props {
  barres: Barre[];
  /** Écrit une valeur avec son unité : « 799 km », « 1 trajet ». */
  ecrire: (valeur: number) => string;
  /** La barre sélectionnée au départ. */
  selection?: number;
  hauteur?: number;
}

/**
 * Un graphique en barres à une seule série.
 * On touche une barre pour lire sa valeur : elle devient foncée, les autres restent en gris.
 */
export function GraphiqueBarres({ barres, ecrire, selection = barres.length - 1, hauteur = 150 }: Props) {
  const c = useCouleurs();
  const [choisie, setChoisie] = useState(selection);
  const maximum = Math.max(1, ...barres.map((b) => b.valeur));
  const active = barres[choisie];
  const gris = c.sombre ? '#7C8595' : '#8C94A3';
  const grisClair = c.sombre ? '#4A515D' : '#C9CED7';

  return (
    <View style={{ gap: E.m }}>
      <View accessibilityLiveRegion="polite">
        <Texte v="note" c="texteDoux">
          {active.nom}
        </Texte>
        <Texte v="moyen">
          {ecrire(active.valeur)}
        </Texte>
      </View>
      <View style={{ height: hauteur, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: c.ligne }}>
        {barres.map((barre, i) => (
          // Toute la colonne est sensible au toucher, pas seulement la barre.
          <Pressable
            key={barre.nom}
            onPress={() => {
              vibrer.choix();
              setChoisie(i);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${barre.nom} : ${ecrire(barre.valeur)}`}
            accessibilityState={{ selected: i === choisie }}
            style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}
          >
            <View
              style={{
                width: '62%',
                maxWidth: 24,
                // Une petite valeur reste visible ; zéro ne dessine rien.
                height: barre.valeur ? Math.max(3, (barre.valeur / maximum) * (hauteur - 8)) : 0,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                backgroundColor: i === choisie ? c.texte : barre.claire ? grisClair : gris,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: -E.s }}>
        {barres.map((barre, i) => (
          <Texte key={barre.nom} v="mini" c={i === choisie ? 'texte' : 'texteDoux'} centre style={{ flex: 1 }} numberOfLines={1}>
            {barre.etiquette}
          </Texte>
        ))}
      </View>
    </View>
  );
}
