/**
 * Pilotage économique. Les coûts viennent du Master Spec §63 : ce sont des
 * HYPOTHÈSES de travail, remplacées commande par commande par `couts_reels`.
 */
export const HYPOTHESES = {
  fut: 6000,
  thermolaquageUnite: 5500,
  /** Minimum de facturation évoqué par le thermolaqueur, par lot. */
  thermolaquageMinimum: 7000,
  graphisme: 1000,
  /** À déterminer : aucune valeur inventée, compté 0 et signalé. */
  emballage: 0,
  mainOeuvre: 0,
  /** Stripe, carte européenne standard : 1,5 % + 0,25 €. À vérifier au contrat. */
  stripeTaux: 0.015,
  stripeFixe: 25,
  /** Micro-entreprise, vente de marchandises : à confirmer avec le statut réel. */
  cotisationsTaux: 0.123,
} as const;

export interface LigneEco { offre: string; quantite: number; prix_unitaire: number }

export interface Contribution {
  chiffreAffaires: number;
  coutsDirects: number;
  margeBrute: number;
  fraisPaiement: number;
  cotisations: number;
  margeContributive: number;
  estime: boolean;
}

export function contribution(
  lignes: LigneEco[],
  frais: number,
  rembourse = 0,
  reels: Record<string, number> | null = null
): Contribution {
  const n = lignes.reduce((s, l) => s + l.quantite, 0);
  const ca = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0) + frais;
  const graph = lignes.filter((l) => l.offre !== "monochrome").reduce((s, l) => s + l.quantite, 0);
  // Le minimum de facturation pèse sur les petits lots : une commande d'un
  // seul baril le supporte entièrement tant qu'elle n'est pas groupée.
  const estimes =
    n * HYPOTHESES.fut +
    Math.max(HYPOTHESES.thermolaquageMinimum, n * HYPOTHESES.thermolaquageUnite) +
    graph * HYPOTHESES.graphisme +
    n * (HYPOTHESES.emballage + HYPOTHESES.mainOeuvre);
  const couts = reels ? Object.values(reels).reduce((s, v) => s + v, 0) : n === 0 ? 0 : estimes;
  const net = ca - rembourse;
  const paiement = ca === 0 ? 0 : Math.round(ca * HYPOTHESES.stripeTaux) + HYPOTHESES.stripeFixe;
  const cotisations = Math.round(net * HYPOTHESES.cotisationsTaux);
  return {
    chiffreAffaires: net,
    coutsDirects: couts,
    margeBrute: net - couts,
    fraisPaiement: paiement,
    cotisations,
    margeContributive: net - couts - paiement - cotisations,
    estime: !reels,
  };
}
