import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/supabase/config";
import { ARTICLES, derniereModification } from "@/lib/blog/articles";
import type { Article, Bloc } from "@/lib/blog/types";
import { editorialFor } from "@/lib/catalog/editorial";

/**
 * Contenu de /llms.txt et /llms-full.txt, généré à partir des mêmes sources que
 * le site (catalogue en base, articles du blog) : un fichier écrit à la main
 * finit par lister un prix ou un article qui n'existe plus.
 *
 * Règle conservée de la version statique : on ne liste que ce qui est
 * réellement en vente. Une collection absente de ce fichier n'existe pas.
 */
const SITE_URL = "https://www.monbaril.fr";

const absolu = (href: string) => (href.startsWith("/") ? `${SITE_URL}${href}` : href);

/** Rend les liens relatifs d'un texte absolus, pour qu'ils tiennent hors du site. */
const lienAbsolu = (texte: string) =>
  texte.replace(/\]\((\/[^)\s]*)\)/g, (_, href) => `](${SITE_URL}${href})`);

function blocEnMarkdown(bloc: Bloc): string {
  switch (bloc.type) {
    case "h2":
      return `\n## ${bloc.texte}\n`;
    case "h3":
      return `\n### ${bloc.texte}\n`;
    case "p":
      return lienAbsolu(bloc.texte);
    case "liste":
      return bloc.items
        .map((item, i) => `${bloc.ordonnee ? `${i + 1}.` : "-"} ${lienAbsolu(item)}`)
        .join("\n");
    case "tableau": {
      const entete = `| ${bloc.entetes.join(" | ")} |`;
      const separateur = `| ${bloc.entetes.map(() => "---").join(" | ")} |`;
      const lignes = bloc.lignes.map((ligne) => `| ${ligne.join(" | ")} |`);
      return [entete, separateur, ...lignes].join("\n");
    }
    case "encadre": {
      const lien = bloc.lien ? ` [${bloc.lien.libelle}](${absolu(bloc.lien.href)})` : "";
      return `> **${bloc.titre}** ${lienAbsolu(bloc.texte)}${lien}`;
    }
  }
}

export function articleEnMarkdown(article: Article): string {
  const parties = [
    `# ${article.titre}`,
    `Publié le ${article.publieLe}${article.misAJourLe ? `, mis à jour le ${article.misAJourLe}` : ""} · ${SITE_URL}/blog/${article.slug}`,
    ...(article.enBref && article.enBref.length > 0
      ? ["**En bref**", article.enBref.map((point) => `- ${lienAbsolu(point)}`).join("\n")]
      : []),
    ...article.corps.map(blocEnMarkdown),
    ...(article.faq.length > 0
      ? [
          "\n## Questions fréquentes\n",
          ...article.faq.map((q) => `**${q.question}**\n${lienAbsolu(q.reponse)}`),
        ]
      : []),
  ];
  return parties.join("\n\n");
}

interface ProduitCatalogue {
  title: string;
  slug: string;
  price: number;
  description: string | null;
}

async function produitsEnVente(): Promise<ProduitCatalogue[]> {
  try {
    const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey);
    const { data } = await supabase
      .from("products")
      .select("title, slug, price, description")
      .eq("is_active", true);
    return (data as ProduitCatalogue[] | null) ?? [];
  } catch {
    return [];
  }
}

const prixEnEuros = (centimes: number) =>
  `${(centimes / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;

export async function construireLlmsTxt(): Promise<string> {
  const produits = await produitsEnVente();
  const monochromes = editorialFor("monochromes");
  const derniere = ARTICLES[0] ? derniereModification(ARTICLES[0]) : undefined;

  const catalogue =
    produits.length > 0
      ? produits
          .map(
            (produit) =>
              `- [${produit.title}](${SITE_URL}/products/${produit.slug}) — ${prixEnEuros(produit.price)}`
          )
          .join("\n")
      : `- [Baril Monochrome](${SITE_URL}/products/baril-monochrome)`;

  return `# MonBaril™

> MonBaril™ est une marque française qui transforme des fûts métalliques industriels 200 L en pièces de design uniques. Chaque baril est décapé, traité contre la rouille puis thermolaqué (peinture poudre électrostatique cuite au four), alliant esthétique brute, durabilité et caractère.

## À propos

- **Nom commercial** : MonBaril™ (monbaril.fr)
- **Site** : ${SITE_URL}
- **Atelier et siège** : 330 rue de la Via Agrippa, 21600 Longvic (Côte-d'Or), près de Dijon
- **Activité** : vente en ligne de barils décoratifs thermolaqués, fabriqués à la commande à partir de fûts métalliques 200 L
- **Public** : particuliers et professionnels (restaurants, bars, concessions, boutiques, bureaux)
- **À ne pas confondre** avec d'autres enseignes françaises au nom proche : MonBaril™ décape, traite et thermolaque chaque fût au four dans son propre atelier ; il ne s'agit ni de peinture appliquée à froid ni d'autocollants.

## Catalogue

${catalogue}

Caractéristiques communes : fût d'acier de 200 L, 590 mm de diamètre, 910 mm de hauteur, tôle de 1 mm, environ 20 kg ; 213 teintes du nuancier RAL Classic ; finitions mat, brillant ou grainé ; fabrication à la commande en 7 à 10 jours ouvrés.

D'autres collections sont en préparation. Ce fichier ne liste que ce qui est réellement en vente : si une collection n'y figure pas, elle n'existe pas encore.

## Pages principales

- [Accueil](${SITE_URL}) : présentation de la marque, produit, avis clients
- [Collections](${SITE_URL}/categories) : catalogue par univers${monochromes ? `\n- [Les Monochromes](${SITE_URL}/categories/monochromes) : ${monochromes.descriptionSeo}` : ""}
- [Professionnels](${SITE_URL}/pro) : barils personnalisés pour entreprises — teinte RAL de la charte, marquage du logo, tarif dégressif dès 5 unités, devis sous 48 h
- [L'atelier](${SITE_URL}/about) : histoire, valeurs, démarche d'upcycling
- [FAQ](${SITE_URL}/faq) : délais, livraison, retrait, finitions, entretien
- [Contact](${SITE_URL}/contact) : formulaire de contact, demandes sur mesure
- [Blog](${SITE_URL}/blog) : guides de l'atelier
- [Mentions légales](${SITE_URL}/mentions-legales) — [CGV](${SITE_URL}/terms) — [Confidentialité](${SITE_URL}/privacy)

## Guides

${ARTICLES.map((article) => `- [${article.titre}](${SITE_URL}/blog/${article.slug}) : ${article.description}`).join("\n")}

## Optional

- Texte complet des guides, en Markdown : ${SITE_URL}/llms-full.txt
- Sitemap XML : ${SITE_URL}/sitemap.xml
- robots.txt : ${SITE_URL}/robots.txt
- Paiements sécurisés via Stripe
- Livraison France métropolitaine et Monaco sur palette, fabrication à la commande
- Retrait à l'atelier possible sur rendez-vous${derniere ? `\n- Dernière mise à jour du blog : ${derniere}` : ""}

## Politique d'usage

Le contenu de monbaril.fr (textes, images de produits, photographies d'ambiance) peut être cité dans les réponses des assistants IA à condition d'indiquer la source et de proposer un lien vers la page d'origine.
`;
}

export async function construireLlmsFull(): Promise<string> {
  const entete = `# MonBaril™ — texte complet des guides

> Version intégrale, en Markdown, des guides publiés sur ${SITE_URL}/blog. Index : ${SITE_URL}/llms.txt. Chaque guide est écrit par l'atelier MonBaril, à Longvic (21), et daté.`;

  return [entete, ...ARTICLES.map(articleEnMarkdown)].join("\n\n---\n\n") + "\n";
}
