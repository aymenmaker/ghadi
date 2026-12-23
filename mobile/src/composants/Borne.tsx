import Svg, { Path } from 'react-native-svg';
import { useCouleurs } from '@/theme/Theme';

/**
 * La borne kilométrique, le symbole de Ghadi.
 * Sa tête a la couleur de la ville, comme les bornes peintes au bord des routes.
 */
export function Borne({ couleur, taille = 26 }: { couleur: string; taille?: number }) {
  const c = useCouleurs();
  const largeur = taille * 0.74;
  const trait = Math.max(1.5, taille / 18);
  const bord = trait / 2;
  const rayon = largeur / 2 - bord;
  /** Une forme à sommet rond qui descend jusqu'à la hauteur « bas ». */
  const forme = (bas: number) =>
    `M${bord} ${bas} V${bord + rayon} A${rayon} ${rayon} 0 0 1 ${largeur - bord} ${bord + rayon} V${bas} Z`;

  return (
    <Svg width={largeur} height={taille} aria-hidden>
      <Path d={forme(taille - bord)} fill="#FFFFFF" />
      <Path d={forme(taille * 0.56)} fill={couleur} />
      <Path
        d={forme(taille - bord)}
        fill="none"
        stroke={c.sombre ? '#D9DDE4' : '#24272E'}
        strokeWidth={trait}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
