import Link from "next/link";
import { Inline } from "@/components/blog/ArticleBody";
import Footer from "@/components/sections/Footer";
import { PRIX_UNITAIRE, QUANTITE_MIN_ENTREPRISE, formatEuros } from "@/lib/offre/tarif";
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
      "Un fût métallique 200 L d'origine industrielle, décapé, traité antirouille puis thermolaqué au four (peinture poudre électrostatique). C'est un objet de décoration, fabriqué à la commande.",
  },
  {
    question: "Combien coûte un baril ?",
    answer: `${formatEuros(PRIX_UNITAIRE.monochrome)} pour un [Monochrome](/categories/monochromes), ${formatEuros(PRIX_UNITAIRE.custom)} pour un [Custom](/custom) avec vos visuels. La collection [Signature](/signature), à ${formatEuros(PRIX_UNITAIRE.signature)}, est en préparation. Prix nets, TVA non applicable (art. 293 B du CGI). Le choix de la teinte ne change pas le prix.`,
  },
  {
    question: "Quelles sont les dimensions et le poids d'un baril ?",
    answer:
      "Nos fûts mesurent 590 mm de diamètre pour 910 mm de hauteur, avec une tôle d'acier de 1 mm d'épaisseur et un poids d'environ 20 kg. Le détail, avec les ordres de grandeur du marché, est dans notre fiche sur [les dimensions d'un fût de 200 litres](/blog/fut-metallique-200-litres-dimensions-poids).",
  },
  {
    question: "Qu'est-ce que le thermolaquage ?",
    answer:
      "C'est une peinture en poudre, projetée par voie électrostatique sur le métal nu puis cuite au four : elle forme une couche continue et régulière. Les étapes sont détaillées dans notre article sur [le thermolaquage](/blog/thermolaquage-definition-etapes-avantages).",
  },
  {
    question: "Combien de couleurs sont disponibles ?",
    answer:
      "Vous choisissez dans le nuancier RAL Classic, en finition mate, brillante ou grainée. Le code RAL fait foi à la fabrication ; l'écran n'en donne qu'une approximation. Pour choisir, lisez notre guide [comment choisir sa couleur RAL](/blog/choisir-couleur-ral).",
  },
  {
    question: "Les barils peuvent-ils être utilisés en extérieur ?",
    answer:
      "Nous vendons le baril comme objet de décoration d'intérieur et ne garantissons pas sa tenue en extérieur permanent. Le thermolaquage est un procédé employé sur du mobilier d'extérieur, mais la tenue dépend de l'exposition (gel, embruns, plein soleil). Écrivez-nous avant de commander si vous y pensez.",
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
      "Trois : brillant, mat et grainé. Vous la choisissez dans le [configurateur](/configurateur), en même temps que la teinte.",
  },
  {
    question: "Proposez-vous des barils personnalisés pour les professionnels ?",
    answer:
      `Oui, en lot : une teinte RAL, vos visuels posés, et un prix dégressif dès ${QUANTITE_MIN_ENTREPRISE} unités. Les packs, les conditions et la demande de devis sont sur la page [Entreprise](/pro). L'offre s'adresse pour l'instant aux entreprises de Côte-d'Or.`,
  },
  {
    question: "Puis-je ajouter mon logo ou mes visuels ?",
    answer:
      `Oui, en ligne. L'offre [Custom](/custom), à ${formatEuros(PRIX_UNITAIRE.custom)}, comprend la teinte RAL de votre choix et jusqu'à trois visuels que vous importez, un par bande, avec un aperçu en 3D. La création d'un logo ou d'une illustration n'est pas comprise.`,
  },
  {
    question: "Quel est le délai de fabrication ?",
    answer:
      "Comptez 7 à 10 jours ouvrés de fabrication, à titre indicatif : votre baril est fabriqué à la commande. Vous êtes prévenu par e-mail quand il est prêt.",
  },
  {
    question: "Livrez-vous, ou faut-il venir chercher le baril ?",
    answer:
      "La livraison n'est pas encore ouverte. Le baril se retire à Longvic (330 rue de la Via Agrippa, en périphérie de Dijon), gratuitement et sur rendez-vous, une fois la fabrication terminée. La vente est réservée aux habitants de Côte-d'Or pendant cette première phase.",
  },
  {
    question: "Puis-je me faire rembourser si le produit ne convient pas ?",
    answer:
      "Pour un Monochrome, vous disposez de 14 jours après le retrait pour vous rétracter. Un Custom est confectionné selon vos spécifications : la loi exclut ce droit. Dans tous les cas, les garanties légales s'appliquent. Le détail est dans nos [conditions générales de vente](/terms).",
  },
  {
    question: "Le paiement est-il sécurisé ?",
    answer:
      "Oui, tous les paiements sont traités par Stripe, l'un des prestataires de paiement les plus utilisés au monde. Vos coordonnées bancaires ne transitent jamais par nos serveurs.",
  },
  {
    question: "Où est installé MonBaril ?",
    answer:
      "MonBaril est une entreprise de Longvic, en Côte-d'Or. Les fûts sont d'origine industrielle, préparés puis thermolaqués à la commande. Vous retirez le vôtre à Longvic.",
  },
  {
    question: "Comment contacter le service client ?",
    answer:
      "Par la page [Aide](/aide), par notre [formulaire de contact](/contact) ou à contact@monbaril.fr. Pour une commande en cours, la page [Suivre ma commande](/suivi) indique où elle en est.",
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
          <p className="text-lg text-gray-600 font-space-grotesk">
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
