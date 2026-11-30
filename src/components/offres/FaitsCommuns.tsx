import Link from "next/link";
import { FUT, FINITION_INFO, finitionsActives } from "@/lib/offre/produit";
import { REMISE } from "@/lib/offre/territoire";
import { MENTION_TVA } from "@/lib/offre/tarif";

/**
 * Ce qui est vrai de tous les barils, quelle que soit l'offre : écrit une
 * seule fois, pour que deux pages ne puissent pas se contredire.
 */
export const FINITIONS_TEXTE = finitionsActives()
  .map((f) => FINITION_INFO[f].label.toLowerCase())
  .join(", ")
  .replace(/, ([^,]*)$/, " ou $1");

export const FICHE_COMMUNE: [string, string][] = [
  ["Dimensions", `${FUT.hauteur} mm de haut, ${FUT.diametre} mm de diamètre`],
  ["Contenance d'origine", `${FUT.volumeL} litres`],
  ["Poids", `Environ ${FUT.masseKg} kg`],
  ["Matière", `Fût d'acier, tôle de ${FUT.epaisseurTole} mm`],
  ["Revêtement", "Thermolaquage : poudre électrostatique cuite au four"],
  ["Teinte", "Au choix dans le nuancier RAL Classic"],
  ["Finition", FINITIONS_TEXTE.charAt(0).toUpperCase() + FINITIONS_TEXTE.slice(1)],
];

export const CONDITIONS_COMMUNES: [string, string][] = [
  ["Commande", "En ligne, jusqu'à 4 barils, pour les habitants de Côte-d'Or. Paiement par carte via Stripe."],
  ["Prix", `Prix net, celui que vous réglez. ${MENTION_TVA}.`],
  ["Fabrication", "À la commande : 7 à 10 jours ouvrés, à titre indicatif."],
  ["Retrait", `${REMISE.retrait.lieu}. Gratuit. ${REMISE.retrait.consigne}`],
  ["Livraison", "Pas encore ouverte. Prévoyez un véhicule : le baril voyage debout ou couché, calé."],
  [
    "Entretien",
    "Un chiffon doux légèrement humide. Évitez les produits abrasifs, les solvants et les éponges grattantes.",
  ],
];

export function ListeFaits({ lignes }: { lignes: [string, string][] }) {
  return (
    <dl className="border-b border-gray-300">
      {lignes.map(([t, d]) => (
        <div key={t} className="grid sm:grid-cols-[10rem_1fr] gap-1 sm:gap-6 py-4 border-t border-gray-300">
          <dt className="font-medium text-gray-900">{t}</dt>
          <dd className="text-gray-700 leading-relaxed">{d}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FilAriane({ courant }: { courant: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className="text-sm">
      <Link href="/" className="underline-offset-4 hover:underline">
        Accueil
      </Link>
      <span aria-hidden className="mx-2 opacity-50">/</span>
      <Link href="/categories" className="underline-offset-4 hover:underline">
        Collections
      </Link>
      <span aria-hidden className="mx-2 opacity-50">/</span>
      <span aria-current="page">{courant}</span>
    </nav>
  );
}

export const filArianeJsonLd = (nom: string, url: string) => ({
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Accueil", item: "https://www.monbaril.fr" },
    { "@type": "ListItem", position: 2, name: "Collections", item: "https://www.monbaril.fr/categories" },
    { "@type": "ListItem", position: 3, name: nom, item: url },
  ],
});
