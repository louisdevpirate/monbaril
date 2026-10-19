import { notFound } from "next/navigation";
import CollectionEditorial from "@/components/sections/CollectionEditorial";
import { editorialFor } from "@/lib/catalog/editorial";
import { getCategoryBySlug, getProductsOfCategory } from "@/lib/catalog/server";
import { texteBrut } from "@/lib/blog/texte";
import CategoryPageClient from "./CategoryPageClient";

const SITE_URL = "https://www.monbaril.fr";

// Une collection change rarement ; cinq minutes suffisent pour qu'un produit
// désactivé en admin disparaisse sans que chaque visite interroge la base.
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const products = await getProductsOfCategory(category.id);
  const editorial = editorialFor(slug);
  const url = `${SITE_URL}/categories/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        url,
        name: category.title,
        description: category.description,
        inLanguage: "fr-FR",
        isPartOf: { "@id": `${SITE_URL}/#organization` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: products.length,
          itemListElement: products.map((product, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE_URL}/products/${product.slug}`,
            name: product.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Collections", item: `${SITE_URL}/categories` },
          { "@type": "ListItem", position: 3, name: category.title, item: url },
        ],
      },
      // Même contenu que la FAQ affichée plus bas : Google n'accepte ce
      // balisage que s'il reprend du texte réellement visible sur la page.
      ...(editorial && editorial.faq.length > 0
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              mainEntity: editorial.faq.map((q) => ({
                "@type": "Question",
                name: q.question,
                acceptedAnswer: { "@type": "Answer", text: texteBrut(q.reponse) },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CategoryPageClient slug={slug} category={category} initialProducts={products}>
        {editorial && <CollectionEditorial editorial={editorial} />}
      </CategoryPageClient>
    </>
  );
}
