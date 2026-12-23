import { useWindowDimensions } from 'react-native';

/** Vrai sur un ordinateur ou une grande tablette : l'administrateur a alors deux colonnes et un menu à gauche. */
export const useGrandEcran = () => useWindowDimensions().width >= 900;
