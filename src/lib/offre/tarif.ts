/**
 * Grille tarifaire officielle (Master Spec §9) — seule source des prix.
 *
 * Aucun montant n'est jamais lu depuis le navigateur ni depuis la table
 * `products` : la vitrine, le configurateur, Stripe, les devis et les factures
 * passent tous par ici. Montants en centimes d'euro, nets de taxe (franchise
 * en base, art. 293 B du CGI — régime déclaré dans les CGV).
 *
 * NE PAS MODIFIER sans autorisation du fondateur.
 */
export const OFFRES = ["monochrome", "signature", "custom"] as const;
export type OffreId = (typeof OFFRES)[number];

export const PRIX_UNITAIRE: Record<OffreId, number> = {
  monochrome: 32900,
  signature: 37900,
  custom: 39900,
};

export const OFFRE_LABEL: Record<OffreId, string> = {
  monochrome: "Monochrome",
  signature: "Signature",
  custom: "Custom",
};

export interface PalierEntreprise {
  min: number;
  max: number | null;
  /** null : sur devis. */
  unitaire: number | null;
}

export const PALIERS_ENTREPRISE: PalierEntreprise[] = [
  { min: 5, max: 9, unitaire: 34900 },
  { min: 10, max: 19, unitaire: 32900 },
  { min: 20, max: 49, unitaire: 29900 },
  { min: 50, max: null, unitaire: null },
];

/** Les tuiles de la page Entreprise (§14). */
export const PACKS_ENTREPRISE = [5, 10, 20, 50] as const;

export const QUANTITE_MIN_ENTREPRISE = 5;

/**
 * Au-delà, une commande de particulier relève de l'offre Entreprise : le
 * parcours en ligne standard s'arrête à 4 unités par commande.
 */
export const QUANTITE_MAX_BOUTIQUE = 4;

export function palierEntreprise(quantite: number): PalierEntreprise | null {
  if (!Number.isInteger(quantite)) return null;
  return (
    PALIERS_ENTREPRISE.find(
      (p) => quantite >= p.min && (p.max === null || quantite <= p.max)
    ) ?? null
  );
}

export type Chiffrage =
  | { type: "prix"; unitaire: number; total: number }
  | { type: "devis" }
  | { type: "standard" };

/** Chiffrage Entreprise. `standard` : moins de 5 unités, tarif boutique. */
export function chiffrerEntreprise(quantite: number): Chiffrage {
  const palier = palierEntreprise(quantite);
  if (!palier) return { type: "standard" };
  if (palier.unitaire === null) return { type: "devis" };
  return {
    type: "prix",
    unitaire: palier.unitaire,
    total: palier.unitaire * quantite,
  };
}

export function chiffrerBoutique(offre: OffreId, quantite: number): number {
  if (!Number.isInteger(quantite) || quantite < 1) {
    throw new Error("Quantité invalide");
  }
  return PRIX_UNITAIRE[offre] * quantite;
}

/**
 * Avantage réel d'un pack : écart avec le tarif Custom unitaire, qui est la
 * prestation équivalente (baril personnalisé). Ce n'est pas un prix barré.
 */
export function avantagePack(quantite: number): number | null {
  const c = chiffrerEntreprise(quantite);
  if (c.type !== "prix") return null;
  return (PRIX_UNITAIRE.custom - c.unitaire) * quantite;
}

export const formatEuros = (centimes: number) =>
  (centimes / 100).toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: centimes % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

export const MENTION_TVA = "TVA non applicable, art. 293 B du CGI";
