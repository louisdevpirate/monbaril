/** Règles de pose et de qualité des visuels, sans interface ni réseau. */
import { contraindre, encombrement, resolutionDpi, type Visuel } from "@/lib/offre/configuration";
import {
  DPI_CONSEILLE,
  DPI_MIN,
  VISUEL_MIN_MM,
  ZONES,
  hauteurZone,
  type ZoneId,
} from "@/lib/offre/produit";

/** Visuel déjà reçu par le serveur. */
export interface FichierImporte {
  id: string;
  jeton: string;
  largeurPx: number;
  hauteurPx: number;
  url: string;
  nom: string;
}

export const TAILLE_MAX_OCTETS = 4 * 1024 * 1024;
export const TYPES_ACCEPTES = ["image/png", "image/jpeg", "image/webp"] as const;

/** Premier tri dans le navigateur ; le serveur refait le contrôle complet. */
export function refusFichier(f: { type: string; size: number }): string | null {
  if (!(TYPES_ACCEPTES as readonly string[]).includes(f.type)) {
    return "Format non pris en charge. Importez une image PNG, JPEG ou WebP.";
  }
  if (f.size > TAILLE_MAX_OCTETS) {
    const mo = (f.size / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    return `Image trop lourde (${mo} Mo). La limite est de 4 Mo : enregistrez-la en JPEG ou réduisez ses dimensions.`;
  }
  return null;
}

/** Refus lié à la forme : posé dans la bande, il serait sous la taille minimale. */
export function refusProportions(zone: ZoneId, ratio: number): string | null {
  if (largeurQuiTient(zone, ratio, 0) < VISUEL_MIN_MM) {
    return "Image trop étirée en hauteur pour cette bande. Recadrez-la, puis importez-la à nouveau.";
  }
  return null;
}

/** Plus grande largeur qui tient dans la bande à cette rotation. */
export function largeurQuiTient(zone: ZoneId, ratio: number, rotation: number): number {
  const e = encombrement({ largeur: 1, rotation }, ratio);
  return Math.min(ZONES[zone].largeur / e.largeur, hauteurZone(zone) / e.hauteur);
}

/**
 * Bornes du curseur de taille. Le haut est le plus petit de « ça tient » et
 * « ça s'imprime » : on ne laisse pas agrandir une image au-delà de sa
 * définition pour la refuser ensuite.
 */
export function bornesTaille(
  zone: ZoneId,
  fichier: Pick<FichierImporte, "largeurPx" | "hauteurPx">,
  rotation: number
): { min: number; max: number; limite: "bande" | "definition" } {
  const ratio = fichier.hauteurPx / fichier.largeurPx;
  const bande = largeurQuiTient(zone, ratio, rotation);
  const definition = (fichier.largeurPx / DPI_MIN) * 25.4;
  const max = Math.max(VISUEL_MIN_MM, Math.min(bande, definition));
  return { min: VISUEL_MIN_MM, max, limite: definition < bande ? "definition" : "bande" };
}

/** Course disponible de part et d'autre du centre de la bande. */
export function course(v: Pick<Visuel, "zone" | "largeur" | "rotation">, ratio: number) {
  const e = encombrement(v, ratio);
  return {
    x: Math.max(0, (ZONES[v.zone].largeur - e.largeur) / 2),
    y: Math.max(0, (hauteurZone(v.zone) - e.hauteur) / 2),
  };
}

/** Applique une modification en restant imprimable et dans la bande. */
export function ajuster(v: Visuel, modif: Partial<Visuel>, fichier: FichierImporte): Visuel {
  const ratio = fichier.hauteurPx / fichier.largeurPx;
  const cible = { ...v, ...modif };
  const b = bornesTaille(cible.zone, fichier, cible.rotation);
  const r = contraindre({ ...cible, largeur: Math.min(cible.largeur, b.max) }, ratio);
  const net = (n: number) => Math.round(n * 10) / 10;
  // L'arrondi se fait vers le bas sur la taille : jamais un dixième hors bande.
  return { ...r, largeur: Math.floor(r.largeur * 10) / 10, x: net(r.x), y: net(r.y), rotation: net(r.rotation) };
}

/** Pose d'arrivée : centrée, aussi grande que possible en restant nette. */
export function poseInitiale(zone: ZoneId, fichier: FichierImporte): Visuel {
  const ratio = fichier.hauteurPx / fichier.largeurPx;
  const confortable = largeurQuiTient(zone, ratio, 0) * 0.82;
  const nette = (fichier.largeurPx / DPI_CONSEILLE) * 25.4;
  const largeur = Math.max(VISUEL_MIN_MM, Math.min(confortable, nette));
  return ajuster({ zone, fichierId: fichier.id, x: 0, y: 0, largeur, rotation: 0 }, {}, fichier);
}

export interface Qualite {
  niveau: "nette" | "moyenne" | "insuffisante";
  titre: string;
  detail: string;
  ppp: number;
}

/** La qualité d'impression, dite à quelqu'un qui n'a jamais entendu parler de ppp. */
export function qualite(largeurPx: number, largeurMm: number): Qualite {
  const exact = resolutionDpi(largeurPx, largeurMm);
  const ppp = Math.round(exact);
  if (exact >= DPI_CONSEILLE) {
    return {
      niveau: "nette",
      titre: "Impression nette",
      detail: "Votre image a assez de détails pour cette taille.",
      ppp,
    };
  }
  if (exact >= DPI_MIN) {
    return {
      niveau: "moyenne",
      titre: "Impression correcte de loin",
      detail:
        "De près, l'image paraîtra un peu floue. Réduisez-la pour gagner en netteté ; sinon nous vous enverrons un bon à tirer avant fabrication.",
      ppp,
    };
  }
  return {
    niveau: "insuffisante",
    titre: "Image trop petite",
    detail: "Elle serait visiblement floue. Réduisez-la ou importez un fichier plus grand.",
    ppp,
  };
}

export const mm = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} mm`;

/** « 240 × 160 mm », la dimension réellement posée. */
export const dimensions = (largeur: number, ratio: number) =>
  `${Math.round(largeur)} × ${Math.round(largeur * ratio)} mm`;

const decalage = (n: number, plus: string, moins: string) =>
  Math.round(n) === 0 ? null : `${Math.abs(Math.round(n))} mm vers ${n > 0 ? plus : moins}`;

/** Emplacement en toutes lettres, pour le récapitulatif. */
export function emplacement(v: Pick<Visuel, "x" | "y" | "rotation">): string {
  const d = [decalage(v.x, "la droite", "la gauche"), decalage(v.y, "le haut", "le bas")].filter(Boolean);
  const base = d.length ? d.join(", ") : "centré";
  const r = Math.round(v.rotation);
  return r === 0 ? base : `${base}, tourné de ${Math.abs(r)}° ${r > 0 ? "vers la droite" : "vers la gauche"}`;
}
