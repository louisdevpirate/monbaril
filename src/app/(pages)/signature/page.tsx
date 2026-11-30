import type { Metadata } from "next";
import Image from "next/image";
import Footer from "@/components/sections/Footer";
import { LienFin, LienPlein } from "@/components/offres/QuatreOffres";
import {
  CONDITIONS_COMMUNES,
  FICHE_COMMUNE,
  FilAriane,
  ListeFaits,
  filArianeJsonLd,
} from "@/components/offres/FaitsCommuns";
import { modelesEnVente } from "@/lib/offre/signature";
import { PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";

const URL_PAGE = "https://www.monbaril.fr/signature";
const prix = formatEuros(PRIX_UNITAIRE.signature);
const description =
  "Signature : les créations originales de MonBaril, dessinées sur un fût 200 L thermolaqué. La première collection est en préparation, rien n'est encore en vente.";

export const metadata: Metadata = {
  title: "Signature : les créations MonBaril",
  description,
  alternates: { canonical: "/signature" },
  openGraph: {
    title: "Signature — MonBaril™",
    description,
    url: URL_PAGE,
    images: ["/images/og-default.jpg"],
    type: "website",
  },
};

/**
 * Aucun modèle n'est montré tant que le fondateur n'en a pas publié dans
 * src/lib/offre/signature.ts ; la page bascule seule dès que c'est le cas.
 */
export default function SignaturePage() {
  const modeles = modelesEnVente();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": URL_PAGE, url: URL_PAGE, name: "Signature", description, inLanguage: "fr-FR" },
      filArianeJsonLd("Signature", URL_PAGE),
    ],
  };
  const fiche = FICHE_COMMUNE.map(([t, d]): [string, string] =>
    t === "Teinte" || t === "Finition" ? [t, "Définie par chaque création"] : [t, d]
  );
  const conditions = CONDITIONS_COMMUNES.map(([t, d]): [string, string] =>
    t === "Commande" && modeles.length === 0
      ? [t, "Pas encore ouverte. Les conditions ci-dessous s'appliqueront à l'ouverture."]
      : [t, d]
  );

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="bg-[#1e1e20] text-white overflow-hidden">
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 pt-6 text-white/75">
          <FilAriane courant="Signature" />
        </div>
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 grid lg:grid-cols-[1fr_1fr] items-center gap-x-10">
          <div className="pt-12 lg:py-24">
            <h1 className="uppercase tracking-tight leading-[0.86]" style={{ fontSize: "clamp(4.6rem, 12vw, 11rem)" }}>
              Signature
            </h1>
            <p className="mt-7 text-xl text-white/85 max-w-md leading-relaxed">
              {modeles.length === 0
                ? "La première collection est en préparation. Elle sortira quand les dessins seront prêts, pas avant."
                : "Les créations originales de MonBaril."}
            </p>
            <p className="mt-8 font-bebas-neue text-5xl leading-none">{prix}</p>
            <p className="mt-2 text-white/75">
              {modeles.length === 0 ? "Prix prévu à l'ouverture. Rien n'est en vente aujourd'hui." : "L'unité."}
            </p>
            <div className="mt-9">
              {modeles.length === 0 ? (
                <LienFin href="/contact" clair>
                  Écrire pour être prévenu
                </LienFin>
              ) : (
                <LienPlein href="/configurateur?offre=signature">Voir les modèles</LienPlein>
              )}
            </div>
          </div>
          <Image
            src="/images/offres/signature.webp"
            alt="Silhouette d'un baril noir éclairée par les côtés, rendu du modèle 3D"
            width={1000}
            height={1250}
            priority
            sizes="(max-width: 1024px) 85vw, 45vw"
            className="mx-auto w-full max-w-[32rem] lg:max-h-[46rem] lg:w-auto"
          />
        </div>
      </section>

      <section className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-28 grid lg:grid-cols-[1.2fr_1fr] gap-12 lg:gap-20">
        <h2 className="text-5xl md:text-7xl uppercase tracking-tight text-gray-900 leading-[0.9]">
          Des dessins faits pour un cylindre
        </h2>
        <div className="text-gray-700 text-lg leading-relaxed space-y-5">
          <p>
            Un baril ne se regarde pas comme une affiche : deux nervures le
            coupent en trois, et l&apos;image tourne avec lui. Les créations
            Signature partent de cette contrainte.
          </p>
          <p>
            Chacune arrivera avec sa teinte, sa finition et ses visuels. Vous
            n&apos;aurez rien à composer.
          </p>
        </div>
      </section>

      <section className="bg-[#f5f0ea]">
        <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-24 grid lg:grid-cols-2 gap-14 lg:gap-20">
          <div>
            <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none mb-8">L&apos;objet</h2>
            <ListeFaits lignes={fiche} />
            <p className="mt-6 text-gray-700">
              <strong className="font-medium text-gray-900">Compris :</strong> le baril fini et ses visuels posés.{" "}
              <strong className="font-medium text-gray-900">Non compris :</strong> la modification d&apos;une création, la
              livraison.
            </p>
          </div>
          <div>
            <h2 className="text-5xl uppercase tracking-tight text-gray-900 leading-none mb-8">L&apos;obtenir</h2>
            <ListeFaits lignes={conditions} />
          </div>
        </div>
      </section>

      <section className="max-w-[95%] mx-auto px-6 lg:px-10 py-20 lg:py-24 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
        <div>
          <h2 className="text-5xl md:text-6xl uppercase tracking-tight text-gray-900 leading-[0.9]">
            Pas envie d&apos;attendre&nbsp;?
          </h2>
          <p className="mt-4 text-gray-700 text-lg max-w-xl">
            Une couleur pleine à {formatEuros(PRIX_UNITAIRE.monochrome)}, ou vos propres images à{" "}
            {formatEuros(PRIX_UNITAIRE.custom)}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <LienPlein href="/configurateur?offre=monochrome">Composer un Monochrome</LienPlein>
          <LienFin href="/custom">Découvrir Custom</LienFin>
        </div>
      </section>

      <Footer />
    </div>
  );
}
