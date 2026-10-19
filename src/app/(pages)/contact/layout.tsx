import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact : une question, un projet sur mesure",
  description:
    "Une question sur un baril, un projet sur mesure ou un devis professionnel ? Écrivez à l'atelier MonBaril, à Longvic près de Dijon : nous répondons personnellement.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
