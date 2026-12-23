/**
 * Le prix d'une partie du trajet, pour l'afficher tout de suite sur l'écran.
 * C'est la même règle que la fonction SQL fn_prix_segment : au moment de réserver,
 * c'est toujours le montant calculé par le serveur qui compte.
 */
export function prixSegment(prixTotal: number, kmSegment: number, kmTotal: number): number {
  if (kmSegment >= kmTotal) return prixTotal;
  return Math.min(prixTotal, Math.max(5, Math.round((prixTotal * kmSegment) / kmTotal)));
}
