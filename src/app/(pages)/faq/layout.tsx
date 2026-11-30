import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FAQ : prix, délais, retrait et entretien d'un baril",
  description:
    "Prix, personnalisation, délais de fabrication, retrait à Longvic, finitions, entretien : les réponses avant de commander votre baril MonBaril.",
  alternates: { canonical: "/faq" },
};

export default function FaqLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
