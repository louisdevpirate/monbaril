/**
 * Règles anti-spam des formulaires publics (devis pro, contact, aide).
 *
 * Deux risques : un robot qui nous inonde, et un robot qui se sert de nos
 * accusés de réception pour écrire à un tiers depuis noreply@monbaril.fr.
 * D'où : pas de lien dans ce qui est renvoyé au demandeur (nom, société),
 * liens du message désamorcés avant d'arriver dans la boîte de gestion, et
 * réponse « réussie » muette aux robots.
 *
 * Module pur, sans base : testé dans tests/unit/antispam.test.ts.
 */

const LIEN =
  /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|online|site|xyz|top|info|ru|cn|io|me|link|click|shop|store|biz|app|ly|id)(?:\/\S*)?\b/gi;

export const compterLiens = (s: string | null | undefined) => (s ? (s.match(LIEN) ?? []).length : 0);

/** Un lien reçu ne doit jamais être cliquable chez nous : https://x.com devient hxxps://x[.]com. */
export const desamorcer = (s: string) => s.replace(LIEN, (l) => l.replace(/^http/i, "hxxp").replace(/\./g, "[.]"));

/** Un nom, une société : ni lien, ni balise, ni adresse e-mail. */
export const identiteSuspecte = (s: string | null | undefined) =>
  !!s && (/[<>{}\\]|@|https?:|www\./i.test(s) || compterLiens(s) > 0);

/** Au-delà, c'est de la publicité : on l'écarte sans prévenir. */
export const LIENS_MAX = 2;

/** Un humain ne remplit pas un formulaire en moins de 3 s. */
export const DELAI_MIN_MS = 3_000;

/** Pot de miel rempli, ou envoi plus rapide qu'un humain. Sans horodatage (agent, API), on ne juge pas. */
export function estRobot(site: unknown, ouvertLe: unknown, maintenant = Date.now()): boolean {
  if (typeof site === "string" && site.trim() !== "") return true;
  const t = Number(ouvertLe);
  return Number.isFinite(t) && t > 0 && maintenant - t < DELAI_MIN_MS;
}
