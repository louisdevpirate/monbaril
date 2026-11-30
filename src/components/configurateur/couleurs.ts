import { RAL_CLASSIC, RAL_FAVORITES, findRal, type RalColor } from "@/lib/ral";
import { RAL_INDISPONIBLES } from "@/lib/offre/produit";

/** Teintes réellement proposées : le nuancier moins celles du prestataire indisponibles. */
export const teintesDisponibles = (
  indisponibles: ReadonlySet<string> = RAL_INDISPONIBLES
): RalColor[] => RAL_CLASSIC.filter((c) => !indisponibles.has(c.code));

export const favoris = (indisponibles: ReadonlySet<string> = RAL_INDISPONIBLES): RalColor[] =>
  RAL_FAVORITES.filter((code) => !indisponibles.has(code)).map((code) => findRal(code)!);

const NOMS: Record<string, string> = {
  "1": "Jaunes et beiges",
  "2": "Orangés",
  "3": "Rouges et roses",
  "4": "Violets",
  "5": "Bleus",
  "6": "Verts",
  "7": "Gris",
  "8": "Bruns",
  "9": "Blancs et noirs",
};

export interface Famille {
  id: string;
  nom: string;
  teintes: RalColor[];
}

export function familles(teintes: RalColor[]): Famille[] {
  return Object.entries(NOMS)
    .map(([id, nom]) => ({ id, nom, teintes: teintes.filter((c) => c.code[4] === id) }))
    .filter((f) => f.teintes.length > 0);
}

const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Recherche par code (« 7016 », « ral7016 ») ou par nom, sans accents. */
export function chercher(teintes: RalColor[], requete: string): RalColor[] {
  const q = normaliser(requete).replace(/^ral\s*/, "");
  if (!q) return teintes;
  const mots = q.split(" ");
  return teintes.filter((c) => {
    const cible = `${c.code.slice(4)} ${normaliser(c.name)}`;
    return mots.every((m) => cible.includes(m));
  });
}

/** Luminance relative WCAG : choisit un trait clair ou sombre sur la teinte. */
export function estClaire(hex: string): boolean {
  const l = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] > 0.3;
}
