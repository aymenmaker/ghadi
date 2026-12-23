import { useRouter } from 'expo-router';
import CarFront from 'lucide-react-native/icons/car-front';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useReseau } from '@/api/requetes';
import type { Poste, Ville, VoitureEnRoute } from '@/api/types';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, useCouleurs } from '@/theme/Theme';
import { cadrer, placerNoms, type Point } from '@/utiles/carte';
import { avancement } from '@/utiles/avancement';
import { useTemps } from '@/utiles/horloge';
import { pluriel } from '@/utiles/texte';
import { Appui } from '../Appui';
import { NomDeVille } from '../CarteReseau';
import { useEncreRoute } from './Bloc';

/** L'épaisseur d'une route : un trajet se voit déjà, dix trajets ne cachent pas les villes. */
const epaisseur = (nb: number) => Math.min(13, 3 + (nb - 1) * 2);

/**
 * La carte du trafic : plus une route est épaisse, plus il y a de voitures aujourd'hui.
 * Les ronds jaunes sont les voitures qui roulent. Leur position est une estimation, calculée avec l'heure.
 */
export function CarteTrafic({ trafic, voitures, hauteur }: { trafic: Poste['trafic']; voitures: VoitureEnRoute[]; hauteur: number }) {
  const c = useCouleurs();
  const styles = useStyles();
  const encre = useEncreRoute();
  const routeur = useRouter();
  const { data: reseau } = useReseau();
  const { maintenant } = useTemps();
  const [largeur, setLargeur] = useState(0);

  const villes = new Map((reseau?.villes ?? []).map((ville) => [ville.id, ville]));
  const actives = villesActives(trafic, villes);
  const cadreSur = actives.length ? actives.map(({ ville }) => ville) : [...villes.values()];
  const maximum = Math.max(1, ...trafic.map((route) => route.nb));

  const dessiner = () => {
    const point = cadrer(cadreSur, { largeur, hauteur, margeX: 46, margeY: 24 });
    const segment = ({ a, b }: { a: number; b: number }) => {
      const [debut, fin] = [point(villes.get(a)!), point(villes.get(b)!)];
      return { key: `${a}-${b}`, x1: debut.x, y1: debut.y, x2: fin.x, y2: fin.y };
    };
    const marqueurs = voitures.map((voiture) => ({ voiture, ...position(voiture, villes, point, maintenant) }));
    const disques = actives.map(({ ville, importante }) => ({ ville, importante, rayon: importante ? 6 : 3.5, ...point(ville) }));

    // Un nom ne cache jamais la légende, une voiture ou une ville.
    const reserver = placerNoms(largeur, hauteur);
    reserver({ gauche: 0, droite: 110, haut: 0, bas: 62 }, true);
    for (const { x, y } of marqueurs) reserver(autour(x, y, 14), true);
    for (const { x, y, rayon } of disques) reserver(autour(x, y, rayon), true);

    return (
      <>
        <Svg width={largeur} height={hauteur}>
          {(reseau?.troncons ?? []).map((troncon) => {
            const { key, ...trait } = segment(troncon);
            return <Line key={key} {...trait} stroke={c.ligne} strokeWidth={2} />;
          })}
          {trafic.map((route) => {
            const { key, ...trait } = segment(route);
            return <Line key={key} {...trait} stroke={encre} strokeWidth={epaisseur(route.nb)} strokeLinecap="round" />;
          })}
          {disques.map(({ ville, x, y, rayon }) => (
            <Circle key={ville.id} cx={x} cy={y} r={rayon} fill={ville.couleur} stroke={c.sombre ? '#FFFFFF' : '#24272E'} strokeWidth={rayon / 3} />
          ))}
          {disques.map(({ ville, importante, x, y, rayon }) => {
            const taille = importante ? 16 : 13;
            const longueur = ville.nom.length * taille * 0.45;
            const [bord, demi] = [rayon + 5, taille / 2];
            // Les villes de la côte ont leur nom dans la mer, les autres à droite. Sinon, de l'autre côté.
            const cotes = [
              { ancre: 'end' as const, gauche: x - bord - longueur, droite: x - bord },
              { ancre: 'start' as const, gauche: x + bord, droite: x + bord + longueur },
            ];
            if (x > largeur * 0.5) cotes.reverse();
            const cote = cotes.find(({ gauche, droite }) => reserver({ gauche, droite, haut: y - demi, bas: y + demi }));
            if (!cote) return null;
            return (
              <NomDeVille
                key={ville.id}
                texte={ville.nom}
                x={cote.ancre === 'end' ? cote.droite : cote.gauche}
                y={y + taille * 0.35}
                ancre={cote.ancre}
                taille={taille}
                couleur={importante ? c.texte : c.texteDoux}
                halo={c.creux}
              />
            );
          })}
        </Svg>
        {marqueurs.map(({ voiture, x, y }) => (
          <Appui
            key={voiture.id}
            onPress={() => routeur.push(`/trajet/${voiture.id}`)}
            hitSlop={10}
            accessibilityLabel={`Voiture de ${voiture.conducteur.nom}, ${voiture.depart.nom} vers ${voiture.arrivee.nom}`}
            style={[styles.voiture, { left: x - 14, top: y - 14 }]}
          >
            <CarFront size={16} color={c.surBalise} strokeWidth={2.4} />
          </Appui>
        ))}
      </>
    );
  };

  return (
    <View
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      accessibilityLabel={`Carte du trafic : ${pluriel(voitures.length, 'voiture')} en route, ${pluriel(actives.length, 'ville traversée', 'villes traversées')} aujourd’hui`}
      style={[styles.carte, { height: hauteur }]}
    >
      {largeur > 0 && villes.size > 0 && dessiner()}
      <View style={styles.legende}>
        {[...new Set(trafic.length ? [1, maximum] : [])].map((nb) => (
          <View key={nb} style={styles.ligneLegende}>
            <View style={{ width: 26, height: epaisseur(nb), borderRadius: 7, backgroundColor: encre }} />
            <Texte v="mini">{pluriel(nb, 'trajet')}</Texte>
          </View>
        ))}
      </View>
    </View>
  );
}

const autour = (x: number, y: number, rayon: number) => ({
  gauche: x - rayon,
  droite: x + rayon,
  haut: y - rayon,
  bas: y + rayon,
});

/**
 * Les villes traversées aujourd'hui, les plus fréquentées d'abord.
 * Une ville est « importante » si des trajets y commencent, y finissent ou s'y croisent. Sinon, les voitures
 * ne font que passer : il y a autant de voitures avant qu'après.
 */
function villesActives(trafic: Poste['trafic'], villes: Map<number, Ville>) {
  const routes = new Map<number, number[]>();
  for (const { a, b, nb } of trafic) for (const id of [a, b]) routes.set(id, [...(routes.get(id) ?? []), nb]);
  const total = (nbs: number[]) => nbs.reduce((somme, nb) => somme + nb, 0);
  return [...routes]
    .filter(([id]) => villes.has(id))
    .map(([id, nbs]) => ({ ville: villes.get(id)!, importante: nbs.length !== 2 || nbs[0] !== nbs[1], total: total(nbs) }))
    .sort((x, y) => Number(y.importante) - Number(x.importante) || y.total - x.total);
}

/** Où est la voiture ? Entre les deux villes dont les heures de passage entourent l'heure actuelle. */
function position(voiture: VoitureEnRoute, villes: Map<number, Ville>, point: (ville: Ville) => Point, maintenant: Date): Point {
  const minutes = avancement(voiture, maintenant) * voiture.dureeMin;
  const suivante = Math.max(1, voiture.etapes.findIndex((etape) => etape.minutes > minutes));
  const [avant, apres] = [voiture.etapes[suivante - 1], voiture.etapes[suivante]];
  const part = (minutes - avant.minutes) / (apres.minutes - avant.minutes);
  const [a, b] = [point(villes.get(avant.villeId)!), point(villes.get(apres.villeId)!)];
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

const useStyles = creerStyles((c) => ({
  carte: {
    overflow: 'hidden',
    backgroundColor: c.creux,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 1,
    borderColor: c.ligne,
  },
  voiture: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.balise,
    borderWidth: 2.5,
    borderColor: c.surBalise,
  },
  legende: { position: 'absolute', left: E.l, top: E.m, gap: E.xs },
  ligneLegende: { flexDirection: 'row', alignItems: 'center', gap: E.s },
}));
