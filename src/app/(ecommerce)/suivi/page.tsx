import type { Metadata } from "next";
import LienSuivi from "@/components/commerce/LienSuivi";

export const metadata: Metadata = { title: "Suivre ma commande", description: "Retrouvez votre commande MonBaril avec son numéro et votre e-mail.", alternates: { canonical: "/suivi" }, robots: { index: false, follow: true } };

export default function SuiviPage() {
  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-16 min-h-[60vh]">
      <h1 className="font-bebas-neue uppercase text-5xl lg:text-7xl leading-[0.9]">Suivre ma commande</h1>
      <p className="mt-5 text-gray-600 max-w-lg leading-relaxed">Pas de compte à créer : nous vous envoyons votre lien personnel.</p>
      <LienSuivi />
    </div>
  );
}
