/** État du configurateur : fonctions pures, testées sans navigateur. */
import { z } from "zod";
import { findRal } from "@/lib/ral";
import {
  CONFIG_VERSION,
  visuelSchema,
  type Configuration,
  type Visuel,
} from "@/lib/offre/configuration";
import {
  FINITIONS,
  FINITION_INFO,
  RAL_INDISPONIBLES,
  ZONE_IDS,
  type FinitionId,
  type ZoneId,
} from "@/lib/offre/produit";
import { modelesEnVente } from "@/lib/offre/signature";
import { OFFRES, QUANTITE_MAX_BOUTIQUE, type OffreId } from "@/lib/offre/tarif";
import type { FichierImporte } from "./visuels";

export interface Etat {
  offre: OffreId;
  ral: string;
  finition: FinitionId;
  modele: string | null;
  visuels: Visuel[];
  fichiers: FichierImporte[];
  droits: boolean;
  quantite: number;
}

export const ETAT_INITIAL: Etat = {
  offre: "monochrome",
  ral: "RAL 2008",
  finition: "brillant",
  modele: null,
  visuels: [],
  fichiers: [],
  droits: false,
  quantite: 1,
};

/** Une offre s'achète-t-elle aujourd'hui ? Signature attend sa première collection. */
export const offreOuverte = (o: OffreId) => o !== "signature" || modelesEnVente().length > 0;

const ralValide = (code: string) => !!findRal(code) && !RAL_INDISPONIBLES.has(code);
const finitionValide = (f: string): f is FinitionId =>
  (FINITIONS as readonly string[]).includes(f) && FINITION_INFO[f as FinitionId].active;

export const bornerQuantite = (n: number) =>
  Number.isFinite(n) ? Math.min(QUANTITE_MAX_BOUTIQUE, Math.max(1, Math.round(n))) : 1;

/** Ce qui part au serveur. Les visuels ne suivent que l'offre Custom. */
export function versConfiguration(e: Etat): Configuration {
  const custom = e.offre === "custom";
  return {
    version: CONFIG_VERSION,
    offre: e.offre,
    ral: e.ral,
    finition: e.finition,
    modele: e.offre === "signature" ? e.modele : null,
    visuels: custom ? e.visuels : [],
    droitsDeclares: custom && e.visuels.length > 0 && e.droits,
  };
}

/** ?offre=custom&ral=2008&finition=mat — toute valeur inconnue est ignorée. */
export function depuisUrl(recherche: string): Partial<Etat> {
  const p = new URLSearchParams(recherche);
  const r: Partial<Etat> = {};
  const offre = p.get("offre");
  if ((OFFRES as readonly string[]).includes(offre ?? "") && offreOuverte(offre as OffreId)) {
    r.offre = offre as OffreId;
    if (offre === "signature") r.modele = p.get("modele") ?? modelesEnVente()[0]?.id ?? null;
  }
  const ral = p.get("ral")?.match(/\d{4}/)?.[0];
  if (ral && ralValide(`RAL ${ral}`)) r.ral = `RAL ${ral}`;
  const finition = p.get("finition");
  if (finition && finitionValide(finition)) r.finition = finition;
  return r;
}

const brouillonSchema = z.object({
  v: z.literal(1),
  offre: z.enum(OFFRES),
  ral: z.string(),
  finition: z.string(),
  modele: z.string().nullable(),
  quantite: z.number(),
  visuels: z.array(visuelSchema).max(ZONE_IDS.length),
  fichiers: z.array(
    z.object({
      id: z.string(),
      jeton: z.string(),
      largeurPx: z.number().positive(),
      hauteurPx: z.number().positive(),
      url: z.string(),
      nom: z.string(),
    })
  ),
});

/**
 * Brouillon local. La déclaration de droits n'est pas conservée : elle se
 * donne à chaque commande.
 */
export function serialiser(e: Etat): string {
  const utiles = new Set(e.visuels.map((v) => v.fichierId));
  return JSON.stringify({
    v: 1,
    offre: e.offre,
    ral: e.ral,
    finition: e.finition,
    modele: e.modele,
    quantite: e.quantite,
    visuels: e.visuels,
    fichiers: e.fichiers.filter((f) => utiles.has(f.id)),
  });
}

/** Relit un brouillon en se méfiant de tout : version, teinte retirée, visuel orphelin. */
export function depuisBrouillon(brut: string | null): Partial<Etat> {
  if (!brut) return {};
  let donnees: unknown;
  try {
    donnees = JSON.parse(brut);
  } catch {
    return {};
  }
  const lu = brouillonSchema.safeParse(donnees);
  if (!lu.success) return {};
  const d = lu.data;
  const r: Partial<Etat> = { quantite: bornerQuantite(d.quantite) };
  if (offreOuverte(d.offre)) {
    r.offre = d.offre;
    r.modele = d.modele;
  }
  if (ralValide(d.ral)) r.ral = d.ral;
  if (finitionValide(d.finition)) r.finition = d.finition;
  const zones = new Set<ZoneId>();
  r.visuels = d.visuels.filter((v) => {
    if (zones.has(v.zone) || !d.fichiers.some((f) => f.id === v.fichierId)) return false;
    zones.add(v.zone);
    return true;
  });
  r.fichiers = d.fichiers;
  return r;
}
