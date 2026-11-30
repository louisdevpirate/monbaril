import { PRIX_UNITAIRE } from "@/lib/offre/tarif";

/**
 * La table `products` garde un ancien prix : elle ne décide plus de rien. Tout
 * produit Monochrome s'affiche au tarif officiel, en centimes.
 */
export const prixAffiche = (produit: { slug: string; price: number }) =>
  /monochrome/i.test(produit.slug) ? PRIX_UNITAIRE.monochrome : produit.price;
