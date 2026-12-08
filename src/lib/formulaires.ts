/**
 * Garde-fous communs aux formulaires publics (contact, devis pro).
 *
 * Ce que l'on reçoit du navigateur finit dans un e-mail HTML envoyé depuis
 * noreply@monbaril.fr : tout est donc échappé, borné, et les liens sont
 * désamorcés. Les robots sont écartés sans le leur dire (pot de miel, envoi
 * trop rapide) ; un message douteux arrive quand même, marqué « À VÉRIFIER »,
 * pour ne jamais perdre un vrai client.
 */

export const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Texte libre : caractères de contrôle retirés (sauf retours à la ligne), longueur bornée. */
export function texte(v: unknown, max: number, multiligne = false): string {
  if (typeof v !== "string") return "";
  const propre = v
    .normalize("NFC")
    .replace(multiligne ? /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g : /[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, multiligne ? "" : " ")
    .trim();
  return propre.slice(0, max);
}

export const EMAIL = /^[^\s@<>"',;]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/i;

const LIEN = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|online|site|xyz|top|info|ru|cn|io|me|link|click|shop|store|biz|app|ly|id)(?:\/\S*)?\b/gi;

export const compterLiens = (s: string) => (s.match(LIEN) ?? []).length;

/** Un lien ne doit jamais être cliquable dans le mail reçu : on le neutralise. */
export const desamorcer = (s: string) =>
  s.replace(LIEN, (l) => l.replace(/^http/i, "hxxp").replace(/\./g, "[.]"));

/** Un nom, une société : pas de lien, pas de balise, pas d'adresse e-mail. */
export const identiteSuspecte = (s: string) => /[<>{}\\]|@|https?:|www\./i.test(s) || compterLiens(s) > 0;

/* ---------------------------------------------------------------- robots */

/** Délai minimal entre l'ouverture de la page et l'envoi : un humain ne remplit pas un formulaire en 3 s. */
const DELAI_MIN_MS = 3_000;

export function robot(b: Record<string, unknown>): boolean {
  // Pot de miel : champ invisible pour un humain, rempli par les robots.
  if (typeof b.site === "string" && b.site.trim() !== "") return true;
  const ouvert = Number(b.ouvertLe);
  if (Number.isFinite(ouvert) && ouvert > 0 && Date.now() - ouvert < DELAI_MIN_MS) return true;
  return false;
}

/* ------------------------------------------------------- limite de débit */

/**
 * Compteur en mémoire, par instance. Imparfait en serverless (chaque instance
 * a le sien), mais il suffit à casser une rafale depuis une même adresse.
 */
const compteurs = new Map<string, { n: number; fin: number }>();

export function ipDe(req: Request): string {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnue";
}

export function tropDeDemandes(cle: string, max: number, fenetreMs: number): boolean {
  const maintenant = Date.now();
  if (compteurs.size > 5_000) for (const [k, v] of compteurs) if (v.fin < maintenant) compteurs.delete(k);
  const c = compteurs.get(cle);
  if (!c || c.fin < maintenant) {
    compteurs.set(cle, { n: 1, fin: maintenant + fenetreMs });
    return false;
  }
  c.n += 1;
  return c.n > max;
}

/** Lit le corps JSON en refusant les envois démesurés. */
export async function lireCorps(req: Request, max = 20_000): Promise<Record<string, unknown> | null> {
  const t = await req.text();
  if (t.length > max) return null;
  try {
    const v = JSON.parse(t);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function envoyer(opts: { from: string; replyTo: string; sujet: string; html: string; texte: string }) {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({
      from: opts.from,
      to: ["louisdole.pro@gmail.com"],
      reply_to: opts.replyTo,
      // Un sujet tient sur une ligne.
      subject: opts.sujet.replace(/[\r\n]+/g, " ").slice(0, 200),
      html: opts.html,
      text: opts.texte,
    }),
  });
}
