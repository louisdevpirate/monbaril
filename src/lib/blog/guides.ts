/**
 * Guides mis en avant dans le pied de page, sur toutes les pages du site.
 *
 * Le pied de page est un composant client : y importer ARTICLES embarquerait le
 * texte complet des articles dans le JavaScript de chaque page. Cette liste
 * courte, à tenir à jour à la main, ne contient que ce que le pied de page affiche.
 * Elle désigne les guides qui répondent aux recherches les plus proches de l'achat.
 */
export const GUIDES_PIED_DE_PAGE = [
  {
    slug: "prix-baril-deco-fut-metallique-200-litres",
    libelle: "Prix d'un baril déco",
  },
  {
    slug: "baril-mange-debout-maison-restaurant",
    libelle: "Baril mange-debout : hauteur et usages",
  },
  {
    slug: "choisir-couleur-ral",
    libelle: "Choisir une couleur RAL",
  },
  {
    slug: "fut-metallique-200-litres-dimensions-poids",
    libelle: "Fût 200 litres : dimensions et poids",
  },
] as const;
