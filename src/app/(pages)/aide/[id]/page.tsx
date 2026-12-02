import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UUID } from "@/lib/commerce/http";
import { jetonValide } from "@/lib/commerce/jetons";
import { CATEGORIES, lireMessages, lireTicket } from "@/lib/commerce/sav";
import RepondreTicket from "@/components/commerce/RepondreTicket";

export const metadata: Metadata = { title: "Votre demande", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const QUI = { client: "Vous", systeme: "MonBaril, réponse automatique", equipe: "MonBaril" };
const ETAT = { ouvert: "Ouverte", attente_client: "En attente de votre réponse", escalade: "Prise en charge par l'équipe", resolu: "Résolue" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ j?: string }> }) {
  const { id } = await params;
  const { j } = await searchParams;
  if (!UUID.test(id) || !jetonValide("ticket", id, j)) notFound();
  const t = await lireTicket(id);
  if (!t) notFound();
  const m = await lireMessages(id);
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 lg:py-16 min-h-[60vh]">
      <p className="text-orange-700 text-xs tracking-[0.3em] font-medium">+&nbsp;&nbsp;{t.numero}</p>
      <h1 className="mt-3 font-bebas-neue uppercase text-5xl leading-[0.9]">{CATEGORIES[t.categorie]}</h1>
      <p className="mt-3 text-gray-600">{ETAT[t.etat]}</p>
      <ol className="mt-10 space-y-6">
        {m.map((x) => (
          <li key={x.id} className={`rounded-2xl p-6 ${x.auteur === "client" ? "border border-gray-200" : "bg-[#f5f0ea]"}`}>
            <p className="text-xs text-gray-600 mb-2">{QUI[x.auteur]} — {new Date(x.le).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" })}</p>
            <p className="whitespace-pre-line text-gray-800 leading-relaxed break-words">{x.contenu}</p>
          </li>
        ))}
      </ol>
      <RepondreTicket id={id} j={j!} resolu={t.etat === "resolu"} />
    </div>
  );
}
