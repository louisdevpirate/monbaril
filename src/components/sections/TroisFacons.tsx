import Image from "next/image";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { LienFin } from "@/components/offres/QuatreOffres";
import { PALIERS_ENTREPRISE, PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";

const prixMini = Math.min(...PALIERS_ENTREPRISE.flatMap((p) => (p.unitaire === null ? [] : [p.unitaire])));

const OFFRES = [
  {
    nom: "Monochrome",
    prix: formatEuros(PRIX_UNITAIRE.monochrome),
    texte: "Une teinte RAL, une finition. Rien d'autre.",
    href: "/configurateur?offre=monochrome",
    lien: "Choisir ma couleur",
  },
  {
    nom: "Signature",
    prix: formatEuros(PRIX_UNITAIRE.signature),
    texte: "Nos créations. Première collection en préparation.",
    href: "/signature",
    lien: "Découvrir le projet",
  },
  {
    nom: "Custom",
    prix: formatEuros(PRIX_UNITAIRE.custom),
    texte: "Vos propres visuels, sur trois bandes.",
    href: "/configurateur?offre=custom",
    lien: "Importer mes visuels",
  },
];

/**
 * Les trois offres sous les trois barils : l'image fait le tableau, les
 * légendes se calent sur ses tiers.
 */
export default function TroisFacons() {
  return (
    <section className="w-full bg-[#f5f0ea] py-20 lg:py-24 overflow-hidden" aria-labelledby="trois-facons">
      <div className="max-w-[95%] mx-auto px-6 lg:px-10">
        <Reveal>
          <h2
            id="trois-facons"
            className="text-5xl md:text-7xl lg:text-8xl uppercase tracking-tight text-gray-900 leading-[0.88]"
          >
            Un fût, trois façons
          </h2>
        </Reveal>

        <Reveal delay={80}>
          <Image
            src="/images/offres/trio.webp"
            alt="Trois barils côte à côte : orange uni, noir, crème habillé de visuels d'exemple. Rendu du modèle 3D."
            width={2000}
            height={1150}
            sizes="(max-width: 1024px) 120vw, 75vw"
            className="mx-auto w-[128%] max-w-none -ml-[14%] mt-2 sm:w-full sm:ml-auto lg:w-[80%] lg:-mt-6"
          />
          <ul className="grid sm:grid-cols-3 gap-x-8 lg:w-[80%] mx-auto">
            {OFFRES.map((o) => (
              <li key={o.nom} className="border-t border-gray-900/20 py-5 sm:pt-5">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-4xl text-gray-900 leading-none">{o.nom}</h3>
                  <p className="font-bebas-neue text-3xl text-gray-900 leading-none">{o.prix}</p>
                </div>
                <p className="mt-3 text-gray-700">{o.texte}</p>
                <p className="mt-3">
                  <LienFin href={o.href}>{o.lien}</LienFin>
                </p>
              </li>
            ))}
          </ul>
        </Reveal>

        <Link
          href="/pro"
          className="group mt-12 lg:w-[80%] mx-auto bp-blue bp-grid rounded-2xl px-7 py-7 md:px-10 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <span className="text-white">
            <span className="font-bebas-neue text-4xl leading-none block">Entreprise</span>
            <span className="text-blue-100/80 block mt-1.5">Votre logo, en lot, dès 5 pièces.</span>
          </span>
          <span className="text-white whitespace-nowrap">
            <span className="text-blue-100/80">à partir de </span>
            <span className="font-bebas-neue text-4xl">{formatEuros(prixMini)}</span>
            <span className="text-blue-100/80"> l&apos;unité</span>
            <span aria-hidden className="ml-4 text-orange-500 inline-block transition-transform group-hover:translate-x-1">→</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
