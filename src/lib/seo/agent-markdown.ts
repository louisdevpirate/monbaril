/**
 * Négociation de contenu Markdown pour les agents (acceptmarkdown.com).
 *
 * Ce module est volontairement sans aucune dépendance (pas de Supabase, pas de
 * Next) et n'utilise que de la syntaxe TypeScript effaçable : la logique de
 * résolution est testée directement par `node --test` (voir tests/), sans
 * build ni framework. Le route handler /api/agent-markdown lui injecte les
 * données du site (catalogue, collections, articles).
 */

export const SITE_URL = "https://www.monbaril.fr";

/* -------------------------------------------------------------------------- */
/* Analyse de l'en-tête Accept                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Renvoie vrai quand le client préfère du Markdown à du HTML.
 *
 * - `text/markdown` (ou `text/x-markdown`) doit être présent avec un q > 0 ;
 * - un `text/html` explicite de q supérieur l'emporte (navigateurs) ;
 * - un joker `*` ou `text/*` seul ne suffit pas : un client qui n'a pas
 *   demandé du Markdown nommément reçoit la page HTML habituelle.
 */
export function prefereMarkdown(accept: string | null): boolean {
  if (!accept) return false;

  let qMarkdown = -1;
  let qHtml = -1;
  let qJoker = -1;

  for (const morceau of accept.split(",")) {
    const [typeBrut, ...parametres] = morceau.split(";");
    const type = typeBrut.trim().toLowerCase();
    if (!type.includes("/")) continue;

    let q = 1;
    for (const parametre of parametres) {
      const [cle, valeur] = parametre.split("=");
      if (cle.trim().toLowerCase() === "q") {
        const nombre = Number.parseFloat(valeur);
        q = Number.isNaN(nombre) ? 0 : nombre;
      }
    }

    if (type === "text/markdown" || type === "text/x-markdown") {
      qMarkdown = Math.max(qMarkdown, q);
    } else if (type === "text/html") {
      qHtml = Math.max(qHtml, q);
    } else if (type === "*/*" || type === "text/*") {
      qJoker = Math.max(qJoker, q);
    }
  }

  if (qMarkdown <= 0) return false;
  const concurrent = qHtml >= 0 ? qHtml : qJoker;
  return qMarkdown >= concurrent;
}

/**
 * Un chemin est-il candidat à la négociation Markdown ?
 * Les routes API, l'auth callback, l'interne Next et tout ce qui ressemble à
 * un fichier statique (extension en fin de chemin : .txt, .xml, .png…) gardent
 * leur comportement habituel.
 */
export function cheminNegotiable(pathname: string): boolean {
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/auth/")
  ) {
    return false;
  }
  return !/\.[a-zA-Z0-9]{1,10}$/.test(pathname);
}

/* -------------------------------------------------------------------------- */
/* Données injectées par le route handler                                      */
/* -------------------------------------------------------------------------- */

export interface ProduitResume {
  title: string;
  slug: string;
  price: number;
  description: string | null;
}

export interface CategorieResume {
  title: string;
  slug: string;
  description: string | null;
}

export interface ArticleResume {
  slug: string;
  titre: string;
  description: string;
}

export interface DonneesSite {
  produits: ProduitResume[];
  categories: CategorieResume[];
  articles: ArticleResume[];
}

export interface ReponseMarkdown {
  statut: number;
  markdown: string;
}

/* -------------------------------------------------------------------------- */
/* Pages du site                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Pages de contenu servies en Markdown aux agents, avec le résumé qui fait
 * foi pour elles. Une page absente de cette table ET des tables dynamiques
 * (blog, catégories, produits) ET des pages applicatives est une 404.
 */
const PAGES_CONTENU: Record<string, { titre: string; resume: string }> = {
  "/categories": {
    titre: "Collections",
    resume:
      "Le catalogue MonBaril™ par univers. Une seule collection est aujourd'hui en vente : Les Monochromes — le fût 200 L thermolaqué dans la teinte RAL de votre choix. Une collection absente de cette page n'existe pas encore.",
  },
  "/pro": {
    titre: "Professionnels",
    resume:
      "Barils personnalisés pour entreprises (restaurants, bars, concessions, boutiques, bureaux) : teinte RAL de la charte, marquage du logo, tarif dégressif dès 5 unités. Devis sous 48 h via la page contact.",
  },
  "/about": {
    titre: "L'atelier",
    resume:
      "Histoire et démarche de l'atelier MonBaril™ à Longvic (Côte-d'Or), près de Dijon : upcycling de fûts métalliques 200 L, décapage, traitement antirouille et thermolaquage au four.",
  },
  "/faq": {
    titre: "FAQ",
    resume:
      "Délais (fabrication à la commande, 7 à 10 jours ouvrés), livraison en France métropolitaine et à Monaco sur palette, retrait à l'atelier sur rendez-vous, finitions mat/brillant/grainé, entretien.",
  },
  "/contact": {
    titre: "Contact",
    resume:
      "Formulaire de contact et demandes sur mesure. Email : contact@monbaril.fr — Téléphone : +33 7 70 59 36 04. Adresse : 330 rue de la Via Agrippa, 21600 Longvic, France.",
  },
  "/blog": {
    titre: "Blog — guides de l'atelier",
    resume:
      "Guides écrits par l'atelier : thermolaquage, choix d'une teinte RAL, idées d'aménagement avec un fût métallique, upcycling et décoration industrielle.",
  },
  "/terms": {
    titre: "Conditions générales de vente",
    resume:
      "CGV de monbaril.fr : fabrication à la commande, paiement sécurisé via Stripe, livraison sur palette en France métropolitaine et à Monaco.",
  },
  "/privacy": {
    titre: "Politique de confidentialité",
    resume:
      "Traitement des données personnelles sur monbaril.fr : commandes, compte client, mesure d'audience. Contact : contact@monbaril.fr.",
  },
  "/mentions-legales": {
    titre: "Mentions légales",
    resume:
      "Éditeur du site : MonBaril™, SIRET 95336154000016, 330 rue de la Via Agrippa, 21600 Longvic, France.",
  },
  "/careers": {
    titre: "Carrières",
    resume: "Page carrières de MonBaril™.",
  },
};

/**
 * Pages applicatives : elles existent (jamais de 404) mais n'ont pas de
 * contenu éditorial à servir en Markdown — un agent est renvoyé vers la page
 * HTML et les pages de contenu.
 */
const PREFIXES_APPLICATIFS = ["/admin"];
const PAGES_APPLICATIVES = new Set([
  "/login",
  "/login-jwt",
  "/signup",
  "/signup/complete",
  "/signup/pending",
  "/forgot-password",
  "/reset-password",
  "/cart",
  "/orders",
  "/profile",
  "/favorites",
  "/success",
  "/sitemap",
]);

/* -------------------------------------------------------------------------- */
/* Construction des réponses                                                   */
/* -------------------------------------------------------------------------- */

const prixEnEuros = (centimes: number) =>
  `${(centimes / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;

function markdownAccueil(donnees: DonneesSite): string {
  const catalogue =
    donnees.produits.length > 0
      ? donnees.produits
          .map(
            (produit) =>
              `- [${produit.title}](${SITE_URL}/products/${produit.slug}) — ${prixEnEuros(produit.price)}`
          )
          .join("\n")
      : `- [Baril Monochrome](${SITE_URL}/products/baril-monochrome)`;

  return `# MonBaril™ — fûts métalliques 200 L transformés en pièces de design

> MonBaril™ est une marque française qui transforme des fûts métalliques industriels 200 L en pièces de design uniques. Chaque baril est décapé, traité contre la rouille puis thermolaqué (peinture poudre électrostatique cuite au four) dans l'atelier de Longvic (Côte-d'Or), près de Dijon. À ne pas confondre avec d'autres enseignes françaises au nom proche.

## En vente

${catalogue}

Caractéristiques communes : fût d'acier de 200 L, 590 mm de diamètre, 910 mm de hauteur, tôle de 1 mm, environ 20 kg ; 213 teintes du nuancier RAL Classic ; finitions mat, brillant ou grainé ; fabrication à la commande en 7 à 10 jours ouvrés ; livraison France métropolitaine et Monaco sur palette.

## Pages utiles

- [Collections](${SITE_URL}/categories) — le catalogue par univers
- [Professionnels](${SITE_URL}/pro) — barils personnalisés pour entreprises, devis sous 48 h
- [FAQ](${SITE_URL}/faq) — délais, livraison, retrait, finitions, entretien
- [L'atelier](${SITE_URL}/about) — histoire et démarche d'upcycling
- [Blog](${SITE_URL}/blog) — guides de l'atelier
- [Contact](${SITE_URL}/contact) — contact@monbaril.fr, +33 7 70 59 36 04

## Pour les agents

- Index destiné aux agents (cas d'usage inclus) : ${SITE_URL}/llms.txt
- Texte intégral des guides : ${SITE_URL}/llms-full.txt
- Plan du site : ${SITE_URL}/sitemap.xml
- Cette page existe aussi en HTML : ${SITE_URL}/ (demander \`Accept: text/html\`)
`;
}

function markdownPageContenu(
  chemin: string,
  page: { titre: string; resume: string },
  donnees: DonneesSite
): string {
  const complement =
    chemin === "/blog" && donnees.articles.length > 0
      ? `\n\n## Guides publiés\n\n${donnees.articles
          .map(
            (article) =>
              `- [${article.titre}](${SITE_URL}/blog/${article.slug}) : ${article.description}`
          )
          .join("\n")}`
      : chemin === "/categories" && donnees.categories.length > 0
        ? `\n\n## Collections en vente\n\n${donnees.categories
            .map(
              (categorie) =>
                `- [${categorie.title}](${SITE_URL}/categories/${categorie.slug})${categorie.description ? ` : ${categorie.description}` : ""}`
            )
            .join("\n")}`
        : "";

  return `# ${page.titre} — MonBaril™

${page.resume}
${complement}

---

- Page HTML : ${SITE_URL}${chemin}
- Index agents : ${SITE_URL}/llms.txt
`;
}

function markdownProduit(produit: ProduitResume): string {
  const description = produit.description
    ? `\n\n${produit.description}`
    : "";

  return `# ${produit.title} — MonBaril™

${prixEnEuros(produit.price)} — fût métallique 200 L décapé, traité contre la rouille puis thermolaqué au four à Longvic (Côte-d'Or). Finition au choix (mat, brillant, grainé), fabrication à la commande en 7 à 10 jours ouvrés, livraison France métropolitaine et Monaco sur palette.${description}

---

- Fiche produit (configurateur de teinte RAL, achat) : ${SITE_URL}/products/${produit.slug}
- Version professionnelle avec logo, sur devis : ${SITE_URL}/pro
- Index agents : ${SITE_URL}/llms.txt
`;
}

function markdownCategorie(categorie: CategorieResume): string {
  const description = categorie.description
    ? `\n\n${categorie.description}`
    : "";

  return `# ${categorie.title} — MonBaril™

Collection MonBaril™ : fûts métalliques 200 L thermolaqués, fabriqués à la commande à Longvic (Côte-d'Or).${description}

---

- Page de la collection : ${SITE_URL}/categories/${categorie.slug}
- Toutes les collections : ${SITE_URL}/categories
- Index agents : ${SITE_URL}/llms.txt
`;
}

function markdownArticle(article: ArticleResume): string {
  return `# ${article.titre} — MonBaril™

${article.description}

Le texte intégral de ce guide, en Markdown, est publié dans ${SITE_URL}/llms-full.txt.

---

- Article HTML : ${SITE_URL}/blog/${article.slug}
- Tous les guides : ${SITE_URL}/blog
- Index agents : ${SITE_URL}/llms.txt
`;
}

function markdownPageApplicative(chemin: string): string {
  return `# Page applicative — MonBaril™

\`${chemin}\` est une page applicative de monbaril.fr (compte, panier, commande ou administration) : elle n'a pas de contenu éditorial à servir en Markdown et nécessite le HTML, parfois une session.

- Page HTML : ${SITE_URL}${chemin}
- Contenu du site destiné aux agents : ${SITE_URL}/llms.txt
`;
}

export function markdown404(chemin: string): string {
  return `# 404 — Page introuvable sur monbaril.fr

La page \`${chemin}\` n'existe pas (ou plus) sur monbaril.fr : l'adresse est erronée, ou le contenu a été déplacé ou retiré. Ne pas inventer de contenu pour cette URL.

Pour trouver la bonne information :

- Index du site destiné aux agents : ${SITE_URL}/llms.txt
- Plan du site (toutes les pages publiques) : ${SITE_URL}/sitemap.xml
- Accueil : ${SITE_URL}/
- Contact : ${SITE_URL}/contact
`;
}

/* -------------------------------------------------------------------------- */
/* Résolution                                                                  */
/* -------------------------------------------------------------------------- */

/** Normalise un chemin : minuscules non forcées, slash final retiré sauf racine. */
export function normaliserChemin(chemin: string): string {
  const sansRequete = chemin.split("?")[0].split("#")[0];
  if (sansRequete.length > 1 && sansRequete.endsWith("/")) {
    return sansRequete.slice(0, -1);
  }
  return sansRequete || "/";
}

/**
 * Résout un chemin demandé en Markdown vers sa réponse (statut + corps).
 * Les statuts suivent ceux du site : une URL qui renverrait 404 en HTML
 * renvoie 404 en Markdown, avec un corps explicite et des liens de repli.
 */
export function resoudreRequeteMarkdown(
  cheminBrut: string,
  donnees: DonneesSite
): ReponseMarkdown {
  const chemin = normaliserChemin(cheminBrut);

  if (chemin === "/") {
    return { statut: 200, markdown: markdownAccueil(donnees) };
  }

  const pageContenu = PAGES_CONTENU[chemin];
  if (pageContenu) {
    return {
      statut: 200,
      markdown: markdownPageContenu(chemin, pageContenu, donnees),
    };
  }

  if (chemin.startsWith("/blog/")) {
    const slug = chemin.slice("/blog/".length);
    const article = donnees.articles.find((a) => a.slug === slug);
    if (article) {
      return { statut: 200, markdown: markdownArticle(article) };
    }
    return { statut: 404, markdown: markdown404(chemin) };
  }

  if (chemin.startsWith("/categories/")) {
    const slug = chemin.slice("/categories/".length);
    const categorie = donnees.categories.find((c) => c.slug === slug);
    if (categorie) {
      return { statut: 200, markdown: markdownCategorie(categorie) };
    }
    return { statut: 404, markdown: markdown404(chemin) };
  }

  if (chemin.startsWith("/products/")) {
    const slug = chemin.slice("/products/".length);
    const produit = donnees.produits.find((p) => p.slug === slug);
    if (produit) {
      return { statut: 200, markdown: markdownProduit(produit) };
    }
    return { statut: 404, markdown: markdown404(chemin) };
  }

  if (
    PAGES_APPLICATIVES.has(chemin) ||
    PREFIXES_APPLICATIFS.some((prefixe) => chemin.startsWith(`${prefixe}/`) || chemin === prefixe)
  ) {
    return { statut: 200, markdown: markdownPageApplicative(chemin) };
  }

  return { statut: 404, markdown: markdown404(chemin) };
}
