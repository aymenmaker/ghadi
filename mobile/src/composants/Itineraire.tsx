import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { Borne } from './Borne';
import { RouteVerticale } from './Route';

interface EtapeAffichee {
  ordre: number;
  ville: { nom: string; nomAr: string; couleur: string };
  km: number;
  heure?: string;
  /** false = la voiture passe, mais ne s'arrête pas. */
  arret?: boolean;
}

interface Props {
  etapes: EtapeAffichee[];
  /** Met en valeur une partie du trajet : de l'étape de montée à l'étape de descente. */
  segment?: { montee: number; descente: number };
  /** Un élément à droite de chaque étape (interrupteur, nombre de places…). */
  droite?: (etape: EtapeAffichee, position: number) => ReactNode;
  /** De 0 à 1 : où se trouve la voiture. */
  avancement?: number;
}

/** La route avec ses bornes kilométriques, du départ à l'arrivée. */
export function Itineraire({ etapes, segment, droite, avancement }: Props) {
  const total = etapes[etapes.length - 1]?.km ?? 1;

  return (
    <View>
      {etapes.map((etape, i) => {
        const derniere = i === etapes.length - 1;
        const extremite = i === 0 || derniere;
        const dansLeSegment = !segment || (etape.ordre >= segment.montee && etape.ordre <= segment.descente);
        const routeActive = !segment || (etape.ordre >= segment.montee && etape.ordre < segment.descente);
        const importante = segment ? etape.ordre === segment.montee || etape.ordre === segment.descente : extremite;
        const suivante = etapes[i + 1];
        const km = avancement === undefined ? null : avancement * total;
        const voitureIci = km !== null && suivante && km >= etape.km && km < suivante.km;

        return (
          <View key={etape.ordre} style={styles.ligne}>
            {etape.heure && (
              <Texte v="petit" c={dansLeSegment ? 'texte' : 'texteDoux'} style={styles.heure}>
                {heure(etape.heure)}
              </Texte>
            )}

            <View style={styles.rail}>
              <View style={{ opacity: etape.arret === false || !dansLeSegment ? 0.45 : 1 }}>
                <Borne couleur={etape.ville.couleur} taille={importante ? 32 : 24} />
              </View>
              {!derniere && (
                <View style={{ flex: 1 }}>
                  <RouteVerticale style={{ flex: 1, minHeight: 26 }} eteinte={!routeActive} />
                  {voitureIci && (
                    <View
                      accessibilityLabel="Position estimée de la voiture"
                      style={[styles.voiture, { top: `${Math.min(88, ((km - etape.km) / (suivante.km - etape.km)) * 100)}%` }]}
                    />
                  )}
                </View>
              )}
            </View>

            <View style={styles.texte}>
              <View style={{ flex: 1 }}>
                <Texte v={importante ? 'moyen' : 'petit'} c={dansLeSegment ? 'texte' : 'texteDoux'} numberOfLines={1}>
                  {etape.ville.nom}
                </Texte>
                <Texte v="note" c="texteDoux">
                  {etape.arret === false ? 'Sans arrêt' : i === 0 ? 'Départ' : `${etape.km} km`}
                </Texte>
              </View>
              {droite?.(etape, i)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', gap: E.m },
  heure: { width: 44, paddingTop: 4, fontVariant: ['tabular-nums'] },
  rail: { width: 26, alignItems: 'center' },
  texte: { flex: 1, flexDirection: 'row', gap: E.s, paddingBottom: E.l + 2, minHeight: 60 },
  voiture: {
    position: 'absolute',
    left: -5,
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: '#FFC629',
    borderWidth: 3,
    borderColor: '#24272E',
  },
});
