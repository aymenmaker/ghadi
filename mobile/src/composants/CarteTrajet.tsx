import Zap from 'lucide-react-native/icons/zap';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { Arret, Personne } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { Appui } from './Appui';
import { Avatar } from './Avatar';
import { Borne } from './Borne';
import { NoteMoyenne } from './Etoiles';
import { RouteVerticale } from './Route';

interface Props {
  montee: Pick<Arret, 'ville' | 'heure'>;
  descente: Pick<Arret, 'ville' | 'heure'>;
  onPress: () => void;
  prix?: number;
  sousPrix?: string;
  conducteur?: Personne;
  /** Une phrase sous la route : « La voiture continue jusqu'à Marrakech ». */
  precision?: string;
  confirmationImmediate?: boolean;
  /** Une zone libre en bas de la carte (statut, boutons…). */
  pied?: ReactNode;
}

/** Un trajet dans une liste : les deux villes, leurs heures, le prix et le conducteur. */
export function CarteTrajet({ montee, descente, onPress, prix, sousPrix, conducteur, precision, confirmationImmediate, pied }: Props) {
  const c = useCouleurs();
  const styles = useStyles();
  return (
    <Appui
      onPress={onPress}
      accessibilityLabel={`${montee.ville.nom} ${heure(montee.heure)}, ${descente.ville.nom} ${heure(descente.heure)}${prix !== undefined ? `, ${prix} dirhams` : ''}`}
      style={styles.carte}
    >
      <View style={styles.haut}>
        <View style={{ flex: 1 }}>
          <Ligne arret={montee} />
          <RouteVerticale style={styles.route} />
          <Ligne arret={descente} />
        </View>
        {prix !== undefined && (
          <View style={{ alignItems: 'flex-end' }}>
            <Texte v="grand">{prix} DH</Texte>
            {sousPrix && (
              <Texte v="note" c="texteDoux">
                {sousPrix}
              </Texte>
            )}
          </View>
        )}
      </View>

      {precision && (
        <Texte v="note" c="texteDoux">
          {precision}
        </Texte>
      )}

      {conducteur && (
        <View style={styles.conducteur}>
          <Avatar prenom={conducteur.prenom} photoUrl={conducteur.photoUrl} taille={34} />
          <Texte v="note" style={{ flexShrink: 1 }} numberOfLines={1}>
            {conducteur.nom}
          </Texte>
          <NoteMoyenne valeur={conducteur.noteMoyenne} nbAvis={conducteur.nbAvis} />
          {confirmationImmediate && (
            <View style={styles.immediate} accessibilityLabel="Confirmation immédiate">
              <Zap size={15} color={c.texte} fill={c.balise} />
              <Texte v="mini">Immédiat</Texte>
            </View>
          )}
        </View>
      )}
      {pied}
    </Appui>
  );
}

function Ligne({ arret }: { arret: Pick<Arret, 'ville' | 'heure'> }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.s }}>
      <Texte v="petit" style={{ width: 44, fontVariant: ['tabular-nums'] }}>
        {heure(arret.heure)}
      </Texte>
      <View style={{ width: 20, alignItems: 'center' }}>
        <Borne couleur={arret.ville.couleur} taille={26} />
      </View>
      <Texte v="moyen" style={{ flexShrink: 1 }} numberOfLines={1}>
        {arret.ville.nom}
      </Texte>
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  carte: {
    padding: E.l,
    gap: E.m,
    backgroundColor: c.surface,
    borderRadius: R.carte,
    borderWidth: 1,
    borderColor: c.ligne,
  },
  haut: { flexDirection: 'row', gap: E.s },
  // Aligné sous les bornes : 44 (heure) + 8 (espace) + 10 (demi-borne) − 4,5 (demi-route).
  route: { height: 20, marginLeft: 57.5 },
  conducteur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.s,
    paddingTop: E.m,
    borderTopWidth: 1,
    borderTopColor: c.ligne,
  },
  immediate: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
}));
