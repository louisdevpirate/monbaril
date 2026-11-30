/**
 * Collections Signature.
 *
 * La direction artistique appartient au fondateur (Master Spec §11) : aucun
 * modèle n'est publié ici tant qu'il ne l'a pas validé. La structure est prête
 * — ajouter une entrée `statut: "publiee"` la met en vente partout.
 *
 * Un modèle « essai » n'est vendable que si SIGNATURE_ESSAI=1, variable
 * réservée aux tests automatiques : elle n'existe ni en préproduction ni en
 * production.
 */
export interface ModeleSignature {
  id: string;
  titre: string;
  collection: string;
  description: string;
  /** Teinte et finition imposées par la création, ou libres si absentes. */
  ral?: string;
  finition?: "brillant" | "mat" | "graine";
  /** Visuel par bande, dans /public. */
  visuels: Partial<Record<"haute" | "milieu" | "basse", string>>;
  statut: "publiee" | "essai";
}

export const MODELES_SIGNATURE: ModeleSignature[] = [
  {
    id: "essai-technique",
    titre: "Essai technique",
    collection: "Essai",
    description: "Modèle interne, jamais en vente.",
    visuels: {},
    statut: "essai",
  },
];

const essaiActif = () => process.env.SIGNATURE_ESSAI === "1";

export function collectionPubliee(id: string): boolean {
  const m = MODELES_SIGNATURE.find((x) => x.id === id);
  return !!m && (m.statut === "publiee" || essaiActif());
}

export const modelesEnVente = () =>
  MODELES_SIGNATURE.filter((m) => m.statut === "publiee");
