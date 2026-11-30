import type { Configuration, Probleme } from "@/lib/offre/configuration";
import type { FichierImporte } from "./visuels";

const RESEAU = "Connexion interrompue. Vérifiez votre réseau, puis réessayez.";

async function lire(r: Response): Promise<Record<string, unknown>> {
  try {
    return (await r.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function envoyerFichier(fichier: File): Promise<FichierImporte> {
  const corps = new FormData();
  corps.append("fichier", fichier);
  let r: Response;
  try {
    r = await fetch("/api/fichiers", { method: "POST", body: corps });
  } catch {
    throw new Error(RESEAU);
  }
  const d = await lire(r);
  if (!r.ok || typeof d.id !== "string") {
    throw new Error(
      typeof d.erreur === "string" ? d.erreur : "L'image n'a pas pu être importée. Réessayez dans un instant."
    );
  }
  return { ...(d as unknown as Omit<FichierImporte, "nom">), nom: fichier.name };
}

export interface ConfigurationCreee {
  id: string;
  /** Centimes. */
  prixUnitaire: number;
  libelle: string;
  avertissements: { message: string }[];
  apercuUrl?: string;
}

export class ConfigurationRefusee extends Error {
  constructor(readonly erreurs: Pick<Probleme, "code" | "message" | "zone">[]) {
    super(erreurs[0]?.message ?? "Configuration refusée.");
  }
}

export async function creerConfiguration(
  configuration: Configuration,
  fichiers: FichierImporte[],
  apercu: string | null
): Promise<ConfigurationCreee> {
  const utiles = new Set(configuration.visuels.map((v) => v.fichierId));
  let r: Response;
  try {
    r = await fetch("/api/configurations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        configuration,
        fichiers: fichiers.filter((f) => utiles.has(f.id)).map(({ id, jeton }) => ({ id, jeton })),
        ...(apercu ? { apercu } : {}),
      }),
    });
  } catch {
    throw new Error(RESEAU);
  }
  const d = await lire(r);
  if (r.status === 422 && Array.isArray(d.erreurs)) {
    throw new ConfigurationRefusee(d.erreurs as Probleme[]);
  }
  if (!r.ok || typeof d.id !== "string") {
    throw new Error(
      typeof d.erreur === "string" ? d.erreur : "Votre configuration n'a pas pu être enregistrée. Réessayez dans un instant."
    );
  }
  return d as unknown as ConfigurationCreee;
}
