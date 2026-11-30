import { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Bebas_Neue } from "next/font/google";
import ClientProviders from "@/components/layout/ClientProviders";
import { PALIERS_ENTREPRISE, PRIX_UNITAIRE, formatEuros } from "@/lib/offre/tarif";
import { SOCIAL_PROFILE_URLS } from "@/lib/social";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const bebasNeue = Bebas_Neue({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-bebas-neue",
  display: "swap",
});

const SITE_URL = "https://www.monbaril.fr";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Le titre dit ce qu'on vend avec les mots que les gens tapent : « baril
  // déco », « fût métallique 200 L », « thermolaqué ». La promesse de marque
  // (« barils d'exception ») vit dans la page, pas dans la balise <title>.
  title: {
    default: "MonBaril™ — Baril déco : fût métallique 200 L thermolaqué",
    template: "%s | MonBaril™",
  },
  description:
    "Baril déco en fût métallique 200 L, thermolaqué au four dans la teinte RAL de votre choix, personnalisable en ligne. Retrait gratuit à Longvic, près de Dijon.",
  keywords: [
    "baril design",
    "baril décoration",
    "baril upcyclé",
    "baril industriel",
    "MonBaril",
    "déco vintage",
    "déco industrielle",
    "baril personnalisé",
    "baril Dijon",
    "baril sur mesure",
  ],
  authors: [{ name: "MonBaril" }],
  creator: "MonBaril",
  publisher: "MonBaril",
  // Pas de canonical ici : toute page qui oublierait le sien hériterait de
  // l'accueil et se désindexerait. Chaque page déclare sa propre adresse.
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "MonBaril™",
    title: "MonBaril™ — Baril déco : fût métallique 200 L thermolaqué",
    description:
      "Des fûts métalliques 200 L métamorphosés en pièces de caractère, thermolaqués dans la teinte RAL de votre choix. À Dijon et en Côte-d'Or.",
    images: [
      {
        url: "/images/og-default.jpg",
        width: 1200,
        height: 630,
        alt: "MonBaril — Baril thermolaqué orange dans un salon vintage",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MonBaril™ — Baril déco : fût métallique 200 L thermolaqué",
    description:
      "Des fûts industriels métamorphosés en pièces de caractère, thermolaqués dans la teinte RAL de votre choix.",
    images: ["/images/og-default.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  /**
   * Vérification de propriété. Google Search Console et Bing Webmaster Tools
   * fournissent chacun un jeton à coller dans les variables d'environnement —
   * la balise disparaît d'elle-même tant qu'ils ne sont pas renseignés.
   */
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION
      ? { google: process.env.GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.BING_SITE_VERIFICATION
      ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } }
      : {}),
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
  category: "shopping",
};

export const viewport: Viewport = {
  themeColor: "#e85d04",
  width: "device-width",
  initialScale: 1,
};

/**
 * Adresse unique : le siège social et l'atelier sont au même endroit. Elle DOIT
 * rester identique partout — mentions légales, page confidentialité, balisage,
 * fiche Google, fiche Bing : Google recoupe le balisage avec le contenu visible
 * de la page, et deux adresses divergentes valent mieux qu'aucune des deux,
 * c'est-à-dire rien.
 *
 * Comme le public y est reçu (retrait sur rendez-vous), elle est portée à la
 * fois par l'Organization — obligation légale — et par le LocalBusiness, où
 * elle est ce qui rend un référencement local possible.
 */
const POSTAL_ADDRESS = {
  "@type": "PostalAddress",
  streetAddress: "330 rue de la Via Agrippa",
  postalCode: "21600",
  addressLocality: "Longvic",
  addressRegion: "Bourgogne-Franche-Comté",
  addressCountry: "FR",
};

/** Du pack Entreprise au Custom, tel que fixé par la grille officielle. */
const PRICE_RANGE = `${formatEuros(Math.min(...PALIERS_ENTREPRISE.flatMap((p) => p.unitaire ?? [])))} - ${formatEuros(PRIX_UNITAIRE.custom)}`;

const CONTACT_EMAIL = "contact@monbaril.fr";
const CONTACT_PHONE = "+33 7 70 59 36 04";

/**
 * Un seul graphe pour deux entités distinctes : la marque (Organization) et le
 * lieu où l'on peut venir chercher son baril (LocalBusiness). Les `@id` les
 * relient sans que Google ne les confonde — c'est ce lien qui permet à l'atelier
 * de remonter dans les recherches locales et sur Maps tout en héritant de la
 * marque.
 */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "MonBaril",
      legalName: "MonBaril™",
      // Le domaine sert de nom alternatif : c'est le seul libellé qui ne peut
      // pas être confondu avec une autre enseigne. On n'y met surtout PAS la
      // graphie « Mon Baril » en deux mots, qui est le nom d'un concurrent —
      // la revendiquer reviendrait à demander à être fusionné avec lui.
      alternateName: "monbaril.fr",
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      email: CONTACT_EMAIL,
      telephone: CONTACT_PHONE,
      slogan: "Faites le plein de style",
      foundingDate: "2024",
      description:
        "MonBaril™ transforme des fûts métalliques industriels en objets de décoration : un vrai fût d'acier, thermolaqué dans une teinte RAL au choix et personnalisable.",
      /**
       * Champ prévu par schema.org exactement pour ce cas : plusieurs enseignes
       * françaises portent un nom proche et vendent, elles aussi, des fûts 200 L
       * décorés. Un moteur qui lit « MonBaril » doit pouvoir trancher.
       *
       * Trois éléments vérifiables sont posés ici, et un seul de plus qu'ailleurs
       * ne servirait à rien : le SIRET (recoupable auprès de l'INSEE), la commune
       * du siège (identique aux mentions légales et à la page confidentialité),
       * et le procédé : un thermolaquage au four, en teinte RAL. On ne dit pas
       * où il est réalisé : ce point reste à confirmer (docs/mission/VERITE.md).
       */
      disambiguatingDescription:
        "MonBaril™ (monbaril.fr) est l'entreprise immatriculée sous le SIRET 95336154000016, dont le siège et l'atelier sont au 330 rue de la Via Agrippa, 21600 Longvic, en Côte-d'Or. À ne pas confondre avec d'autres enseignes françaises au nom proche qui vendent également des fûts 200 L décorés : chaque fût MonBaril™ est thermolaqué au four, dans une teinte RAL au choix, puis habillé de visuels si le client le demande. La vente est ouverte en Côte-d'Or.",
      knowsAbout: [
        "Thermolaquage",
        "Peinture poudre électrostatique",
        "Upcycling de fûts métalliques 200 L",
        "Décoration de style industriel",
        "Barils personnalisés",
        "Nuancier RAL",
      ],
      address: POSTAL_ADDRESS,
      identifier: {
        "@type": "PropertyValue",
        propertyID: "SIRET",
        value: "95336154000016",
      },
      sameAs: SOCIAL_PROFILE_URLS,
    },
    {
      // FurnitureStore hérite de LocalBusiness : le type précis est ce que
      // Google attend pour un commerce, le générique ne déclenche rien.
      "@type": "FurnitureStore",
      "@id": `${SITE_URL}/#atelier`,
      name: "MonBaril",
      parentOrganization: { "@id": `${SITE_URL}/#organization` },
      url: SITE_URL,
      address: POSTAL_ADDRESS,
      image: `${SITE_URL}/images/og-default.jpg`,
      description:
        "Barils décoratifs en fût d'acier 200 L, fabriqués à la commande. Retrait gratuit sur rendez-vous à Longvic (21), en périphérie de Dijon.",
      email: CONTACT_EMAIL,
      telephone: CONTACT_PHONE,
      // Aucune adresse postale, une zone de service à la place : c'est ainsi que
      // la fiche Google Business Profile est déclarée, et les deux doivent dire
      // la même chose.
      //
      // Longvic est la commune du siège comme de l'atelier : une seule
      // adresse à faire converger, ce qui est la situation la plus lisible pour
      // un moteur. Dijon reste déclarée en zone servie parce que c'est le repère
      // que les gens cherchent. Pas de livraison nationale : le pays n'y est pas.
      areaServed: [
        { "@type": "City", name: "Longvic", postalCode: "21600", addressCountry: "FR" },
        { "@type": "City", name: "Dijon", postalCode: "21000", addressCountry: "FR" },
        { "@type": "AdministrativeArea", name: "Côte-d'Or" },
      ],
      currenciesAccepted: "EUR",
      paymentAccepted: "Carte bancaire",
      priceRange: PRICE_RANGE,
      sameAs: SOCIAL_PROFILE_URLS,
    },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${spaceGrotesk.variable} ${bebasNeue.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-space-grotesk">
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
