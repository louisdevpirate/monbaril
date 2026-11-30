import { notFound } from "next/navigation";
import { transaction } from "@/lib/commerce/db";
import { UUID } from "@/lib/commerce/http";
import { jeton, jetonValide } from "@/lib/commerce/jetons";
import { empreinteDossier, lireCommande, lireEvenements, lireLignes } from "@/lib/commerce/commandes";
import { ETAT_LABEL, transitionsPour } from "@/lib/commerce/etats";
import { FINITION_INFO, ZONES } from "@/lib/offre/produit";
import { OFFRE_LABEL } from "@/lib/offre/tarif";
import { findRal } from "@/lib/ral";
import ActionsAtelier from "@/components/commerce/ActionsAtelier";

export const dynamic = "force-dynamic";

export default async function Dossier({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ j?: string }> }) {
  const { id } = await params;
  const { j } = await searchParams;
  if (!UUID.test(id) || !jetonValide("atelier", id, j)) notFound();
  const c = await lireCommande(id);
  if (!c) notFound();
  const [lignes, evts, version] = await Promise.all([lireLignes(id), lireEvenements(id), transaction((tx) => empreinteDossier(tx, id))]);
  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-10">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-gray-200 pb-6">
        <div>
          <p className="text-sm text-gray-500">Dossier de fabrication — version {version}</p>
          <h1 className="font-bebas-neue text-5xl lg:text-6xl leading-none mt-1">{c.numero}</h1>
          <p className="mt-2 text-lg">{ETAT_LABEL[c.etat]}{!c.paye_le && <strong className="text-red-700"> — non payée, ne pas fabriquer</strong>}</p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <a className="h-12 px-5 rounded-lg bg-gray-900 text-white inline-flex items-center" href={`/api/atelier/${id}/dossier?j=${j}`} target="_blank" rel="noreferrer">Dossier PDF</a>
          <a className="h-12 px-5 rounded-lg border border-gray-300 inline-flex items-center" href={`/api/atelier/${id}/archive?j=${j}`}>Tout télécharger (ZIP)</a>
        </div>
      </div>
      <div className="grid lg:grid-cols-[1fr_400px] gap-10 mt-8 items-start">
        <div className="space-y-10">
          {lignes.map((l, i) => {
            const ral = findRal(l.donnees.ral);
            return (
              <article key={l.id} className="grid sm:grid-cols-[220px_1fr] gap-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/configurations/${l.configuration_id}/apercu`} alt="" className="w-full aspect-square rounded-xl object-cover bg-[#f5f0ea]" />
                <div>
                  <h2 className="font-bebas-neue text-3xl">Article {i + 1} — {OFFRE_LABEL[l.offre]} × {l.quantite}</h2>
                  <p className="flex items-center gap-3 text-lg mt-2"><span aria-hidden className="w-8 h-8 rounded border border-black/10" style={{ background: ral?.hex }} />{l.donnees.ral} {ral?.name} · {FINITION_INFO[l.donnees.finition].label}</p>
                  {l.avertissements.map((a, k) => <p key={k} className="mt-3 text-sm bg-amber-50 text-amber-900 rounded-lg px-4 py-2">{a.message}</p>)}
                  <ul className="mt-3 text-sm text-gray-700 space-y-1">
                    {l.donnees.visuels.map((v) => (
                      <li key={v.zone}>{ZONES[v.zone].label} : largeur {Math.round(v.largeur)} mm, décalage {Math.round(v.x)} / {Math.round(v.y)} mm, rotation {Math.round(v.rotation)}° — <a className="underline" href={`/api/fichiers/${v.fichierId}?j=${jeton("fichier", v.fichierId)}`} target="_blank" rel="noreferrer">fichier</a></li>
                    ))}
                    {l.donnees.visuels.length === 0 && <li>Aucun visuel.</li>}
                  </ul>
                </div>
              </article>
            );
          })}
          <section>
            <h2 className="font-bebas-neue text-3xl">Journal</h2>
            <ol className="mt-3 text-sm divide-y divide-gray-100">
              {evts.map((e) => (
                <li key={e.id} className="py-2 grid grid-cols-[130px_1fr] gap-4">
                  <span className="text-gray-500">{new Date(e.le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" })}</span>
                  <span>{e.etat_vers ? ETAT_LABEL[e.etat_vers] : e.type.replace(/_/g, " ")} <span className="text-gray-500">— {String(e.details.operateur ?? e.acteur)}{e.details.message ? ` : ${String(e.details.message)}` : ""}</span></span>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <ActionsAtelier id={id} j={j!} version={version} etat={c.etat} possibles={transitionsPour(c.etat, "atelier")} batEnvoye={!!c.bat_envoye_le} />
      </div>
    </div>
  );
}
