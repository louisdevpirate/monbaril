/** Partagé avec le formulaire : module sans dépendance serveur. */
export const CATEGORIES = {
  produit: "Question sur un produit",
  dimensions: "Dimensions, poids",
  couleur: "Couleur ou finition",
  personnalisation: "Personnalisation",
  modification: "Modifier ma commande",
  fichier: "Problème de fichier graphique",
  suivi: "Où en est ma commande ?",
  paiement: "Problème de paiement",
  retard: "Retard",
  defaut: "Défaut sur le produit",
  erreur: "Erreur de personnalisation",
  reclamation: "Réclamation",
  annulation: "Annulation ou remboursement",
  autre: "Autre demande",
} as const;
export type Categorie = keyof typeof CATEGORIES;
