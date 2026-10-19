import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { editorialFor } from "@/lib/catalog/editorial";
import { getCategoryBySlug } from "@/lib/catalog/server";

const SITE_URL = "https://www.monbaril.fr";

/**
 * Sans titre propre, les pages collection héritent de celui du site : autant
 * d'URL distinctes affichées sous un seul et même libellé dans les résultats de
 * recherche. Le titre et la description sortent des champs déjà saisis en base
 * — l'admin édite la collection, le référencement suit — sauf quand un texte
 * éditorial en fournit de plus précis, écrits pour la requête visée.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const alternates = { canonical: `/categories/${slug}` };

  const category = await getCategoryBySlug(slug);

  // Une collection désactivée doit répondre 404, pas une page vide en 200 :
  // sinon Google la garde dans l'index comme « soft 404 ».
  if (!category) notFound();

  const editorial = editorialFor(slug);
  const title = editorial?.titreSeo ?? category.title;

  // La description saisie en admin est écrite pour la page, pas pour Google :
  // elle reste la meilleure source, avec un repli qui nomme quand même l'objet.
  const description =
    editorial?.descriptionSeo ??
    category.description ??
    `${category.title} — fûts métalliques 200 L décapés et thermolaqués en France par MonBaril.`;

  return {
    title,
    description,
    alternates,
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "MonBaril™",
      title: `${title} | MonBaril™`,
      description,
      url: `${SITE_URL}/categories/${slug}`,
      ...(category.image ? { images: [{ url: category.image, alt: category.title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | MonBaril™`,
      description,
      ...(category.image ? { images: [category.image] } : {}),
    },
  };
}

export default function CategoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
