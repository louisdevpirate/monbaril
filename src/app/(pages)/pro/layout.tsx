import { Metadata } from "next";

const description =
  "Fûts 200 L thermolaqués à votre teinte RAL et habillés de vos visuels, dès 5 pièces. Packs de 5, 10 et 20 à partir de 299 € l'unité. Dijon et Côte-d'Or.";

export const metadata: Metadata = {
  title: "Barils personnalisés pour professionnels",
  description,
  keywords:
    "baril personnalisé entreprise, fût logo entreprise, décoration concession automobile, décoration bar Dijon, baril RAL sur mesure",
  alternates: { canonical: "/pro" },
  openGraph: {
    title: "Barils personnalisés pour professionnels — MonBaril™",
    description,
    images: ["/images/og-default.jpg"],
    url: "https://www.monbaril.fr/pro",
    type: "website",
  },
};

export default function ProLayout({ children }: { children: React.ReactNode }) {
  return children;
}
