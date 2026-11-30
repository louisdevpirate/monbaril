import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Liens signés : un client suit sa commande, un fabricant ouvre son dossier,
 * sans compte ni mot de passe. Le jeton dérive de l'identifiant et d'un secret
 * serveur ; il n'ouvre que la portée pour laquelle il a été émis.
 */
export type Portee =
  | "fichier"
  | "suivi"
  | "atelier"
  | "atelier-file"
  | "ticket"
  | "devis"
  | "opposition";

function secret(): string {
  const s = process.env.COMMERCE_SECRET ?? process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("COMMERCE_SECRET ou JWT_SECRET manquant (16 caractères minimum)");
  return s;
}

export function jeton(portee: Portee, id: string): string {
  // Changer ATELIER_VERSION révoque d'un coup tous les liens atelier diffusés.
  const version = portee.startsWith("atelier") ? `:${process.env.ATELIER_VERSION ?? "1"}` : "";
  return createHmac("sha256", secret()).update(`${portee}:${id}${version}`).digest("base64url").slice(0, 32);
}

export function jetonValide(portee: Portee, id: string, recu: string | null | undefined): boolean {
  if (!recu) return false;
  const a = Buffer.from(jeton(portee, id));
  const b = Buffer.from(recu);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const sha256 = (d: string | Buffer) => createHash("sha256").update(d).digest("hex");

export const baseUrl = () =>
  (process.env.NEXT_PUBLIC_BASE_URL ?? "https://www.monbaril.fr").replace(/\/$/, "");

export const lienSuivi = (id: string) => `${baseUrl()}/suivi/${id}?j=${jeton("suivi", id)}`;
export const lienAtelier = (id: string) => `${baseUrl()}/atelier/${id}?j=${jeton("atelier", id)}`;
export const lienFileAtelier = () => `${baseUrl()}/atelier?j=${jeton("atelier-file", "file")}`;
export const lienTicket = (id: string) => `${baseUrl()}/aide/${id}?j=${jeton("ticket", id)}`;
export const lienDevis = (id: string) => `${baseUrl()}/api/pro/${id}/proposition?j=${jeton("devis", id)}`;
