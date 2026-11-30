import Image from "next/image";
import Link from "next/link";
import { PALIERS_ENTREPRISE, PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";

const prixMini = Math.min(...PALIERS_ENTREPRISE.flatMap((p) => (p.unitaire === null ? [] : [p.unitaire])));

/**
 * Les quatre offres du catalogue. Quatre panneaux inégaux, chacun dans sa
 * matière : crème, graphite, blanc cassé, bleu de plan. Les barils sont les
 * rendus du modèle 3D (scripts/rendre-packs.mjs).
 */
export default function QuatreOffres() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
      {/* Monochrome */}
      <article className="group relative overflow-hidden rounded-2xl bg-[#f5f0ea] lg:col-span-7 lg:min-h-[38rem] flex flex-col lg:block">
        <div className="relative z-10 p-7 md:p-10 lg:w-[58%] lg:h-full lg:absolute lg:inset-y-0 lg:left-0 flex flex-col">
          <h2 className="text-5xl sm:text-6xl md:text-7xl leading-[0.85] text-gray-900">Monochrome</h2>
          <p className="mt-5 text-gray-700 max-w-[17rem] leading-relaxed">
            Une forme, une couleur. Vous choisissez la teinte RAL et la
            finition, le fût fait le reste.
          </p>
          <p className="mt-6 font-bebas-neue text-4xl sm:text-5xl text-gray-900 leading-none whitespace-nowrap">{formatEuros(PRIX_UNITAIRE.monochrome)}</p>
          <div className="mt-8 lg:mt-auto flex flex-wrap lg:flex-col lg:items-start items-center gap-x-6 gap-y-4">
            <LienPlein href="/configurateur?offre=monochrome">Choisir ma couleur</LienPlein>
            <LienFin href="/categories/monochromes">Voir la collection</LienFin>
          </div>
        </div>
        <Image
          src="/images/offres/monochrome.webp"
          alt="Baril Monochrome orange RAL 2003, rendu du modèle 3D"
          width={1000}
          height={1250}
          priority
          sizes="(max-width: 1024px) 80vw, 38vw"
          className="relative mx-auto w-[78%] max-w-sm -mt-2 lg:m-0 lg:max-w-none lg:absolute lg:-right-[8%] lg:bottom-0 lg:h-[66%] xl:h-[96%] lg:w-auto"
        />
      </article>

      {/* Custom */}
      <article className="group relative overflow-hidden rounded-2xl bg-[#eceae6] lg:col-span-5 lg:min-h-[38rem] flex flex-col">
        <div className="relative z-10 p-7 md:p-10 pb-0 md:pb-0">
          <div className="flex items-start justify-between gap-6">
            <h2 className="text-5xl sm:text-6xl md:text-7xl leading-[0.85] text-gray-900">Custom</h2>
            <p className="font-bebas-neue text-4xl sm:text-5xl text-gray-900 leading-none whitespace-nowrap">{formatEuros(PRIX_UNITAIRE.custom)}</p>
          </div>
          <p className="mt-5 text-gray-700 max-w-sm leading-relaxed">
            Vos images sur trois bandes, votre teinte dessous. Vous voyez le
            résultat tourner avant de commander.
          </p>
        </div>
        <Image
          src="/images/offres/custom.webp"
          alt="Baril Custom crème habillé de trois visuels d'exemple, rendu du modèle 3D"
          width={1000}
          height={1250}
          sizes="(max-width: 1024px) 80vw, 30vw"
          className="mx-auto w-[74%] max-w-[19rem] lg:max-w-[20rem] mt-2"
        />
        <div className="relative z-10 p-7 md:p-10 pt-0 md:pt-0 mt-auto flex flex-wrap items-center gap-x-6 gap-y-4">
          <LienPlein href="/configurateur?offre=custom">Importer mes visuels</LienPlein>
          <LienFin href="/custom">Comment ça marche</LienFin>
        </div>
      </article>

      {/* Signature */}
      <article className="group relative overflow-hidden rounded-2xl bg-[#26262a] lg:col-span-5 lg:min-h-[34rem] flex flex-col">
        <div className="relative z-10 p-7 md:p-10 pb-0 md:pb-0">
          <div className="flex items-start justify-between gap-6">
            <h2 className="text-5xl sm:text-6xl xl:text-7xl leading-[0.85] text-white">Signature</h2>
            <p className="font-bebas-neue text-4xl sm:text-5xl text-white leading-none whitespace-nowrap">{formatEuros(PRIX_UNITAIRE.signature)}</p>
          </div>
          <p className="mt-5 text-white/75 max-w-sm leading-relaxed">
            Les créations de la maison. La première collection est en
            préparation : rien n&apos;est en vente pour l&apos;instant.
          </p>
        </div>
        <Image
          src="/images/offres/signature.webp"
          alt="Silhouette d'un baril noir dans la pénombre, rendu du modèle 3D"
          width={1000}
          height={1250}
          sizes="(max-width: 1024px) 80vw, 30vw"
          className="mx-auto w-[66%] max-w-[17rem] mt-2"
        />
        <div className="relative z-10 p-7 md:p-10 pt-0 md:pt-0 mt-auto">
          <LienFin href="/signature" clair>
            Découvrir le projet
          </LienFin>
        </div>
      </article>

      {/* Entreprise */}
      <article className="group relative overflow-hidden rounded-2xl bp-blue bp-grid lg:col-span-7 lg:min-h-[34rem] flex flex-col lg:block">
        <div className="relative z-10 p-7 md:p-10 lg:w-[50%] lg:absolute lg:inset-y-0 lg:left-0 flex flex-col">
          <h2 className="text-5xl sm:text-6xl md:text-7xl leading-[0.85] text-white">Entreprise</h2>
          <p className="mt-5 text-blue-100/80 max-w-sm leading-relaxed">
            Votre logo et votre teinte, en lot. Le prix baisse dès cinq pièces.
          </p>
          <p className="mt-6 text-white">
            <span className="text-blue-100/80">dès </span>
            <span className="font-bebas-neue text-5xl leading-none">{formatEuros(prixMini)}</span>
            <span className="text-blue-100/80"> l&apos;unité</span>
          </p>
          <div className="mt-8 lg:mt-auto flex flex-wrap lg:flex-col lg:items-start items-center gap-x-6 gap-y-4">
            <LienPlein href="/pro#packs">Voir les packs</LienPlein>
            <LienFin href="/pro#devis" clair>
              Demander un devis
            </LienFin>
          </div>
        </div>
        <Image
          src="/images/offres/entreprise.webp"
          alt="Cinq barils bleus marqués « Votre logo », rendu du modèle 3D"
          width={1300}
          height={1250}
          sizes="(max-width: 1024px) 90vw, 40vw"
          className="relative mx-auto w-full -mt-6 lg:m-0 lg:absolute lg:-right-10 lg:bottom-0 lg:h-[62%] xl:h-[92%] lg:w-auto lg:max-w-none"
        />
      </article>
    </div>
  );
}

export function LienPlein({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center bg-orange-500 hover:bg-orange-600 text-white font-medium py-3.5 px-7 rounded-xl transition-colors"
    >
      {children}
    </Link>
  );
}

export function LienFin({ href, children, clair = false }: { href: string; children: React.ReactNode; clair?: boolean }) {
  return (
    <Link
      href={href}
      className={`py-2 underline decoration-orange-500 decoration-2 underline-offset-[6px] transition-colors hover:text-orange-500 ${
        clair ? "text-white" : "text-gray-900"
      }`}
    >
      {children}
    </Link>
  );
}
