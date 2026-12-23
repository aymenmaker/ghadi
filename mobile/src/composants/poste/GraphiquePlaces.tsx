import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Poste } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { E, useCouleurs } from '@/theme/Theme';
import { versJour } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { pluriel } from '@/utiles/texte';
import { vibrer } from '@/utiles/vibrer';

const HAUTEUR = 150;

/**
 * Pour chaque jour, les places proposées (toute la barre) et les places prises (la partie foncée).
 * On voit tout de suite si les voitures partent vides. Toucher un jour montre ses chiffres.
 */
export function GraphiquePlaces({ jours }: { jours: Poste['parJour'] }) {
  const c = useCouleurs();
  const { maintenant, jourEnClair } = useTemps();
  const aujourdhui = versJour(maintenant);
  const [jourChoisi, setJourChoisi] = useState<string | null>(null);
  const choisi = jours.find((j) => j.jour === (jourChoisi ?? aujourdhui)) ?? jours[0];
  const maximum = Math.max(1, ...jours.map((j) => j.places));
  const hauteurDe = (n: number) => (n ? Math.max(3, (n / maximum) * (HAUTEUR - 6)) : 0);
  const clair = c.sombre ? '#4A515D' : '#C9CED7';

  return (
    <View style={{ paddingHorizontal: E.l, gap: E.m }}>
      <View accessibilityLiveRegion="polite">
        <Texte v="moyen">{resumer(choisi)}</Texte>
        <Texte v="note" c="texteDoux">
          {jourEnClair(choisi.jour)}, {pluriel(choisi.trajets, 'trajet')}
        </Texte>
      </View>
      <View style={[styles.barres, { borderBottomColor: c.texte }]}>
        {jours.map((j) => {
          const actif = j.jour === choisi.jour;
          return (
            // Toute la colonne est sensible au toucher, pas seulement la barre.
            <Pressable
              key={j.jour}
              onPress={() => {
                vibrer.choix();
                setJourChoisi(j.jour);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${jourEnClair(j.jour)} : ${resumer(j)}`}
              accessibilityState={{ selected: actif }}
              style={styles.colonne}
            >
              <View style={[styles.barre, { height: hauteurDe(j.places), backgroundColor: clair }]}>
                <View style={{ height: hauteurDe(j.prises), backgroundColor: actif ? c.texte : c.sombre ? '#8A93A2' : '#7B8493' }} />
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', marginTop: -E.s }}>
        {jours.map((j) => (
          <Texte
            key={j.jour}
            v="mini"
            c={j.jour === choisi.jour ? 'texte' : 'texteDoux'}
            centre
            style={[{ flex: 1 }, j.jour === aujourdhui && { fontFamily: 'Barlow_600SemiBold' }]}
          >
            {Number(j.jour.slice(8))}
          </Texte>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: E.l }}>
        {[
          { couleur: c.sombre ? '#8A93A2' : '#7B8493', texte: 'Places prises' },
          { couleur: clair, texte: 'Places libres' },
        ].map(({ couleur, texte }) => (
          <View key={texte} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: couleur }} />
            <Texte v="mini" c="texteDoux">
              {texte}
            </Texte>
          </View>
        ))}
      </View>
    </View>
  );
}

const resumer = ({ prises, places }: Poste['parJour'][number]) =>
  places ? `${pluriel(prises, 'place prise', 'places prises')} sur ${places}` : 'Aucune place proposée';

const styles = StyleSheet.create({
  barres: { height: HAUTEUR, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1.5 },
  colonne: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  barre: { width: '64%', maxWidth: 26, justifyContent: 'flex-end', borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: 'hidden' },
});
