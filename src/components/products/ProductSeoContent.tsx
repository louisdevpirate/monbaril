import Link from "next/link";
import { Inline } from "@/components/blog/ArticleBody";

/**
 * Fiche technique, questions fréquentes et guides d'une fiche produit, rendus
 * côté serveur.
 *
 * La fiche d'origine tenait en 270 mots, dont la moitié dans des composants
 * clients : peu de matière pour qu'un moteur — ou un assistant qui répond à
 * « quelles dimensions pour un fût 200 L déco ? » — comprenne ce qu'on vend.
 * Chaque donnée reprend un fait déjà publié sur le site (fiche produit,
 * FAQ, articles du blog) ; les cotes sont celles du balisage Product.
 */

export interface ProductFaq {
  question: string;
  reponse: string;
}

/** Questions de la fiche : exportées pour que le balisage FAQPage reprenne le même texte. */
export function productFaq(configurable: boolean): ProductFaq[] {
  return [
    {
      question: "Quelles sont les dimensions et le poids du baril ?",
      reponse:
        "Chaque baril mesure 590 mm de diamètre pour 910 mm de hauteur, en tôle d'acier de 1 mm, et pèse environ 20 kg. Pour comparer avec les autres fûts du marché, voir [les dimensions d'un fût de 200 litres](/blog/fut-metallique-200-litres-dimensions-poids).",
    },
    ...(configurable
      ? [
          {
            question: "Mat, brillant ou grainé : quelle différence ?",
            reponse:
              "À teinte égale, le brillant paraît plus profond et plus saturé, le mat plus doux et légèrement plus clair, le grainé plus nuancé parce que sa texture crée de minuscules ombres. Les trois résistent de la même façon : voir [le détail des finitions](/blog/thermolaquage-definition-etapes-avantages).",
          },
        ]
      : []),
    {
      question: "Sous quel délai et comment est-il livré ?",
      reponse:
        "Le baril est fabriqué à la commande : 7 à 10 jours ouvrés avant expédition ou retrait. Le retrait à l'atelier de Longvic (21) est gratuit, sur rendez-vous. La livraison en France métropolitaine et à Monaco demande 9 à 14 jours ouvrés, fabrication comprise ; le fût voyage sur palette.",
    },
    {
      question: "Peut-on le laisser en extérieur ?",
      reponse:
        "Le thermolaquage résiste bien aux intempéries. Nous recommandons toutefois d'éviter une exposition prolongée à des conditions extrêmes (gel intense, embruns salins). Pour un usage extérieur régulier, contactez-nous avant commande.",
    },
    {
      question: "Puis-je en commander plusieurs, avec mon logo ?",
      reponse:
        "Oui, pour les professionnels : teinte RAL de votre charte, marquage du logo, devis sous 48 h et tarif dégressif dès 5 unités. Tout est détaillé sur la page [barils personnalisés pour professionnels](/pro).",
    },
  ];
}

const GUIDES = [
  {
    href: "/blog/choisir-couleur-ral",
    titre: "Choisir sa couleur RAL sans se tromper",
    resume: "Lire un code, pourquoi l'écran trompe, l'effet de la lumière et de la finition.",
    seulementConfigurable: true,
  },
  {
    href: "/blog/thermolaquage-definition-etapes-avantages",
    titre: "Le thermolaquage : étapes, avantages, limites",
    resume: "Du décapage à la cuisson, et ce qui le distingue d'une peinture liquide.",
  },
  {
    href: "/blog/deco-industrielle-idees-baril-metallique",
    titre: "Déco industrielle : 8 idées avec un baril",
    resume: "Table d'appoint, console, bar, sellette : où poser un fût chez soi.",
  },
  {
    href: "/blog/fut-metallique-200-litres-dimensions-poids",
    titre: "Fût de 200 litres : dimensions et poids",
    resume: "Les cotes, les types de fûts et les points à vérifier avant d'acheter.",
  },
];

const FICHE = (configurable: boolean): [string, string][] => [
  ["Contenance", "200 litres"],
  ["Diamètre", "590 mm"],
  ["Hauteur", "910 mm"],
  ["Poids", "Environ 20 kg"],
  ["Matière", "Acier, tôle de 1 mm"],
  ["Finition", "Thermolaquage : peinture poudre électrostatique cuite au four"],
  ...(configurable
    ? ([
        ["Teintes", "213 teintes du nuancier RAL Classic"],
        ["Aspect", "Mat, brillant ou grainé"],
      ] as [string, string][])
    : []),
  ["Fabrication", "À la commande, dans l'atelier de Longvic (21)"],
  ["Délai de fabrication", "7 à 10 jours ouvrés"],
];

export default function ProductSeoContent({ configurable }: { configurable: boolean }) {
  const faq = productFaq(configurable);

  return (
    <section
      className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-10 py-16 font-space-grotesk"
      aria-labelledby="fiche-technique"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
        <div>
          <h2
            id="fiche-technique"
            className="text-3xl md:text-4xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900"
          >
            Fiche technique
          </h2>
          <dl className="mt-6 divide-y divide-gray-200 border-y border-gray-200">
            {FICHE(configurable).map(([terme, valeur]) => (
              <div key={terme} className="grid grid-cols-[9rem_1fr] gap-4 py-3 text-sm">
                <dt className="text-gray-500">{terme}</dt>
                <dd className="text-gray-900">{valeur}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-12 text-3xl md:text-4xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900">
            Pour aller plus loin
          </h2>
          <ul className="mt-6 space-y-4">
            {GUIDES.filter((g) => configurable || !g.seulementConfigurable).map((guide) => (
              <li key={guide.href}>
                <Link
                  href={guide.href}
                  className="group block text-gray-900 font-medium underline decoration-orange-500 decoration-2 underline-offset-4 hover:text-orange-500 transition-colors"
                >
                  {guide.titre}
                </Link>
                <p className="mt-1 text-sm text-gray-500">{guide.resume}</p>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-3xl md:text-4xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900">
            Questions sur ce baril
          </h2>
          {/* <details> plutôt qu'un accordéon piloté en JS : les réponses sont
              dans le HTML servi, lisibles par les moteurs. */}
          <div className="mt-6 space-y-3">
            {faq.map((q, i) => (
              <details
                key={q.question}
                open={i === 0}
                className="group bg-[#f5f0ea] rounded-2xl overflow-hidden"
              >
                <summary className="flex items-center justify-between gap-4 px-6 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <h3 className="text-gray-900 font-medium text-base">{q.question}</h3>
                  <span
                    aria-hidden
                    className="shrink-0 text-orange-500 text-2xl leading-none transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="px-6 pb-5 text-gray-600 leading-relaxed">
                  <Inline texte={q.reponse} />
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
