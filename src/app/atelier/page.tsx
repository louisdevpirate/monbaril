import { notFound } from "next/navigation";
import { q } from "@/lib/commerce/db";
import { jeton, jetonValide } from "@/lib/commerce/jetons";
import { ETAT_LABEL, type Etat } from "@/lib/commerce/etats";

export const dynamic = "force-dynamic";

const ORDRE: Etat[] = ["prete_fabrication", "attente_validation_graphique", "en_fabrication", "controle_qualite", "prete_remise"];

export default async function FileAtelier({ searchParams }: { searchParams: Promise<{ j?: string }> }) {
  const { j } = await searchParams;
  if (!jetonValide("atelier-file", "file", j)) notFound();
  const l = await q<{ id: string; numero: string; etat: Etat; paye_le: Date; barils: string; articles: string }>(
    `select c.id, c.numero, c.etat, c.paye_le, sum(l.quantite) barils, string_agg(l.quantite || ' × ' || initcap(l.offre) || ' — ' || l.libelle, E'\n' order by l.id) articles
     from commerce.commandes c join commerce.lignes l on l.commande_id=c.id
     where c.etat = any($1) and c.paye_le is not null group by c.id order by c.paye_le`,
    [ORDRE]
  );
  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-12">
      <h1 className="font-bebas-neue uppercase text-5xl lg:text-6xl">À fabriquer</h1>
      <p className="text-gray-600 mt-2">Chaque commande s&apos;ouvre sur son dossier complet.</p>
      {l.length === 0 && <p className="mt-10 text-gray-500">Aucune commande en cours.</p>}
      {ORDRE.filter((e) => l.some((c) => c.etat === e)).map((e) => (
        <section key={e} className="mt-10">
          <h2 className="font-bebas-neue text-3xl border-b border-gray-200 pb-2">{ETAT_LABEL[e]} <span className="text-gray-400">{l.filter((c) => c.etat === e).length}</span></h2>
          <ul className="divide-y divide-gray-200">
            {l.filter((c) => c.etat === e).map((c) => (
              <li key={c.id}>
                <a href={`/atelier/${c.id}?j=${jeton("atelier", c.id)}`} className="grid sm:grid-cols-[160px_1fr_auto] gap-3 py-4 hover:bg-[#f5f0ea] px-2">
                  <span className="font-semibold">{c.numero}</span>
                  <span className="whitespace-pre-line text-sm text-gray-700">{c.articles}</span>
                  <span className="text-sm text-gray-500">payée le {new Date(c.paye_le).toLocaleDateString("fr-FR")}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
