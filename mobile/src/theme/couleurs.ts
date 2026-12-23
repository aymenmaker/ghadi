/**
 * La règle de Ghadi : une couleur vive = une ville.
 *
 * Au Maroc, chaque ville a la couleur de ses petits taxis. L'application reprend cette idée :
 * tout le reste (boutons, textes, fonds) est neutre, comme une route.
 * La seule autre couleur vive est le jaune « balise », pour ce qui demande ton attention.
 */
export interface Couleurs {
  sombre: boolean;
  /** Le fond de l'écran. */
  fond: string;
  /** Les cartes et les champs posés sur le fond. */
  surface: string;
  /** Une zone calme à l'intérieur d'une carte. */
  creux: string;
  ligne: string;
  texte: string;
  texteDoux: string;
  /** Bouton principal : fond et texte. */
  action: string;
  surAction: string;
  balise: string;
  surBalise: string;
  succes: string;
  succesFond: string;
  danger: string;
  dangerFond: string;
  attente: string;
  attenteFond: string;
}

export const JOUR: Couleurs = {
  sombre: false,
  fond: '#EEF0F3',
  surface: '#FFFFFF',
  creux: '#F5F6F8',
  ligne: '#D6DAE1',
  texte: '#24272E',
  texteDoux: '#5E6573',
  action: '#24272E',
  surAction: '#FFFFFF',
  balise: '#FFC629',
  surBalise: '#24272E',
  succes: '#1B7A4B',
  succesFond: '#DDF1E6',
  danger: '#B42318',
  dangerFond: '#FBE4E1',
  attente: '#7A5200',
  attenteFond: '#FFF0C9',
};

export const NUIT: Couleurs = {
  sombre: true,
  fond: '#1B1E23',
  surface: '#262A31',
  creux: '#2E333B',
  ligne: '#3D434E',
  texte: '#F3F4F6',
  texteDoux: '#AAB1BE',
  action: '#F3F4F6',
  surAction: '#24272E',
  balise: '#FFC629',
  surBalise: '#24272E',
  succes: '#6FD3A0',
  succesFond: '#1E3A2D',
  danger: '#FF9A8F',
  dangerFond: '#4A2422',
  attente: '#FFD36B',
  attenteFond: '#453718',
};

/** Luminance d'une couleur, de 0 (noir) à 1 (blanc), selon la formule WCAG. */
export function luminance(hex: string): number {
  const [r, v, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

const BLANC = '#FFFFFF';
const BITUME = '#24272E';

/** Texte blanc ou foncé sur la couleur d'une ville : on garde le plus lisible des deux. */
export function encreSur(couleurVille: string): string {
  const l = luminance(couleurVille);
  const contrasteBlanc = 1.05 / (l + 0.05);
  const contrasteFonce = (l + 0.05) / (luminance(BITUME) + 0.05);
  // Le blanc est préféré dès qu'il est assez lisible, comme sur les vrais panneaux.
  return contrasteBlanc >= 3.6 || contrasteBlanc > contrasteFonce ? BLANC : BITUME;
}

/** El Jadida ou Safi ont des taxis blancs : il faut un contour pour les voir sur un fond blanc. */
export const estClaire = (couleurVille: string) => luminance(couleurVille) > 0.8;
