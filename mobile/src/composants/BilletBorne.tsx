import creerQR from 'qrcode-generator';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Reservation } from '@/api/types';
import { encreSur, estClaire } from '@/theme/couleurs';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { heure } from '@/utiles/dates';
import { pluriel } from '@/utiles/texte';

const BITUME = '#24272E';
const LARGEUR = 272;

/** Le contenu du QR code. Le conducteur le scanne, et le serveur vérifie le code dans la base. */
export const contenuBillet = (trajetId: number, code: string) => `GHADI:${trajetId}:${code}`;

/**
 * Le billet a la forme d'une borne kilométrique : une tête ronde à la couleur de la ville
 * d'arrivée, et un corps blanc avec le QR code. Il reste blanc la nuit, pour être facile à scanner.
 */
export function BilletBorne({ reservation }: { reservation: Reservation & { codeBillet: string } }) {
  const { descente, montee, km, codeBillet, trajet, nbPlaces } = reservation;
  const encre = encreSur(descente.ville.couleur);
  return (
    <View style={styles.borne} accessibilityLabel={`Billet, code ${codeBillet.split('').join(' ')}`}>
      <View style={[styles.tete, { backgroundColor: descente.ville.couleur }, estClaire(descente.ville.couleur) && styles.teteClaire]}>
        <Texte style={styles.km} c={encre} maxFontSizeMultiplier={1}>
          {km}
          <Texte v="moyen" c={encre}>
            {' '}
            km
          </Texte>
        </Texte>
        <Texte v="grand" c={encre} numberOfLines={1} adjustsFontSizeToFit>
          {descente.ville.nom}
        </Texte>
        <Texte v="arabe" c={encre} accessibilityLanguage="ar" style={{ marginTop: -4 }}>
          {descente.ville.nomAr}
        </Texte>
      </View>
      <View style={styles.corps}>
        <CodeQR texte={contenuBillet(trajet.id, codeBillet)} taille={168} />
        <Texte v="grand" c={BITUME} style={{ letterSpacing: 5 }} selectable>
          {codeBillet}
        </Texte>
        <View>
          <Texte v="note" c={BITUME} centre>
            Départ de {montee.ville.nom} à {heure(montee.heure)}
          </Texte>
          <Texte v="note" c={BITUME} centre>
            {pluriel(nbPlaces, 'place')}
          </Texte>
        </View>
      </View>
    </View>
  );
}

/** Dessine un QR code en un seul tracé SVG : un petit carré pour chaque case noire. */
export function CodeQR({ texte, taille }: { texte: string; taille: number }) {
  const qr = creerQR(0, 'M'); // 0 = la plus petite taille possible, M = lisible même un peu abîmé
  qr.addData(texte);
  qr.make();
  const nb = qr.getModuleCount();
  let trace = '';
  for (let ligne = 0; ligne < nb; ligne++) {
    for (let colonne = 0; colonne < nb; colonne++) {
      if (qr.isDark(ligne, colonne)) trace += `M${colonne} ${ligne}h1v1h-1z`;
    }
  }
  return (
    <Svg width={taille} height={taille} viewBox={`0 0 ${nb} ${nb}`}>
      <Path d={trace} fill={BITUME} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  borne: {
    width: LARGEUR,
    alignSelf: 'center',
    borderTopLeftRadius: LARGEUR / 2,
    borderTopRightRadius: LARGEUR / 2,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    borderWidth: 4,
    borderColor: BITUME,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  tete: { alignItems: 'center', paddingTop: 34, paddingBottom: E.s, paddingHorizontal: E.xl },
  teteClaire: { borderBottomWidth: 2, borderBottomColor: BITUME },
  km: { fontFamily: 'BarlowCondensed_700Bold', fontSize: 58, lineHeight: 62 },
  corps: { alignItems: 'center', gap: E.s, padding: E.l + 4 },
});
