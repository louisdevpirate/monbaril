import { z } from "zod";
import { findRal } from "@/lib/ral";
import {
  DPI_CONSEILLE,
  DPI_MIN,
  FINITIONS,
  FINITION_INFO,
  RAL_INDISPONIBLES,
  VISUEL_MIN_MM,
  ZONES,
  ZONE_IDS,
  hauteurZone,
  type ZoneId,
} from "./produit";
import { OFFRES, type OffreId } from "./tarif";
import { collectionPubliee } from "./signature";

/** Version du format stocké. À incrémenter si la structure change. */
export const CONFIG_VERSION = 1;

/**
 * Un visuel posé sur une bande. Tout est en millimètres réels : le dossier de
 * fabrication se lit tel quel, sans conversion depuis un repère d'écran.
 *  - x : décalage horizontal du centre le long du développé (droite = positif)
 *  - y : décalage vertical du centre par rapport au centre de la bande (haut = positif)
 *  - largeur : largeur posée avant rotation ; la hauteur suit le ratio du fichier
 *  - rotation : degrés, sens horaire
 */
export const visuelSchema = z.object({
  zone: z.enum(ZONE_IDS),
  fichierId: z.string().uuid(),
  x: z.number().finite().min(-1000).max(1000),
  y: z.number().finite().min(-500).max(500),
  largeur: z.number().finite().min(VISUEL_MIN_MM).max(1000),
  rotation: z.number().finite().min(-180).max(180).default(0),
});
export type Visuel = z.infer<typeof visuelSchema>;

export const configurationSchema = z.object({
  version: z.literal(CONFIG_VERSION).default(CONFIG_VERSION),
  offre: z.enum(OFFRES),
  ral: z.string().regex(/^RAL \d{4}$/),
  finition: z.enum(FINITIONS),
  /** Signature uniquement : identifiant du modèle de collection. */
  modele: z.string().max(60).nullish(),
  visuels: z.array(visuelSchema).max(3).default([]),
  /** Le client déclare détenir les droits sur les fichiers importés. */
  droitsDeclares: z.boolean().default(false),
});
export type Configuration = z.infer<typeof configurationSchema>;
export type ConfigurationSaisie = z.input<typeof configurationSchema>;

export interface FichierInfo {
  id: string;
  largeurPx: number;
  hauteurPx: number;
}

export interface Probleme {
  code:
    | "ral"
    | "finition"
    | "modele"
    | "visuels_interdits"
    | "visuel_requis"
    | "zone_double"
    | "fichier"
    | "hors_zone"
    | "resolution"
    | "droits";
  message: string;
  zone?: ZoneId;
}

export interface Verdict {
  erreurs: Probleme[];
  /** N'empêche pas la commande mais déclenche une validation graphique. */
  avertissements: Probleme[];
}

/** Encombrement du visuel posé, après rotation. */
export function encombrement(v: Pick<Visuel, "largeur" | "rotation">, ratio: number) {
  const h = v.largeur * ratio;
  const a = (v.rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return { largeur: v.largeur * c + h * s, hauteur: v.largeur * s + h * c };
}

export const resolutionDpi = (largeurPx: number, largeurMm: number) =>
  largeurPx / (largeurMm / 25.4);

const TOLERANCE = 0.5; // mm — arrondis d'interface

export function tientDansZone(v: Visuel, ratio: number): boolean {
  const z = ZONES[v.zone];
  const e = encombrement(v, ratio);
  return (
    Math.abs(v.x) + e.largeur / 2 <= z.largeur / 2 + TOLERANCE &&
    Math.abs(v.y) + e.hauteur / 2 <= hauteurZone(v.zone) / 2 + TOLERANCE
  );
}

/** Ramène un visuel dans sa bande : réduit si besoin, puis recentre. */
export function contraindre(v: Visuel, ratio: number): Visuel {
  const z = ZONES[v.zone];
  const H = hauteurZone(v.zone);
  let largeur = Math.max(VISUEL_MIN_MM, v.largeur);
  const e1 = encombrement({ largeur: 1, rotation: v.rotation }, ratio);
  largeur = Math.min(largeur, z.largeur / e1.largeur, H / e1.hauteur);
  const e = encombrement({ largeur, rotation: v.rotation }, ratio);
  const mx = Math.max(0, (z.largeur - e.largeur) / 2);
  const my = Math.max(0, (H - e.hauteur) / 2);
  return {
    ...v,
    largeur,
    x: Math.max(-mx, Math.min(mx, v.x)),
    y: Math.max(-my, Math.min(my, v.y)),
  };
}

/** Contrôle complet. Exécuté dans le navigateur pour guider, puis sur le serveur pour décider. */
export function controler(
  config: Configuration,
  fichiers: FichierInfo[]
): Verdict {
  const erreurs: Probleme[] = [];
  const avertissements: Probleme[] = [];

  if (!findRal(config.ral) || RAL_INDISPONIBLES.has(config.ral)) {
    erreurs.push({ code: "ral", message: `La teinte ${config.ral} n'est pas disponible.` });
  }
  if (!FINITION_INFO[config.finition].active) {
    erreurs.push({ code: "finition", message: "Cette finition n'est pas disponible." });
  }

  if (config.offre === "signature") {
    if (!config.modele || !collectionPubliee(config.modele)) {
      erreurs.push({ code: "modele", message: "Ce modèle Signature n'est pas en vente." });
    }
  } else if (config.modele) {
    erreurs.push({ code: "modele", message: "Seule l'offre Signature comporte un modèle." });
  }

  if (config.offre !== "custom" && config.visuels.length > 0) {
    erreurs.push({
      code: "visuels_interdits",
      message: "L'ajout de visuels est réservé à l'offre Custom.",
    });
  }
  if (config.offre === "custom" && config.visuels.length === 0) {
    erreurs.push({
      code: "visuel_requis",
      message: "Ajoutez au moins un visuel, ou choisissez l'offre Monochrome.",
    });
  }
  if (config.visuels.length > 0 && !config.droitsDeclares) {
    erreurs.push({
      code: "droits",
      message: "Confirmez que vous détenez les droits sur vos visuels.",
    });
  }

  const zonesVues = new Set<ZoneId>();
  for (const v of config.visuels) {
    if (zonesVues.has(v.zone)) {
      erreurs.push({
        code: "zone_double",
        zone: v.zone,
        message: `Un seul visuel par bande (${ZONES[v.zone].label.toLowerCase()}).`,
      });
      continue;
    }
    zonesVues.add(v.zone);

    const f = fichiers.find((x) => x.id === v.fichierId);
    if (!f) {
      erreurs.push({ code: "fichier", zone: v.zone, message: "Visuel introuvable : importez-le à nouveau." });
      continue;
    }
    if (!tientDansZone(v, f.hauteurPx / f.largeurPx)) {
      erreurs.push({
        code: "hors_zone",
        zone: v.zone,
        message: `Le visuel dépasse de la ${ZONES[v.zone].label.toLowerCase()}.`,
      });
    }
    const dpi = resolutionDpi(f.largeurPx, v.largeur);
    if (dpi < DPI_MIN) {
      erreurs.push({
        code: "resolution",
        zone: v.zone,
        message: `Résolution insuffisante à cette taille (${Math.round(dpi)} ppp). Réduisez le visuel ou importez un fichier plus grand.`,
      });
    } else if (dpi < DPI_CONSEILLE) {
      avertissements.push({
        code: "resolution",
        zone: v.zone,
        message: `Résolution moyenne (${Math.round(dpi)} ppp) : nous vous enverrons un bon à tirer avant fabrication.`,
      });
    }
  }

  return { erreurs, avertissements };
}

export function libelleConfiguration(c: Pick<Configuration, "offre" | "ral" | "finition" | "visuels">): string {
  const ral = findRal(c.ral);
  const base = `${c.ral}${ral ? ` ${ral.name}` : ""} · ${FINITION_INFO[c.finition].label}`;
  if (c.offre === "custom" && c.visuels.length > 0) {
    return `${base} · ${c.visuels.length} visuel${c.visuels.length > 1 ? "s" : ""}`;
  }
  return base;
}

export type { OffreId };
