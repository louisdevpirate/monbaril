/**
 * Le produit physique. Cotes en millimètres.
 *
 * Diamètre, hauteur, tôle, masse : déjà publiés sur le site (fiche produit).
 * Position des nervures et des zones : relevées sur le modèle Blender du
 * fondateur (public/models), mis à l'échelle de 910 mm. À confirmer au mètre
 * sur un fût réel avant la première pose — voir docs/mission/DECISIONS.md.
 */
export const FUT = {
  hauteur: 910,
  diametre: 590,
  /** Diamètre de la virole entre les nervures. */
  diametreVirole: 577,
  epaisseurTole: 1,
  masseKg: 20,
  volumeL: 200,
} as const;

export const CIRCONFERENCE_VIROLE = Math.PI * FUT.diametreVirole;

export const ZONE_IDS = ["haute", "milieu", "basse"] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

export interface Zone {
  id: ZoneId;
  label: string;
  /** Altitude du bas et du haut de la zone imprimable, depuis le sol. */
  yMin: number;
  yMax: number;
  /** Développé imprimable, centré sur l'axe de face. */
  largeur: number;
}

/** Surfaces entre nervures, marge de sécurité de 15 mm déduite. */
export const ZONES: Record<ZoneId, Zone> = {
  haute: { id: "haute", label: "Bande haute", yMin: 635, yMax: 875, largeur: 600 },
  milieu: { id: "milieu", label: "Bande centrale", yMin: 345, yMax: 555, largeur: 600 },
  basse: { id: "basse", label: "Bande basse", yMin: 35, yMax: 260, largeur: 600 },
};

export const hauteurZone = (id: ZoneId) => ZONES[id].yMax - ZONES[id].yMin;

export const FINITIONS = ["brillant", "mat", "graine"] as const;
export type FinitionId = (typeof FINITIONS)[number];

/** Finitions déjà commercialisées sur le site. `active: false` la retire partout. */
export const FINITION_INFO: Record<
  FinitionId,
  { label: string; description: string; active: boolean }
> = {
  brillant: { label: "Brillant", description: "Reflets francs, couleur profonde", active: true },
  mat: { label: "Mat", description: "Lumière douce, présence discrète", active: true },
  graine: { label: "Grainé", description: "Relief fin, toucher minéral", active: true },
};

export const finitionsActives = () =>
  FINITIONS.filter((f) => FINITION_INFO[f].active);

/**
 * Teintes RAL que le thermolaqueur ne peut pas fournir. Vide tant que le
 * prestataire n'a pas communiqué sa liste : y ajouter un code le retire du
 * configurateur ET fait refuser la configuration par le serveur.
 */
export const RAL_INDISPONIBLES: ReadonlySet<string> = new Set<string>([]);

/** Seuils d'impression, en points par pouce à la taille posée. */
export const DPI_MIN = 75;
export const DPI_CONSEILLE = 150;

/** Dimension minimale d'un visuel posé. */
export const VISUEL_MIN_MM = 30;
