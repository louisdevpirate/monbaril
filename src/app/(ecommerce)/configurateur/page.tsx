import type { Metadata } from "next";
import Link from "next/link";
import { preload } from "react-dom";
import Configurateur from "@/components/configurateur/Configurateur";
import Footer from "@/components/sections/Footer";
import { FINITION_INFO, FUT, ZONES, ZONE_IDS, finitionsActives, hauteurZone } from "@/lib/offre/produit";
import { OFFRE_LABEL, PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";
import { modelesEnVente } from "@/lib/offre/signature";
import { teintesDisponibles } from "@/components/configurateur/couleurs";

const teintes = teintesDisponibles().length;

const titre = "Configurateur 3D : composez votre baril";
const description = `Choisissez parmi ${teintes} teintes RAL, trois finitions, et posez vos visuels sur un fût métallique 200 L en 3D. Baril Monochrome ${formatEuros(PRIX_UNITAIRE.monochrome)}, Custom ${formatEuros(PRIX_UNITAIRE.custom)}.`;

export const metadata: Metadata = {
  title: titre,
  description,
  alternates: { canonical: "/configurateur" },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "MonBaril™",
    title: titre,
    description,
    url: "https://www.monbaril.fr/configurateur",
    images: [{ url: "/images/og-default.jpg", width: 1200, height: 630, alt: "Baril MonBaril thermolaqué" }],
  },
};

export default function PageConfigurateur() {
  preload("/models/baril.glb", { as: "fetch", crossOrigin: "anonymous" });
  const signature = modelesEnVente().length > 0;

  return (
    <div className="bg-white">
      <Configurateur />

      <section className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-10 py-20 font-space-grotesk font-normal" aria-labelledby="sur-mesure">
        <h2 id="sur-mesure" className="font-bebas-neue uppercase text-4xl md:text-5xl leading-[0.92] text-gray-900 max-w-3xl">
          Ce que vous composez, c&apos;est ce qui se fabrique
        </h2>
        <div className="mt-10 grid gap-10 lg:grid-cols-3 lg:gap-16 text-[15px] leading-relaxed text-gray-700">
          <div>
            <h3 className="font-bebas-neue uppercase text-2xl text-gray-900 mb-2">Le fût</h3>
            <p>
              Un fût acier de {FUT.volumeL} litres, {FUT.diametre} mm de diamètre et {FUT.hauteur} mm de haut, tôle de{" "}
              {FUT.epaisseurTole} mm. Il est thermolaqué à la commande, dans l&apos;une des {teintes} teintes du nuancier
              RAL Classic, en finition{" "}
              {finitionsActives()
                .map((f) => FINITION_INFO[f].label.toLowerCase())
                .join(", ")}
              .
            </p>
          </div>
          <div>
            <h3 className="font-bebas-neue uppercase text-2xl text-gray-900 mb-2">Les bandes</h3>
            <p>
              L&apos;offre Custom ouvre trois bandes lisses, entre les nervures :{" "}
              {ZONE_IDS.map((z) => `${ZONES[z].label.toLowerCase()} ${ZONES[z].largeur} × ${hauteurZone(z)} mm`).join(", ")}.
              Vos visuels y sont placés au millimètre, et leur netteté est vérifiée avant la commande.
            </p>
          </div>
          <div>
            <h3 className="font-bebas-neue uppercase text-2xl text-gray-900 mb-2">Les prix</h3>
            <p>
              {OFFRE_LABEL.monochrome} à {formatEuros(PRIX_UNITAIRE.monochrome)}, {OFFRE_LABEL.custom} à{" "}
              {formatEuros(PRIX_UNITAIRE.custom)}.{" "}
              {signature
                ? `${OFFRE_LABEL.signature} à ${formatEuros(PRIX_UNITAIRE.signature)}.`
                : "La première collection Signature est en préparation."}{" "}
              À partir de cinq barils, voyez{" "}
              <Link href="/pro" className="text-gray-900 font-medium underline decoration-orange-500 decoration-2 underline-offset-4">
                l&apos;offre Entreprise
              </Link>
              . Pour hésiter moins longtemps, notre guide pour{" "}
              <Link href="/blog/choisir-couleur-ral" className="text-gray-900 font-medium underline decoration-orange-500 decoration-2 underline-offset-4">
                choisir une couleur RAL
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
