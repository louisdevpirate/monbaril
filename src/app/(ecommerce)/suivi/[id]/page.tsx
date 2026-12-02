import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UUID } from "@/lib/commerce/http";
import { jeton, jetonValide } from "@/lib/commerce/jetons";
import { lireCommande, lireEvenements, lireFactures, lireLignes } from "@/lib/commerce/commandes";
import { lireFichier } from "@/lib/commerce/fichiers";
import { ETAT_LABEL, modifiable, type Etat } from "@/lib/commerce/etats";
import { OFFRE_LABEL, formatEuros } from "@/lib/offre/tarif";
import { REMISE } from "@/lib/offre/territoire";
import { ZONES } from "@/lib/offre/produit";
import { resolutionDpi } from "@/lib/offre/configuration";
import { ModifierLigne, Paiement, ReponseClient, Retractation } from "@/components/commerce/ActionsSuivi";

export const metadata: Metadata = { title: "Suivi de commande", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const PARCOURS: Etat[] = ["payee", "prete_fabrication", "en_fabrication", "controle_qualite", "prete_remise", "remise"];
const LIBELLE: Partial<Record<Etat, string>> = { payee: "Payée", prete_fabrication: "Dossier prêt", prete_remise: "Prête", remise: "Remise" };

const MOT: Record<Etat, string> = {
  attente_paiement: "Votre commande est enregistrée, mais pas encore payée.",
  payee: "Votre paiement est confirmé.",
  informations_manquantes: "Nous avons besoin d'une précision de votre part, ou nous traitons celle que vous venez d'envoyer.",
  attente_validation_graphique: "Vos visuels sont en cours de vérification. Rien ne sera fabriqué sans votre accord.",
  prete_fabrication: "Votre dossier est complet. La fabrication n'a pas encore commencé.",
  en_fabrication: "Votre baril est en fabrication.",
  controle_qualite: "Votre baril est au contrôle qualité.",
  prete_remise: "Votre baril est prêt.",
  remise: "Votre baril vous a été remis.",
  cloturee: "Votre commande est terminée. Merci.",
  incident: "Un point particulier est en cours de traitement par notre équipe, qui vous tient informé par e-mail.",
  annulee: "Cette commande est annulée.",
};

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ j?: string }> }) {
  const { id } = await params;
  const { j } = await searchParams;
  if (!UUID.test(id) || !jetonValide("suivi", id, j)) notFound();
  const c = await lireCommande(id);
  if (!c) notFound();
  const [lignes, evts, factures] = await Promise.all([lireLignes(id), lireEvenements(id), lireFactures(id)]);
  const retractable = c.type === "boutique" && !!c.paye_le && !c.retractation_le && c.etat !== "annulee" && lignes.some((l) => l.offre !== "custom") && (!c.remise_le || Date.now() - c.remise_le.getTime() <= 15 * 864e5);
  const question = [...evts].reverse().find((e) => e.etat_vers === "informations_manquantes" && typeof e.details.message === "string");
  const bat = [...evts].reverse().find((e) => e.type === "bat_envoye");
  const atteints = new Set(evts.map((e) => e.etat_vers).filter(Boolean));
  const visuels = await Promise.all(
    lignes.flatMap((l) => l.donnees.visuels.map(async (v) => {
      const f = await lireFichier(v.fichierId);
      return { ligne: l.id, v, ratio: f ? f.hauteur_px / f.largeur_px : 1, dpi: f ? resolutionDpi(f.largeur_px, v.largeur) : 0 };
    }))
  );

  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-12 lg:py-16">
      <p className="text-orange-700 text-xs tracking-[0.3em] font-medium">+&nbsp;&nbsp;{c.numero}</p>
      <h1 className="mt-3 font-bebas-neue uppercase text-5xl lg:text-7xl leading-[0.9]">{ETAT_LABEL[c.etat]}</h1>
      <p className="mt-4 text-lg text-gray-600 max-w-2xl">{MOT[c.etat]}</p>

      {c.paye_le && c.etat !== "annulee" && (
        <ol className="mt-10 grid grid-cols-3 lg:grid-cols-6 gap-3">
          {PARCOURS.map((e) => {
            const fait = atteints.has(e);
            const quand = evts.find((x) => x.etat_vers === e)?.le;
            return (
              <li key={e} className={`border-t-2 pt-3 ${fait ? "border-orange-500" : "border-gray-200"}`}>
                <p className={`text-sm ${fait ? "text-gray-900 font-medium" : "text-gray-600"}`}>{LIBELLE[e] ?? ETAT_LABEL[e]}</p>
                {fait && quand && <p className="text-xs text-gray-600">{new Date(quand).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" })}</p>}
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-12 grid lg:grid-cols-[1fr_380px] gap-12 items-start">
        <div className="space-y-8">
          {c.etat === "attente_paiement" && <Paiement id={id} j={j!} />}
          {c.etat === "informations_manquantes" && <ReponseClient id={id} j={j!} mode="info" message={question ? String(question.details.message || "") : ""} />}
          {c.etat === "attente_validation_graphique" && c.bat_envoye_le && <ReponseClient id={id} j={j!} mode="bat" message={String(bat?.details.message ?? "")} />}
          {lignes.map((l) => (
            <article key={l.id} className="grid sm:grid-cols-[220px_1fr] gap-6 border-t border-gray-200 pt-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/configurations/${l.configuration_id}/apercu`} alt={l.libelle} className="w-full aspect-square rounded-2xl object-contain bg-[#f5f0ea]" />
              <div>
                <h2 className="font-bebas-neue text-3xl">Baril {OFFRE_LABEL[l.offre]} × {l.quantite}</h2>
                <p className="text-gray-700 mt-1">{l.libelle}</p>
                <p className="text-gray-900 mt-1">{formatEuros(l.prix_unitaire * l.quantite)}</p>
                <ul className="mt-3 text-sm text-gray-600 space-y-1">
                  {visuels.filter((x) => x.ligne === l.id).map(({ v, ratio, dpi }) => (
                    <li key={v.zone}>{ZONES[v.zone].label} : visuel de {Math.round(v.largeur)} × {Math.round(v.largeur * ratio)} mm, {Math.round(dpi)} ppp <a className="underline underline-offset-2" href={`/api/fichiers/${v.fichierId}?j=${jeton("fichier", v.fichierId)}`} target="_blank" rel="noreferrer">voir le fichier</a></li>
                  ))}
                  {l.avertissements.map((a, i) => <li key={i} className="text-amber-800">{a.message}</li>)}
                </ul>
                {modifiable(c.etat) && l.offre !== "signature" && <ModifierLigne id={id} j={j!} ligneId={l.id} ral={l.donnees.ral} finition={l.donnees.finition} />}
              </div>
            </article>
          ))}
        </div>
        <aside className="bg-[#f5f0ea] rounded-2xl p-7 text-sm space-y-5">
          <div><p className="text-gray-600">Total</p><p className="font-bebas-neue text-3xl">{formatEuros(c.total)}</p>{c.montant_rembourse > 0 && <p>Remboursé : {formatEuros(c.montant_rembourse)}</p>}</div>
          <div><p className="text-gray-600">Remise</p><p className="leading-relaxed">{c.mode_remise === "retrait" ? `${REMISE.retrait.lieu}. ${REMISE.retrait.consigne}` : `${c.adresse}, ${c.code_postal} ${c.commune}`}</p></div>
          {factures.map((f) => <p key={f.numero}><a className="underline underline-offset-4" href={`/api/commandes/${id}/facture?j=${j}&n=${f.numero}`} target="_blank" rel="noreferrer">{f.type === "avoir" ? "Avoir" : "Facture"} {f.numero}</a></p>)}
          <p><a className="underline underline-offset-4" href={`/aide?commande=${c.numero}`}>Une question, un souci ?</a></p>
          {c.retractation_le && <p>Rétractation enregistrée le {c.retractation_le.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}.</p>}
          {retractable && <Retractation id={id} j={j!} />}
          <p className="text-xs text-gray-600">Ce lien est personnel : ne le partagez pas.</p>
        </aside>
      </div>
    </div>
  );
}
