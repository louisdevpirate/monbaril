"use client";

import Image from "next/image";
import { ArrowRightIcon } from "@/components/icons/icons";
import {
  MENTION_TVA,
  PACKS_ENTREPRISE,
  PRIX_UNITAIRE,
  avantagePack,
  chiffrerEntreprise,
  formatEuros,
  palierEntreprise,
} from "@/lib/offre/tarif";

/**
 * Les quatre tuiles du §14. La progression se lit avant le texte : la tuile
 * grandit avec le lot, et le nombre de barils à l'image est le nombre de
 * barils du pack (rendus du modèle 3D, scripts/rendre-packs.mjs).
 *
 * Aucun prix barré : l'écart est annoncé face au Custom à l'unité, la
 * prestation équivalente, et la phrase le dit.
 */
const HABILLAGE: Record<
  number,
  { image: string; l: number; h: number; place: string; fond: string; alt: string }
> = {
  5: {
    image: "/images/pro/packs/pack-5.webp",
    l: 1200,
    h: 1000,
    place: "lg:col-span-3",
    fond: "bg-[#f7f3ec]",
    alt: "Cinq barils orange posés au sol en deux rangées, rendu du modèle 3D",
  },
  10: {
    image: "/images/pro/packs/pack-10.webp",
    l: 1400,
    h: 1000,
    place: "lg:col-span-4",
    fond: "bg-[#e9e2d6]",
    alt: "Dix barils orange et crème posés au sol en triangle, rendu du modèle 3D",
  },
  20: {
    image: "/images/pro/packs/pack-20.webp",
    l: 1600,
    h: 1000,
    place: "lg:col-span-5",
    fond: "bg-[#f5d9bf]",
    alt: "Vingt barils posés au sol en cinq rangées, de l'orange au bordeaux, rendu du modèle 3D",
  },
  50: {
    image: "/images/pro/packs/pack-50.webp",
    l: 2400,
    h: 900,
    place: "lg:col-span-12",
    fond: "",
    alt: "Cinquante barils posés au sol en cinq rangées, du jaune au bordeaux, rendu du modèle 3D",
  },
};

export default function PacksEntreprise({
  quantite,
  onChoisir,
}: {
  quantite: number | null;
  onChoisir: (quantite: number) => void;
}) {
  const palierCourant = quantite ? palierEntreprise(quantite) : null;

  return (
    <ul className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 print:grid-cols-4">
      {PACKS_ENTREPRISE.map((q) => {
        const h = HABILLAGE[q];
        const chiffrage = chiffrerEntreprise(q);
        const avantage = avantagePack(q);
        const palier = palierEntreprise(q);
        const actif = !!palier && palierCourant?.min === palier.min;
        const surDevis = chiffrage.type !== "prix";
        const tranche = palier?.max ? `De ${palier.min} à ${palier.max} unités` : `${q} unités et plus`;

        if (surDevis) {
          return (
            <li
              key={q}
              className={`${h.place} relative overflow-hidden border transition-colors ${
                actif ? "border-orange-500 ring-1 ring-orange-500" : "border-white/25"
              } print:col-span-1 print:border-gray-300`}
            >
              <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] items-end print:block">
                <div className="p-7 lg:p-9 lg:self-center print:p-3">
                  <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-blue-200/75">
                    {tranche}
                  </p>
                  <h3 className="mt-3 text-white text-[5.5rem] lg:text-[8rem] leading-[0.78] print:text-5xl print:text-black">
                    ×{q}
                    <span className="text-orange-500">+</span>
                  </h3>
                  <p className="mt-6 text-3xl text-white font-bebas-neue print:text-black">Sur devis</p>
                  <p className="mt-2 text-blue-100/75 max-w-sm print:text-black">
                    Un lot de cette taille se chiffre avec vous : teintes,
                    visuels, calendrier et enlèvement.
                  </p>
                  <BoutonPack sombre onClick={() => onChoisir(q)}>
                    Demander ce devis
                  </BoutonPack>
                </div>
                <Image
                  src={h.image}
                  alt={h.alt}
                  width={h.l}
                  height={h.h}
                  sizes="(max-width: 1024px) 95vw, 62vw"
                  className="w-[118%] max-w-none -ml-[9%] lg:ml-0 lg:w-full h-auto -mt-6 lg:mt-0 print:w-full print:m-0 print:mt-3"
                />
              </div>
            </li>
          );
        }

        return (
          <li
            key={q}
            className={`${h.place} ${h.fond} relative flex flex-col overflow-hidden transition-shadow ${
              actif ? "ring-2 ring-orange-500 ring-offset-4 ring-offset-[#0a1a3c]" : ""
            } print:col-span-1 print:border print:border-gray-300 print:bg-white`}
          >
            <div className="flex items-start justify-between gap-3 px-6 pt-6 print:p-3">
              <div>
                <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#0a1a3c]/70">
                  {tranche}
                </p>
                <h3 className="mt-3 text-[#0a1a3c] text-[5.5rem] lg:text-[7rem] leading-[0.78] print:text-5xl">
                  ×{q}
                </h3>
              </div>
              {actif && (
                <span className="font-mono text-[10px] tracking-[0.15em] uppercase bg-orange-500 text-white px-2 py-1 print:hidden">
                  Votre lot
                </span>
              )}
            </div>

            <div className="relative -mt-4 lg:mt-0 h-64 sm:h-80 lg:h-72 print:h-24 print:mt-0">
              <Image
                src={h.image}
                alt={h.alt}
                fill
                sizes="(max-width: 1024px) 95vw, 42vw"
                className="object-contain object-bottom"
              />
            </div>

            <div className="mt-auto px-6 pb-6 print:p-3">
              <dl className="border-t border-[#0a1a3c]/20 pt-4">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="sr-only">Prix unitaire</dt>
                  <dd className="font-bebas-neue text-4xl text-[#0a1a3c] leading-none">
                    {formatEuros(chiffrage.unitaire)}
                    <span className="ml-1.5 font-space-grotesk text-sm text-[#0a1a3c]/70">l&apos;unité</span>
                  </dd>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4 text-[#0a1a3c]">
                  <dt className="text-sm text-[#0a1a3c]/70">Total du pack</dt>
                  <dd className="font-medium tabular-nums">{formatEuros(chiffrage.total)}</dd>
                </div>
                {avantage !== null && (
                  <div className="mt-1.5 flex items-baseline justify-between gap-4 text-[#0a1a3c]">
                    <dt className="text-sm text-[#0a1a3c]/70">Écart avec {q} Custom à l&apos;unité</dt>
                    <dd className="font-medium tabular-nums whitespace-nowrap">− {formatEuros(avantage)}</dd>
                  </div>
                )}
              </dl>
              <BoutonPack onClick={() => onChoisir(q)}>Recevoir ma proposition</BoutonPack>
            </div>
          </li>
        );
      })}
      <li className="lg:col-span-12 print:col-span-4 text-sm text-blue-100/70 max-w-4xl print:text-black">
        L&apos;écart compare le pack au tarif Custom à l&apos;unité (
        {formatEuros(PRIX_UNITAIRE.custom)}), la prestation équivalente : même
        baril, même pose de visuels. {MENTION_TVA}. Les quantités
        intermédiaires suivent le prix unitaire de leur tranche.
      </li>
    </ul>
  );
}

function BoutonPack({
  children,
  onClick,
  sombre = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  sombre?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group mt-5 w-full ${
        sombre ? "sm:w-auto bg-orange-500 text-white hover:bg-orange-600" : "bg-[#0a1a3c] text-white hover:bg-orange-500"
      } px-6 py-3.5 flex items-center justify-between gap-6 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 print:hidden`}
    >
      {children}
      <ArrowRightIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
    </button>
  );
}
