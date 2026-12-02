import { createClient } from "@supabase/supabase-js";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import ProductSeoContent, { productFaq } from "@/components/products/ProductSeoContent";
import { texteBrut } from "@/lib/blog/texte";
import { PRIX_UNITAIRE } from "@/lib/offre/tarif";
import { supabaseConfig } from "@/lib/supabase/config";
import ProductPageClient from "./ProductPageClient";

const SITE_URL = "https://www.monbaril.fr";

/**
 * Les barils monochromes se configurent sur la page produit (nuancier RAL
 * complet + finition). Les autres collections sont des designs arrêtés, dont
 * les coloris sont choisis en amont — comme un iPhone, pas comme un t-shirt uni.
 * Le test porte sur le slug de collection pour rester vrai quel que soit son
 * libellé exact (« monochromes », « les-monochromes »…).
 */
function isConfigurableCategory(categoryid: string | null | undefined) {
  return !!categoryid && /monochrome/i.test(categoryid);
}

/** Prix affiché et balisé : la grille officielle pour le Monochrome, jamais la base. */
const prixDe = (product: { price: number; categoryid?: string | null }) =>
  isConfigurableCategory(product.categoryid) ? PRIX_UNITAIRE.monochrome : product.price;

// `cache` mutualise la lecture entre generateMetadata et la page.
const getProduct = cache(async (slug: string) => {
  const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey);
  const { data } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();
  return data;
});

/**
 * Titre de résultat de recherche : le nom saisi en admin (« Baril Monochrome »)
 * dit ce que c'est pour la marque, pas pour quelqu'un qui cherche un « fût 200 L
 * thermolaqué ». On complète pour la collection monochrome, et on laisse le
 * titre tel quel pour les autres produits.
 */
function seoTitle(title: string, configurable: boolean) {
  return configurable ? `${title} : fût 200 L thermolaqué, RAL au choix` : title;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) {
    return { title: "Produit introuvable" };
  }

  const priceEur = (prixDe(product) / 100).toFixed(2);
  const configurable = isConfigurableCategory(product.categoryid);
  const title = seoTitle(product.title, configurable);
  const description =
    product.description ||
    `${product.title} — baril MonBaril upcyclé, ${priceEur} €.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/products/${product.slug}`,
    },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "MonBaril™",
      title,
      description,
      url: `${SITE_URL}/products/${product.slug}`,
      images: [{ url: product.image, width: 1200, height: 1200, alt: product.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [product.image],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">😞</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">
            Produit introuvable
          </h1>
          <p className="text-gray-600 mb-6">
            Ce produit n&apos;existe pas ou n&apos;est plus disponible.
          </p>
          <Link
            href="/categories"
            className="bg-orange-500 text-white px-6 py-3 rounded-xl hover:bg-orange-600 transition-colors"
          >
            Voir nos produits
          </Link>
        </div>
      </div>
    );
  }

  const configurable = isConfigurableCategory(product.categoryid);
  const url = `${SITE_URL}/products/${product.slug}`;
  const image = product.image.startsWith("http") ? product.image : `${SITE_URL}${product.image}`;
  const faq = productFaq(configurable);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name: product.title,
        description: product.description,
        url,
        image,
        sku: product.id,
        category: "Décoration > Fûts métalliques thermolaqués",
        brand: {
          "@type": "Brand",
          name: "MonBaril",
        },
        manufacturer: { "@id": `${SITE_URL}/#organization` },
        // Tous les barils partent du même fût : cotes identiques à celles publiées
        // sur la page pro et dans le guide des dimensions, confirmées par l'atelier.
        material: "Acier (tôle de 1 mm), thermolaqué",
        width: { "@type": "QuantitativeValue", value: 590, unitCode: "MMT" },
        depth: { "@type": "QuantitativeValue", value: 590, unitCode: "MMT" },
        height: { "@type": "QuantitativeValue", value: 910, unitCode: "MMT" },
        weight: { "@type": "QuantitativeValue", value: 20, unitCode: "KGM" },
        offers: {
          "@type": "Offer",
          url,
          priceCurrency: "EUR",
          price: (prixDe(product) / 100).toFixed(2),
          // Fabriqué à la commande ; l'état « neuf » n'est pas affirmé pour un fût reconditionné.
          availability: "https://schema.org/MadeToOrder",
          seller: { "@id": `${SITE_URL}/#organization` },
          // Mêmes 14 jours que la FAQ et les CGV : le balisage doit dire ce que
          // la page dit, pas une politique plus généreuse.
          hasMerchantReturnPolicy: {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "FR",
            returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
            merchantReturnDays: 14,
          },
        },
        // Pas d'aggregateRating tant qu'il ne reflète pas de vrais avis :
        // Google Merchant/Search peut désindexer ou pénaliser un rich result
        // dont la note ne peut pas être vérifiée sur un avis tiers.
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Collections", item: `${SITE_URL}/categories` },
          { "@type": "ListItem", position: 3, name: product.title, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faq.map((q) => ({
          "@type": "Question",
          name: q.question,
          acceptedAnswer: { "@type": "Answer", text: texteBrut(q.reponse) },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <ProductPageClient initialProduct={product} configurable={configurable}>
        <ProductSeoContent configurable={configurable} />
      </ProductPageClient>
    </>
  );
}
