/**
 * Géométrie du baril, en millimètres réels et sans dépendance à three : ces
 * fonctions décident où un visuel se pose, elles sont donc testées à part.
 *
 * Repère : axe de face = +Z, droite = +X, haut = +Y, sol à y = 0.
 */
import { FUT, ZONES, hauteurZone, type ZoneId } from "@/lib/offre/produit";
import profilBrut from "./profil.json";

const PROFIL = profilBrut as [number, number][];

/** Rayon qui convertit un développé (mm) en angle : celui de la virole nominale. */
export const RAYON_DEVELOPPE = FUT.diametreVirole / 2;

/** Décollement des visuels : épaisseur d'un film, assez pour ne pas scintiller. */
export const DECOLLEMENT = 0.8;

/** Rayon réel de la tôle à une altitude donnée, relevé sur le modèle. */
export function rayonVirole(y: number): number {
  if (y <= PROFIL[0][0]) return PROFIL[0][1];
  const dernier = PROFIL[PROFIL.length - 1];
  if (y >= dernier[0]) return dernier[1];
  let bas = 0;
  let haut = PROFIL.length - 1;
  while (haut - bas > 1) {
    const m = (bas + haut) >> 1;
    if (PROFIL[m][0] <= y) bas = m;
    else haut = m;
  }
  const [y0, r0] = PROFIL[bas];
  const [y1, r1] = PROFIL[haut];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
}

export type Point = [number, number, number];

/** Point de la surface pour un développé x (0 = face) et une altitude y. */
export function surSurface(x: number, y: number, decollement = DECOLLEMENT): Point {
  const a = x / RAYON_DEVELOPPE;
  const r = rayonVirole(y) + decollement;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
}

/** Normale sortante, pente du profil comprise. */
export function normaleSurface(x: number, y: number): Point {
  const a = x / RAYON_DEVELOPPE;
  const pente = (rayonVirole(y + 2) - rayonVirole(y - 2)) / 4;
  const l = Math.hypot(1, pente);
  return [Math.sin(a) / l, -pente / l, Math.cos(a) / l];
}

export const centreZone = (id: ZoneId) => (ZONES[id].yMin + ZONES[id].yMax) / 2;

export interface Pose {
  zone: ZoneId;
  x: number;
  y: number;
  largeur: number;
  rotation: number;
}

/** Du repère du visuel (u, v en mm depuis son centre) au développé du baril. */
export function versDeveloppe(p: Pose, u: number, v: number): { x: number; y: number } {
  const t = (p.rotation * Math.PI) / 180; // sens horaire vu de face
  return {
    x: p.x + u * Math.cos(t) + v * Math.sin(t),
    y: centreZone(p.zone) + p.y - u * Math.sin(t) + v * Math.cos(t),
  };
}

/** L'inverse : le point touché tombe-t-il sur le visuel ? */
export function toucheVisuel(p: Pose, ratio: number, x: number, y: number): boolean {
  const t = (p.rotation * Math.PI) / 180;
  const dx = x - p.x;
  const dy = y - centreZone(p.zone) - p.y;
  const u = dx * Math.cos(t) - dy * Math.sin(t);
  const v = dx * Math.sin(t) + dy * Math.cos(t);
  return Math.abs(u) <= p.largeur / 2 && Math.abs(v) <= (p.largeur * ratio) / 2;
}

export interface Maillage {
  positions: Float32Array;
  normales: Float32Array;
  uv: Float32Array;
  indices: Uint32Array;
}

/** Maille un visuel sur la tôle. Positions en mètres. */
export function maillerVisuel(p: Pose, ratio: number, pas = 7): Maillage {
  const hauteur = p.largeur * ratio;
  const nx = Math.min(96, Math.max(2, Math.ceil(p.largeur / pas)));
  const ny = Math.min(64, Math.max(2, Math.ceil(hauteur / pas)));
  const n = (nx + 1) * (ny + 1);
  const positions = new Float32Array(n * 3);
  const normales = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const indices = new Uint32Array(nx * ny * 6);
  let i = 0;
  for (let b = 0; b <= ny; b++) {
    for (let a = 0; a <= nx; a++, i++) {
      const s = a / nx;
      const t = b / ny;
      const d = versDeveloppe(p, (s - 0.5) * p.largeur, (t - 0.5) * hauteur);
      const q = surSurface(d.x, d.y);
      positions.set([q[0] / 1000, q[1] / 1000, q[2] / 1000], i * 3);
      normales.set(normaleSurface(d.x, d.y), i * 3);
      uv.set([s, t], i * 2);
    }
  }
  let k = 0;
  for (let b = 0; b < ny; b++)
    for (let a = 0; a < nx; a++) {
      const o = b * (nx + 1) + a;
      indices.set([o, o + 1, o + nx + 2, o, o + nx + 2, o + nx + 1], k);
      k += 6;
    }
  return { positions, normales, uv, indices };
}

/** Contour pointillé d'une bande : de petits rubans posés sur la tôle (m). */
export function maillerContour(
  zone: ZoneId,
  { trait = 14, vide = 11, epaisseur = 2.4 } = {}
): { positions: Float32Array; indices: Uint32Array } {
  const z = ZONES[zone];
  const positions: number[] = [];
  const indices: number[] = [];
  const ruban = (x0: number, y0: number, x1: number, y1: number) => {
    const longueur = Math.hypot(x1 - x0, y1 - y0);
    const dx = (x1 - x0) / longueur;
    const dy = (y1 - y0) / longueur;
    // Pas ajusté pour que les angles soient toujours tracés.
    const n = Math.max(1, Math.round((longueur + vide) / (trait + vide)));
    const pas = (longueur + vide) / n;
    for (let i = 0; i < n; i++) {
      const d0 = i * pas;
      const d1 = Math.min(longueur, d0 + pas - vide);
      const base = positions.length / 3;
      for (const d of [d0, d1])
        for (const c of [-epaisseur / 2, epaisseur / 2]) {
          const q = surSurface(x0 + dx * d - dy * c, y0 + dy * d + dx * c, DECOLLEMENT * 1.6);
          positions.push(q[0] / 1000, q[1] / 1000, q[2] / 1000);
        }
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  };
  const m = z.largeur / 2;
  ruban(-m, z.yMin, m, z.yMin);
  ruban(m, z.yMin, m, z.yMax);
  ruban(m, z.yMax, -m, z.yMax);
  ruban(-m, z.yMax, -m, z.yMin);
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

/**
 * Intersection d'un rayon (mètres) avec la virole, ramenée au développé (mm).
 * null si le rayon passe à côté ou touche la face arrière en premier.
 */
export function viserVirole(
  origine: Point,
  direction: Point,
  rayon = RAYON_DEVELOPPE / 1000
): { x: number; y: number } | null {
  const [ox, oy, oz] = origine;
  const [dx, dy, dz] = direction;
  const a = dx * dx + dz * dz;
  if (a < 1e-9) return null;
  const b = ox * dx + oz * dz;
  const c = ox * ox + oz * oz - rayon * rayon;
  const delta = b * b - a * c;
  if (delta < 0) return null;
  const t = (-b - Math.sqrt(delta)) / a;
  if (t < 0) return null;
  const px = ox + dx * t;
  const pz = oz + dz * t;
  return { x: Math.atan2(px, pz) * RAYON_DEVELOPPE, y: (oy + dy * t) * 1000 };
}

// ─── Points de vue ──────────────────────────────────────────────────────────

export const VUES = ["accueil", "face", "dos", "dessus", "haute", "milieu", "basse"] as const;
export type VueId = (typeof VUES)[number];

export interface Cadrage {
  /** Azimut autour du baril, 0 = face. */
  azimut: number;
  /** Angle depuis la verticale. */
  polaire: number;
  /** Altitude visée, en mètres. */
  cible: number;
  /** Largeur et hauteur à faire tenir dans le cadre, en mètres. */
  largeur: number;
  hauteur: number;
}

const DEG = Math.PI / 180;

export function cadrage(vue: VueId): Cadrage {
  const entier = { polaire: 79 * DEG, cible: 0.45, largeur: 0.68, hauteur: 1.03 };
  switch (vue) {
    case "accueil":
      return { ...entier, azimut: 24 * DEG, polaire: 75 * DEG };
    // Face et dos : à hauteur d'œil, comme une photo d'élévation
    case "face":
      return { ...entier, azimut: 0, polaire: 87 * DEG };
    case "dos":
      return { ...entier, azimut: Math.PI, polaire: 87 * DEG };
    case "dessus":
      return { azimut: 0, polaire: 34 * DEG, cible: 0.55, largeur: 0.86, hauteur: 1.16 };
    default:
      return {
        azimut: 0,
        polaire: 86 * DEG,
        cible: centreZone(vue) / 1000,
        largeur: 0.7,
        hauteur: (hauteurZone(vue) + 150) / 1000,
      };
  }
}

/** Distance de caméra pour que le cadrage tienne, quel que soit le format d'écran. */
export function distanceCadrage(c: Cadrage, fovVertical: number, aspect: number): number {
  const t = Math.tan((fovVertical * DEG) / 2);
  return Math.max(c.hauteur / 2 / t, c.largeur / 2 / (t * aspect)) + FUT.diametre / 2000;
}

/** Plus court chemin entre deux azimuts. */
export function azimutProche(depuis: number, vers: number): number {
  const d = (vers - depuis) % (2 * Math.PI);
  const court = d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
  return depuis + court;
}

/** cubic-bezier(0.2, 0, 0, 1), la courbe « usinée » du site, approchée. */
export const courbeUsinee = (t: number) => 1 - Math.pow(1 - t, 4);
