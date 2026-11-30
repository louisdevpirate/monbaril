import { MetadataRoute } from "next";

const baseUrl = "https://www.monbaril.fr";

/**
 * Pages privées ou sans valeur pour la recherche. `/_next/` n'y figure plus :
 * c'est là que se trouvent le CSS et le JavaScript dont les moteurs ont besoin
 * pour afficher la page. Googlebot avait sa propre règle et passait outre, mais
 * Bing — et donc les assistants qui s'appuient sur son index — suivait la règle
 * générale et ne voyait qu'une page sans style ni script.
 */
const PRIVATE_PATHS = [
  "/admin/",
  "/api/",
  "/private/",
  "/profile",
  "/orders",
  "/favorites",
  "/cart",
  "/commande",
  "/suivi",
  "/atelier",
  "/success",
];

/**
 * Robots d'assistants IA admis explicitement. Le site veut être cité dans les
 * réponses de ChatGPT, Claude, Perplexity et Gemini : le dire noir sur blanc
 * évite qu'un pare-feu ou une règle future les écarte par défaut.
 * La politique de citation est précisée dans /llms.txt.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
      {
        userAgent: AI_CRAWLERS,
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
