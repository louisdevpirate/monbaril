import { Inline } from "@/components/blog/ArticleBody";
import type { CollectionEditorial as Editorial } from "@/lib/catalog/editorial";

/**
 * Texte de présentation d'une collection, rendu côté serveur : il est dans le
 * HTML servi, donc lisible par les moteurs et par les assistants IA sans
 * exécuter de JavaScript. Les réponses de la FAQ sont des <details> pour la
 * même raison — un accordéon piloté en JS les cacherait à l'exploration.
 */
export default function CollectionEditorial({ editorial }: { editorial: Editorial }) {
  return (
    <section className="px-8 mb-16" aria-labelledby="collection-editorial">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-12 lg:gap-20">
        <div>
          <h2
            id="collection-editorial"
            className="text-4xl md:text-5xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900 leading-[0.92]"
          >
            {editorial.titre}
          </h2>
          <p className="mt-6 text-[17px] md:text-lg leading-[1.8] text-gray-600 font-space-grotesk">
            <Inline texte={editorial.intro} />
          </p>

          {editorial.sections.map((section) => (
            <div key={section.titre} className="mt-10">
              <h3 className="text-2xl md:text-3xl font-bebas-neue uppercase tracking-wide text-gray-900 leading-none">
                {section.titre}
              </h3>
              {section.paragraphes.map((texte, i) => (
                <p
                  key={i}
                  className="mt-4 text-[17px] leading-[1.8] text-gray-600 font-space-grotesk"
                >
                  <Inline texte={texte} />
                </p>
              ))}
            </div>
          ))}
        </div>

        <div>
          <h2 className="text-4xl md:text-5xl font-bold font-bebas-neue uppercase tracking-tight text-gray-900 leading-[0.92]">
            Questions fréquentes
          </h2>
          <div className="mt-8 space-y-3">
            {editorial.faq.map((q, i) => (
              <details
                key={q.question}
                open={i === 0}
                className="group bg-[#f5f0ea] rounded-2xl overflow-hidden"
              >
                <summary className="flex items-center justify-between gap-4 px-6 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <h3 className="text-gray-900 font-space-grotesk font-medium text-base">
                    {q.question}
                  </h3>
                  <span
                    aria-hidden
                    className="shrink-0 text-orange-500 text-2xl leading-none transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="px-6 pb-5 text-gray-600 font-space-grotesk leading-relaxed">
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
