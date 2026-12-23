import { StyleSheet, View } from 'react-native';
import type { Etape } from '@/api/types';
import { encreSur, estClaire } from '@/theme/couleurs';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { placerSurLesSieges, type Occupant } from '@/utiles/sieges';
import { Borne } from './Borne';

interface Props {
  etapes: Etape[];
  places: number;
  occupants: (Occupant & { prenom: string })[];
}

/**
 * Qui est assis où, et jusqu'à quelle ville ? Une ligne = un siège, une colonne = un morceau de route.
 * La couleur d'un passager est celle de la ville où il descend.
 */
export function PlanSieges({ etapes, places, occupants }: Props) {
  const c = useCouleurs();
  const styles = useStyles();
  const nbMorceaux = etapes.length - 1;
  const placements = placerSurLesSieges(occupants, places);
  const enPourcent = (etape: number) => `${(etape / nbMorceaux) * 100}%` as const;

  return (
    <View style={styles.cadre} accessibilityLabel={`${occupants.length} passagers sur ${places} places`}>
      <View style={styles.villes}>
        {etapes.map((etape, i) => (
          <View
            key={etape.ordre}
            style={[
              styles.ville,
              i === 0 ? { left: 0, alignItems: 'flex-start' } : i === nbMorceaux ? { right: 0, alignItems: 'flex-end' } : { left: enPourcent(i), marginLeft: -40, width: 80 },
            ]}
          >
            <Borne couleur={etape.ville.couleur} taille={20} />
            {/* Au-delà de 4 villes, les noms se touchent : on garde le départ et l'arrivée. */}
            {(etapes.length <= 4 || i === 0 || i === nbMorceaux) && (
              <Texte v="mini" numberOfLines={1}>
                {etape.ville.nom}
              </Texte>
            )}
          </View>
        ))}
      </View>

      {Array.from({ length: places }, (_, siege) => (
        <View key={siege} style={styles.siege}>
          {etapes.slice(1, -1).map((etape) => (
            <View key={etape.ordre} style={[styles.separation, { left: enPourcent(etape.ordre) }]} />
          ))}
          {placements
            .filter((p) => p.siege === siege)
            .map(({ occupant }) => {
              const couleur = etapes[occupant.etapeDescente].ville.couleur;
              return (
                <View
                  key={`${occupant.prenom}-${occupant.etapeMontee}`}
                  style={[
                    styles.occupant,
                    {
                      left: enPourcent(occupant.etapeMontee),
                      width: enPourcent(occupant.etapeDescente - occupant.etapeMontee),
                    },
                  ]}
                >
                  <View style={[styles.bloc, { backgroundColor: couleur, borderColor: estClaire(couleur) ? c.texteDoux : couleur }]}>
                    <Texte v="note" c={encreSur(couleur)} numberOfLines={1}>
                      {occupant.prenom}
                    </Texte>
                  </View>
                </View>
              );
            })}
        </View>
      ))}
      <Texte v="note" c="texteDoux">
        Un siège libéré en route peut être réservé par quelqu’un d’autre.
      </Texte>
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  cadre: { gap: E.s, padding: E.l, backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne },
  villes: { height: 38 },
  ville: { position: 'absolute', alignItems: 'center', gap: 2 },
  siege: { height: 38, backgroundColor: c.creux, borderRadius: R.petit, borderWidth: 1, borderColor: c.ligne, overflow: 'hidden' },
  separation: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth * 2, backgroundColor: c.ligne },
  occupant: { position: 'absolute', top: 0, bottom: 0, padding: 2 },
  bloc: { flex: 1, borderRadius: R.petit - 2, borderWidth: 1, justifyContent: 'center', paddingHorizontal: E.s },
}));
