import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "L'atelier : fûts 200 L décapés et thermolaqués à Longvic",
  description:
    "L'atelier MonBaril, à Longvic près de Dijon : des fûts industriels 200 L décapés, traités et thermolaqués à la main, un baril à la fois.",
  alternates: { canonical: '/about' },
  openGraph: {
    title: "L'atelier MonBaril™ : fûts 200 L thermolaqués à Longvic",
    description:
      "Des fûts industriels 200 L décapés, traités et thermolaqués à la main, un baril à la fois.",
    images: ['/images/header.webp'],
    url: 'https://www.monbaril.fr/about',
    type: 'website',
  },
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
