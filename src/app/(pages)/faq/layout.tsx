import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FAQ : délais, livraison et entretien d'un baril",
  description:
    "Délais de fabrication, livraison, retrait à l'atelier, finitions, usage en extérieur, entretien : les réponses avant de commander votre baril MonBaril.",
  alternates: { canonical: "/faq" },
};

export default function FaqLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
