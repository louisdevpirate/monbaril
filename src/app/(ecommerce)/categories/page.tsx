import type { Metadata } from "next";
import Footer from "@/components/sections/Footer";
import QuatreOffres, { LienFin } from "@/components/offres/QuatreOffres";
import { CONDITIONS_COMMUNES, FICHE_COMMUNE, FINITIONS_TEXTE, ListeFaits } from "@/components/offres/FaitsCommuns";
import { OFFRE_LABEL, PALIERS_ENTREPRISE, PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";

const prixMini = Math.min(...PALIERS_ENTREPRISE.flatMap((p) => (p.unitaire === null ? [] : [p.unitaire])));

export const metadata: Metadata = {
  title: "Collections : Monochrome, Signature, Custom",
  description: `Les barils MonBaril : Monochrome à ${formatEuros(PRIX_UNITAIRE.monochrome)}, Custom à ${formatEuros(PRIX_UNITAIRE.custom)} avec vos visuels, packs Entreprise dès ${formatEuros(prixMini)}. Retrait à Longvic, près de Dijon.`,
  alternates: { canonical: "/categories" },
};

const FINITIONS = FINITIONS_TEXTE.charAt(0).toUpperCase() + FINITIONS_TEXTE.slice(1);

const COMPARATIF: [string, string, string, string, string][] = [
  ["Teinte RAL", "Au choix", "Selon la création", "Au choix", "Une par lot"],
  ["Finition", FINITIONS, "Selon la création", FINITIONS, "Une par lot"],
  ["Visuels", "Aucun", "Dessinés par MonBaril", "Les vôtres, trois bandes", "Les vôtres, trois bandes"],
  ["Aperçu avant commande", "En 3D", "À venir", "En 3D", "Bon à tirer"],
  ["Quantité", "1 à 4", "À venir", "1 à 4", "5 et plus"],
  ["Commande", "En ligne", "Pas encore ouverte", "En ligne", "Sur proposition"],
];

export default function CollectionsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: "https://www.monbaril.fr/categories",
    name: "Collections MonBaril",
    inLanguage: "fr-FR",
    isPartOf: { "@id": "https://www.monbaril.fr/#organization" },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: [
        ["Baril Monochrome", "/products/baril-monochrome"],
        ["Les Monochromes", "/categories/monochromes"],
        ["Baril Custom", "/custom"],
        ["Signature", "/signature"],
        ["Entreprise", "/pro"],
      ].map(([name, href], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        url: `https://www.monbaril.fr${href}`,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-[95%] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-12 lg:pt-16 pb-20">
        <div className="mb-10 lg:mb-12 grid lg:grid-cols-[1.2fr_1fr] gap-6 items-end">
          <h1 className="text-7xl md:text-8xl lg:text-9xl font-bebas-neue uppercase tracking-tight text-gray-900 leading-[0.85]">
            Collections
          </h1>
          <p className="text-gray-600 text-lg max-w-md lg:justify-self-end">
            Le même fût d&apos;acier, quatre façons de se l&apos;approprier.
          </p>
        </div>

        <QuatreOffres />

        <section className="mt-24" aria-labelledby="comparer">
          <h2 id="comparer" className="text-5xl md:text-6xl uppercase tracking-tight text-gray-900 leading-none">
            Ce qui change
          </h2>
          <div className="mt-8 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="Comparatif des offres">
            <table className="w-full min-w-[46rem] text-left">
              <thead>
                <tr className="align-bottom">
                  <td className="w-[18%]" />
                  {[
                    [OFFRE_LABEL.monochrome, formatEuros(PRIX_UNITAIRE.monochrome)],
                    [OFFRE_LABEL.signature, formatEuros(PRIX_UNITAIRE.signature)],
                    [OFFRE_LABEL.custom, formatEuros(PRIX_UNITAIRE.custom)],
                    ["Entreprise", `dès ${formatEuros(prixMini)}`],
                  ].map(([nom, prix]) => (
                    <th key={nom} scope="col" className="pb-4 pr-6 font-normal">
                      <span className="block font-bebas-neue text-3xl leading-none text-gray-900">{nom}</span>
                      <span className="text-gray-600">{prix}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARATIF.map(([critere, ...valeurs]) => (
                  <tr key={critere} className="border-t border-gray-300 last:border-b">
                    <th scope="row" className="py-4 pr-6 font-medium text-gray-900 align-top">
                      {critere}
                    </th>
                    {valeurs.map((v, i) => (
                      <td key={i} className="py-4 pr-6 text-gray-700 align-top">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-24 grid lg:grid-cols-2 gap-14 lg:gap-20" aria-label="Pour tous les barils">
          <div>
            <h2 className="text-5xl md:text-6xl uppercase tracking-tight text-gray-900 leading-none mb-8">
              L&apos;objet
            </h2>
            <ListeFaits lignes={FICHE_COMMUNE} />
            <p className="mt-6">
              <LienFin href="/products/baril-monochrome">La fiche du Baril Monochrome</LienFin>
            </p>
          </div>
          <div>
            <h2 className="text-5xl md:text-6xl uppercase tracking-tight text-gray-900 leading-none mb-8">
              L&apos;obtenir
            </h2>
            <ListeFaits lignes={CONDITIONS_COMMUNES} />
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
