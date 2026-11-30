import type { Metadata } from "next";
import FormulaireAide from "@/components/commerce/FormulaireAide";
import Footer from "@/components/sections/Footer";

export const metadata: Metadata = {
  title: "Aide et service client",
  description: "Une question sur un baril, une commande à modifier, un souci à la réception : le service client MonBaril vous répond.",
  alternates: { canonical: "/aide" },
};

export default async function AidePage({ searchParams }: { searchParams: Promise<{ commande?: string }> }) {
  const { commande } = await searchParams;
  return (
    <>
      <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-12 lg:py-16 grid lg:grid-cols-[1fr_1.2fr] gap-12 lg:gap-20 items-start">
        <div>
          <p className="text-orange-500 text-xs tracking-[0.3em] font-medium">+&nbsp;&nbsp;SERVICE CLIENT</p>
          <h1 className="mt-4 font-bebas-neue uppercase text-5xl lg:text-7xl leading-[0.9]">On s&apos;en occupe.</h1>
          <p className="mt-6 text-gray-600 leading-relaxed max-w-md">Les questions courantes reçoivent une réponse tout de suite. Le reste arrive à une personne, avec votre dossier complet.</p>
          <ul className="mt-8 space-y-3 text-sm">
            <li><a className="underline underline-offset-4" href="/suivi">Suivre ou modifier une commande</a></li>
            <li><a className="underline underline-offset-4" href="/faq">Questions fréquentes</a></li>
            <li><a className="underline underline-offset-4" href="/pro">Projet Entreprise</a></li>
            <li><a className="underline underline-offset-4" href="mailto:contact@monbaril.fr">contact@monbaril.fr</a></li>
          </ul>
        </div>
        <FormulaireAide commande={(commande ?? "").slice(0, 40)} />
      </div>
      <Footer />
    </>
  );
}
