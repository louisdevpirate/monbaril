import Link from "next/link";
import { Inline } from "@/components/blog/ArticleBody";
import Footer from "@/components/sections/Footer";
import { texteBrut } from "@/lib/blog/texte";

interface FAQItem {
  question: string;
  answer: string;
}

// Contenu vérifié : chaque réponse s'appuie sur ce qui est déjà établi
// ailleurs sur le site (CGV, mentions légales, fiche produit, page pro) — rien
// n'est inventé ici. Les marques en ligne **gras** et [libellé](/lien) sont
// celles des articles du blog.
const faqData: FAQItem[] = [
  {
    question: "Qu'est-ce qu'un baril MonBaril, concrètement ?",
    answer:
      "Un fût métallique 200 L d'origine industrielle, décapé, traité antirouille puis thermolaqué (peinture poudre électrostatique cuite au four) dans notre atelier en France. Chaque pièce est fabriquée à la commande.",
  },
  {
    question: "Quelles sont les dimensions et le poids d'un baril ?",
    answer:
      "Nos fûts mesurent 590 mm de diamètre pour 910 mm de hauteur, avec une tôle d'acier de 1 mm d'épaisseur et un poids d'environ 20 kg. Le détail, avec les ordres de grandeur du marché, est dans notre fiche sur [les dimensions d'un fût de 200 litres](/blog/fut-metallique-200-litres-dimensions-poids).",
  },
  {
    question: "Qu'est-ce que le thermolaquage ?",
    answer:
      "C'est une peinture en poudre, projetée par voie électrostatique sur le métal nu puis cuite au four : elle forme une couche dure, régulière et résistante aux chocs comme aux intempéries. Les cinq étapes sont détaillées dans notre article sur [le thermolaquage](/blog/thermolaquage-definition-etapes-avantages).",
  },
  {
    question: "Combien de couleurs sont disponibles ?",
    answer:
      "Le nuancier RAL Classic complet, soit 213 teintes, en finition mate, brillante ou grainée. Le code RAL choisi est celui qui sert à la fabrication. Pour choisir, lisez notre guide [comment choisir sa couleur RAL](/blog/choisir-couleur-ral).",
  },
  {
    question: "Les barils peuvent-ils être utilisés en extérieur ?",
    answer:
      "Le thermolaquage est un procédé réputé pour sa résistance aux intempéries, largement utilisé sur du mobilier et des équipements extérieurs. Nous recommandons toutefois d'éviter une exposition prolongée à des conditions extrêmes (gel intense, embruns salins) pour préserver la finition dans le temps. Pour un usage extérieur régulier, contactez-nous avant commande.",
  },
  {
    question: "Comment entretenir un baril thermolaqué ?",
    answer:
      "Un simple chiffon doux légèrement humide suffit pour l'entretien courant. Évitez les produits abrasifs, l'acétone et les éponges grattantes, qui peuvent ternir la finition.",
  },
  {
    question: "Chaque baril est-il vraiment unique ?",
    answer:
      "Oui. Nos fûts proviennent d'un usage industriel réel avant transformation : les micro-variations de matière font qu'aucune pièce ne ressort strictement identique à une autre, même sur un même modèle.",
  },
  {
    question: "Quelles finitions existent (mat, brillant, grainé) ?",
    answer:
      "Notre catalogue propose des barils en finition mat, brillant ou grainée selon les modèles. Chaque fiche produit précise la finition de la pièce proposée.",
  },
  {
    question: "Proposez-vous des barils personnalisés pour les professionnels ?",
    answer:
      "Oui : fûts 200 L thermolaqués à la teinte RAL de votre charte et marqués à votre logo, pour concessions, bars, restaurants, showrooms ou salons. Devis sous 48 h, tarif dégressif dès 5 unités, fabrication en France. Tout est sur la page [barils personnalisés pour professionnels](/pro).",
  },
  {
    question: "Puis-je personnaliser la couleur ou ajouter mon logo ?",
    answer:
      "La personnalisation (couleur, logo, sur-mesure) n'est pas encore en libre-service sur le site. Pour un projet sur mesure, écrivez-nous via notre [page contact](/contact) : nous étudions chaque demande individuellement.",
  },
  {
    question: "Quel est le délai de fabrication ?",
    answer:
      "Comptez 7 à 10 jours ouvrés de fabrication en atelier (décapage, traitement, thermolaquage) avant expédition, votre baril étant fabriqué à la commande et non stocké à l'avance.",
  },
  {
    question: "Quels sont les délais et frais de livraison ?",
    answer:
      "Deux possibilités. Le retrait à notre atelier de Longvic (21), en périphérie de Dijon, est gratuit, sur rendez-vous, dès la fabrication terminée — comptez 7 à 10 jours ouvrés. La livraison à domicile en France métropolitaine et à Monaco demande 9 à 14 jours ouvrés, fabrication comprise : un baril de 200 L voyage sur palette et non en messagerie standard. Le montant exact des frais s'affiche au moment du paiement, avant toute validation de commande.",
  },
  {
    question: "Puis-je me faire rembourser si le produit ne convient pas ?",
    answer:
      "Vous disposez de 14 jours après réception pour exercer votre droit de rétractation, conformément à la réglementation en vigueur. Le produit doit être retourné non endommagé, dans son emballage d'origine. Le détail des conditions figure dans nos [conditions générales de vente](/terms).",
  },
  {
    question: "Le paiement est-il sécurisé ?",
    answer:
      "Oui, tous les paiements sont traités par Stripe, l'un des prestataires de paiement les plus utilisés au monde. Vos coordonnées bancaires ne transitent jamais par nos serveurs.",
  },
  {
    question: "MonBaril est-il vraiment fabriqué en France ?",
    answer:
      "Oui. Chaque baril est décapé, traité et thermolaqué dans notre atelier français — ce n'est pas un produit importé et reconditionné.",
  },
  {
    question: "Comment contacter le service client ?",
    answer:
      "Le plus simple est notre [formulaire de contact](/contact), ou directement par email à contact@monbaril.fr. Nous répondons personnellement à chaque message.",
  },
];

/**
 * Page rendue côté serveur : chaque réponse est dans le HTML servi, repliée par
 * un <details> natif. L'ancien accordéon, piloté en JavaScript, ne montait que
 * la réponse ouverte — onze réponses sur douze n'existaient pas dans la page,
 * alors que le balisage FAQPage les déclarait : Google exige que le contenu
 * balisé soit visible.
 */
export default function FAQPage() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqData.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: texteBrut(faq.answer),
      },
    })),
  };

  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold uppercase tracking-tight text-gray-900 mb-4">
            Questions fréquentes
          </h1>
          <p className="text-lg text-gray-500 font-space-grotesk">
            Tout ce qu&apos;il faut savoir avant de commander votre baril
          </p>
        </div>

        {/* Accordéon natif */}
        <div className="max-w-3xl mx-auto space-y-3 mb-16">
          {faqData.map((faq, i) => (
            <details
              key={faq.question}
              open={i === 0}
              className="group bg-[#f5f0ea] rounded-2xl overflow-hidden"
            >
              <summary className="flex items-center justify-between gap-4 px-6 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <h2 className="text-gray-900 font-space-grotesk font-medium text-base">
                  {faq.question}
                </h2>
                <span
                  aria-hidden
                  className="shrink-0 text-orange-500 text-2xl leading-none transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="px-6 pb-5 text-gray-600 font-space-grotesk leading-relaxed">
                <Inline texte={faq.answer} />
              </p>
            </details>
          ))}
        </div>

        {/* CTA contact */}
        <div className="text-center">
          <p className="text-gray-500 font-space-grotesk mb-4">
            Vous ne trouvez pas la réponse à votre question ?
          </p>
          <Link
            href="/contact"
            className="inline-block bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-full font-space-grotesk font-medium transition-colors"
          >
            Contactez-nous
          </Link>
        </div>
      </div>

      <Footer />
    </div>
  );
}
