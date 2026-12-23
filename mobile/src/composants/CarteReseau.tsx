import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as TexteSvg } from 'react-native-svg';
import { useReseau } from '@/api/requetes';
import { R, useCouleurs } from '@/theme/Theme';
import { cadrer, placerNoms } from '@/utiles/carte';
import { useBitume } from './Route';

interface Props {
  /** Les villes traversées, dans l'ordre. */
  chemin: { id: number; nom: string; couleur: string; latitude: number; longitude: number }[];
  hauteur?: number;
}

/**
 * La carte dessinée par l'application, sans Google Maps ni Internet.
 *
 * Elle montre le graphe des routes : chaque point est une ville, chaque trait fin est un tronçon,
 * et la route épaisse est le chemin trouvé par l'algorithme de Dijkstra.
 */
export function CarteReseau({ chemin, hauteur = 210 }: Props) {
  const c = useCouleurs();
  const bitume = useBitume();
  const { data: reseau } = useReseau();
  const [largeur, setLargeur] = useState(0);
  if (!chemin.length) return null;

  // Le trajet remplit le cadre, avec une marge pour les noms.
  const point = cadrer(chemin, { largeur, hauteur, margeX: 58, margeY: 34 });

  const villes = new Map((reseau?.villes ?? []).map((ville) => [ville.id, ville]));
  const surLeChemin = new Set(chemin.map((ville) => ville.id));
  const trace = chemin.map((ville) => `${point(ville).x},${point(ville).y}`).join(' ');

  // On place d'abord le nom du départ et de l'arrivée, puis les villes traversées, puis les voisines.
  const reserver = placerNoms(largeur, hauteur);

  const derniere = chemin.length - 1;
  const etapes = chemin.map((ville, i) => {
    const { x, y } = point(ville);
    const extremite = i === 0 || i === derniere;
    const taille = extremite ? 18 : 14;
    const longueur = ville.nom.length * taille * 0.46 + 16;
    const aGauche = x > largeur * 0.62;
    const cadre = { gauche: aGauche ? x - longueur : x, droite: aGauche ? x : x + longueur, haut: y - taille / 2, bas: y + taille / 2 };
    return { ville, x, y, extremite, taille, aGauche, cadre };
  });
  const nommees = new Set<number>();
  for (const etape of [...etapes].sort((a, b) => Number(b.extremite) - Number(a.extremite))) {
    if (reserver(etape.cadre, etape.extremite)) nommees.add(etape.ville.id);
  }

  const voisines = [...villes.values()]
    .filter((ville) => !surLeChemin.has(ville.id))
    .map((ville) => ({ ville, ...point(ville) }))
    .filter(({ x, y }) => x > -4 && x < largeur + 4 && y > -4 && y < hauteur + 4)
    .map(({ ville, x, y }) => ({
      ville,
      x,
      y,
      avecNom: reserver({ gauche: x - 5, droite: x + 10 + ville.nom.length * 6.2, haut: y - 8, bas: y + 8 }),
    }));

  return (
    <View
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      accessibilityLabel={`Carte : ${chemin.map((ville) => ville.nom).join(', ')}`}
      style={{ height: hauteur, borderRadius: R.carte, overflow: 'hidden', backgroundColor: c.creux, borderWidth: 1, borderColor: c.ligne }}
    >
      {largeur > 0 && (
        <Svg width={largeur} height={hauteur}>
          {(reseau?.troncons ?? []).map(({ a, b }) => {
            const [debut, fin] = [point(villes.get(a)!), point(villes.get(b)!)];
            return <Line key={`${a}-${b}`} x1={debut.x} y1={debut.y} x2={fin.x} y2={fin.y} stroke={c.ligne} strokeWidth={3} />;
          })}
          {voisines.map(({ ville, x, y, avecNom }) => (
            <G key={ville.id}>
              <Circle cx={x} cy={y} r={4} fill={c.surface} stroke={c.texteDoux} strokeWidth={1.5} />
              {avecNom && (
                <TexteSvg x={x + 8} y={y + 4} fontSize={11} fontFamily="Barlow_500Medium" fill={c.texteDoux}>
                  {ville.nom}
                </TexteSvg>
              )}
            </G>
          ))}

          <Polyline points={trace} fill="none" stroke={bitume} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
          <Polyline points={trace} fill="none" stroke="#FFFFFF" strokeWidth={1.8} strokeDasharray="7 6" />

          {etapes.map(({ ville, x, y, extremite, taille, aGauche }) => {
            const rayon = extremite ? 9 : 6;
            return (
              <G key={ville.id}>
                <Circle cx={x} cy={y} r={rayon} fill={ville.couleur} stroke={c.sombre ? '#FFFFFF' : '#24272E'} strokeWidth={2} />
                {nommees.has(ville.id) && (
                  <NomDeVille
                    texte={ville.nom}
                    x={aGauche ? x - rayon - 6 : x + rayon + 6}
                    y={y + 6}
                    ancre={aGauche ? 'end' : 'start'}
                    taille={taille}
                    couleur={c.texte}
                    halo={c.creux}
                  />
                )}
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

/** Le nom est écrit deux fois : un contour épais, puis le texte. Il reste lisible au-dessus des routes. */
export function NomDeVille(props: {
  texte: string;
  x: number;
  y: number;
  ancre: 'start' | 'end';
  taille: number;
  couleur: string;
  halo: string;
}) {
  const commun = {
    x: props.x,
    y: props.y,
    textAnchor: props.ancre,
    fontSize: props.taille,
    fontFamily: 'BarlowCondensed_600SemiBold',
  };
  return (
    <>
      <TexteSvg {...commun} fill={props.halo} stroke={props.halo} strokeWidth={5} strokeLinejoin="round">
        {props.texte}
      </TexteSvg>
      <TexteSvg {...commun} fill={props.couleur}>
        {props.texte}
      </TexteSvg>
    </>
  );
}
