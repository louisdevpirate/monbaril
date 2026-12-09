import type { Metadata } from "next";
import { q } from "@/lib/commerce/db";
import { exigerAdmin } from "@/lib/commerce/admin";
import { jeton, lienFileAtelier } from "@/lib/commerce/jetons";
import { ETAT_LABEL, transitionsPour, type Etat } from "@/lib/commerce/etats";
import { contribution, HYPOTHESES, type LigneEco } from "@/lib/commerce/economie";
import { CATEGORIES, type MessageTicket, type Ticket } from "@/lib/commerce/sav";
import { SECTEURS, type Devis } from "@/lib/commerce/devis";
import type { Commande } from "@/lib/commerce/commandes";
import { formatEuros } from "@/lib/offre/tarif";
import { ActionCommande, ActionDevis, ActionProspect, ActionTicket, Resoudre } from "@/components/commerce/ActionsGestion";

export const metadata: Metadata = { title: "Ventes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ONGLETS = { tout: "À traiter", commandes: "Commandes", sav: "SAV", devis: "Devis", prospects: "Prospects", economie: "Économie" } as const;
type Onglet = keyof typeof ONGLETS;
const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");

type Cmd = Commande & { lignes: (LigneEco & { libelle: string })[] };

export default async function Ventes({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await exigerAdmin();
  const p = (await searchParams).onglet;
  const onglet: Onglet = p && p in ONGLETS ? (p as Onglet) : "tout";

  const CHAMPS = `c.*, (select coalesce(json_agg(json_build_object('offre',l.offre,'quantite',l.quantite,'prix_unitaire',l.prix_unitaire,'libelle',l.libelle) order by l.id),'[]') from commerce.lignes l where l.commande_id=c.id) lignes`;
  // Les commandes payées sont toutes lues : des paniers abandonnés en masse ne
  // doivent jamais masquer une vente ni un incident.
  const [payees, impayees, aTraiter, tickets, devis, incidents, prospects, [divers]] = await Promise.all([
    q<Cmd>(`select ${CHAMPS} from commerce.commandes c where c.paye_le is not null order by c.paye_le desc limit 5000`),
    q<Cmd>(`select ${CHAMPS} from commerce.commandes c where c.paye_le is null order by c.cree_le desc limit 50`),
    q<Cmd>(`select ${CHAMPS} from commerce.commandes c where c.etat in ('incident','informations_manquantes','payee') order by c.maj_le limit 200`),
    q<Ticket & { numero_commande: string | null; messages: MessageTicket[] }>(`select t.*, c.numero numero_commande, (select json_agg(m order by m.id) from commerce.messages m where m.ticket_id=t.id) messages from commerce.tickets t left join commerce.commandes c on c.id=t.commande_id order by (t.etat='escalade') desc, t.maj_le desc limit 500`),
    q<Devis>(`select * from commerce.devis order by (etat in ('sur_devis','a_traiter')) desc, cree_le desc limit 500`),
    q<{ id: string; gravite: string; titre: string; details: Record<string, unknown>; cree_le: Date }>(`select * from commerce.incidents where resolu_le is null order by (gravite='critique') desc, cree_le desc`),
    q<{ id: string; entreprise: string; secteur: string; commune: string; contact: string | null; site: string | null; qualification: string | null; proposition: string | null; score: number | null; priorite: string | null; statut: string; relances: number; note: string | null; prochaine_date: Date | null }>(`select * from commerce.prospects order by priorite nulls last, score desc nulls last limit 300`),
    q<{ commandes: string; attente: string; emails: string; clients: string }>(`select (select count(*) from commerce.commandes) commandes, (select count(*) from commerce.liste_attente) attente, (select count(*) from commerce.emails where etat in ('a_envoyer','envoi','abandon')) emails, (select count(distinct lower(email)) from commerce.commandes where paye_le is not null) clients`),
  ]);

  const commandes = [...payees, ...impayees].sort((a, b) => b.cree_le.getTime() - a.cree_le.getTime());
  const actives = payees.filter((c) => c.etat !== "annulee" || c.montant_rembourse < c.total);
  const eco = actives.map((c) => ({ c, e: contribution(c.lignes, c.frais, c.montant_rembourse, c.couts_reels) }));
  const somme = (f: (x: (typeof eco)[number]) => number) => eco.reduce((s, x) => s + f(x), 0);
  const barils = actives.reduce((s, c) => s + c.lignes.reduce((n, l) => n + l.quantite, 0), 0);
  const ca = somme((x) => x.e.chiffreAffaires);
  const delais = payees.filter((c) => c.remise_le).map((c) => (new Date(c.remise_le!).getTime() - new Date(c.paye_le!).getTime()) / 864e5);
  const escalades = tickets.filter((t) => t.etat === "escalade");
  const devisATraiter = devis.filter((d) => ["sur_devis", "a_traiter"].includes(d.etat));
  const rien = !aTraiter.length && !escalades.length && !devisATraiter.length && !incidents.length;

  const Cartes = ({ l }: { l: [string, string][] }) => (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-gray-200 border border-gray-200 rounded-2xl overflow-hidden">
      {l.map(([k, v]) => <div key={k} className="bg-white p-5"><dt className="text-xs text-gray-500">{k}</dt><dd className="font-bebas-neue text-3xl mt-1">{v}</dd></div>)}
    </dl>
  );
  const LigneCommande = ({ c }: { c: Cmd }) => (
    <li className="py-5 grid lg:grid-cols-[180px_1fr_300px] gap-4 border-b border-gray-200">
      <div><p className="font-semibold">{c.numero}</p><p className="text-sm text-gray-500">{date(c.cree_le)}</p><p className="text-sm mt-1">{ETAT_LABEL[c.etat]}</p></div>
      <div className="text-sm min-w-0">
        <p className="break-words">{c.nom} — {c.email} — {c.telephone}</p>
        {c.lignes.map((l, i) => <p key={i} className="text-gray-600">{l.quantite} × {l.libelle}</p>)}
        <p className="mt-1">{formatEuros(c.total)}{c.montant_rembourse > 0 && ` (remboursé ${formatEuros(c.montant_rembourse)})`} · {c.code_postal} {c.commune}</p>
        <p className="mt-2 flex gap-4">
          <a className="underline" href={`/suivi/${c.id}?j=${jeton("suivi", c.id)}`} target="_blank" rel="noreferrer">Vue client</a>
          <a className="underline" href={`/atelier/${c.id}?j=${jeton("atelier", c.id)}`} target="_blank" rel="noreferrer">Dossier atelier</a>
        </p>
      </div>
      <ActionCommande id={c.id} numero={c.numero} possibles={transitionsPour(c.etat as Etat, "gestion")} bat={c.etat === "attente_validation_graphique"} remboursable={c.stripe_paiement_id ? c.total - c.montant_rembourse : 0} couts={c.couts_reels} />
    </li>
  );
  const LigneTicket = ({ t }: { t: (typeof tickets)[number] }) => (
    <li className="py-5 border-b border-gray-200 grid lg:grid-cols-[180px_1fr] gap-4">
      <div><p className="font-semibold">{t.numero}</p><p className="text-sm text-gray-500">{CATEGORIES[t.categorie]}</p><p className="text-sm">{t.etat}{t.motif_escalade && ` — ${t.motif_escalade}`}</p>{t.numero_commande && <p className="text-sm">{t.numero_commande}</p>}</div>
      <div className="text-sm space-y-2 min-w-0"><p>{t.nom} — {t.email}</p>{t.messages?.map((m) => <p key={m.id} className={`whitespace-pre-line break-words rounded-lg px-4 py-2 ${m.auteur === "client" ? "bg-[#f5f0ea]" : "bg-gray-50 text-gray-600"}`}>{m.contenu}</p>)}<ActionTicket id={t.id} /></div>
    </li>
  );
  const LigneDevis = ({ d }: { d: Devis }) => (
    <li className="py-5 border-b border-gray-200 grid lg:grid-cols-[180px_1fr_220px] gap-4 text-sm">
      <div><p className="font-semibold">{d.numero}</p><p className="text-gray-500">{date(d.cree_le)}</p></div>
      <div className="min-w-0"><p className="font-semibold">{d.entreprise ?? d.nom ?? d.email} — {d.quantite} barils</p><p>{[d.nom, d.email, d.telephone].filter(Boolean).join(" — ")}</p>{!d.entreprise && !d.nom && <p className="text-amber-800">Contact seul : rappeler, le prix est déjà parti.</p>}<p className="text-gray-600">{d.secteur ? (Object.hasOwn(SECTEURS, d.secteur) ? SECTEURS[d.secteur] : d.secteur) : "Activité non précisée"}{d.commune && ` · ${d.commune}`}{d.ral && ` · ${d.ral}`}{d.echeance && ` · ${d.echeance}`}</p>{d.message && <p className="mt-1 whitespace-pre-line">{d.message}</p>}{d.manquants.length > 0 && <p className="text-amber-800 mt-1">Manque : {d.manquants.join(" ; ")}</p>}<p className="mt-1"><a className="underline" href={`/api/pro/${d.id}/proposition?j=${jeton("devis", d.id)}`} target="_blank" rel="noreferrer">Proposition PDF</a></p></div>
      <ActionDevis id={d.id} etat={d.etat} commune={d.commune} convertible={d.quantite < 50 && !d.commande_id && !["refuse", "opposition", "clos"].includes(d.etat)} />
    </li>
  );

  return (
    <div className="max-w-[95%] mx-auto px-6 lg:px-10 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-bebas-neue text-6xl uppercase">Ventes</h1>
        <p className="text-sm flex gap-5"><a className="underline" href={lienFileAtelier()} target="_blank" rel="noreferrer">File de fabrication (lien à confier)</a><a className="underline" href="/api/gestion/export">Exporter les commandes (CSV)</a></p>
      </div>
      <nav className="mt-6 flex gap-2 overflow-x-auto border-b border-gray-200">
        {(Object.keys(ONGLETS) as Onglet[]).map((o) => <a key={o} href={`/admin/ventes?onglet=${o}`} aria-current={o === onglet} className={`px-4 py-3 text-sm whitespace-nowrap border-b-2 ${o === onglet ? "border-orange-500 font-semibold" : "border-transparent text-gray-500"}`}>{ONGLETS[o]}</a>)}
      </nav>

      <div className="mt-8">
        {onglet === "tout" && (
          <div className="space-y-10">
            <Cartes l={[["Barils vendus", `${barils} / 10`], ["Chiffre d'affaires", formatEuros(ca)], ["Marge contributive estimée", formatEuros(somme((x) => x.e.margeContributive))], ["Commandes en cours", String(payees.filter((c) => !["remise", "cloturee", "annulee"].includes(c.etat)).length)]]} />
            {rien && <p className="text-lg text-gray-600">Rien n&apos;attend votre décision.</p>}
            {incidents.length > 0 && <section><h2 className="font-bebas-neue text-3xl">Incidents</h2><ul>{incidents.map((i) => <li key={i.id} className="py-3 border-b border-gray-200 flex justify-between gap-4 text-sm"><span><strong className={i.gravite === "critique" ? "text-red-700" : ""}>{i.titre}</strong><br /><span className="text-gray-500">{date(i.cree_le)} {Object.entries(i.details).map(([k, v]) => `${k} : ${v}`).join(" · ")}</span></span><Resoudre id={i.id} /></li>)}</ul></section>}
            {aTraiter.length > 0 && <section><h2 className="font-bebas-neue text-3xl">Commandes bloquées</h2><ul>{aTraiter.map((c) => <LigneCommande key={c.id} c={c} />)}</ul></section>}
            {escalades.length > 0 && <section><h2 className="font-bebas-neue text-3xl">Demandes clients à trancher</h2><ul>{escalades.map((t) => <LigneTicket key={t.id} t={t} />)}</ul></section>}
            {devisATraiter.length > 0 && <section><h2 className="font-bebas-neue text-3xl">Devis à chiffrer</h2><ul>{devisATraiter.map((d) => <LigneDevis key={d.id} d={d} />)}</ul></section>}
          </div>
        )}
        {onglet === "commandes" && <ul>{commandes.map((c) => <LigneCommande key={c.id} c={c} />)}{!commandes.length && <p>Aucune commande.</p>}</ul>}
        {onglet === "sav" && <ul>{tickets.map((t) => <LigneTicket key={t.id} t={t} />)}{!tickets.length && <p>Aucune demande.</p>}</ul>}
        {onglet === "devis" && <ul>{devis.map((d) => <LigneDevis key={d.id} d={d} />)}{!devis.length && <p>Aucun devis.</p>}</ul>}
        {onglet === "prospects" && (
          <ul>
            {!prospects.length && <p>Importez docs/commercial/prospects.csv avec <code>node scripts/importer-prospects.mjs</code>.</p>}
            {prospects.map((x) => (
              <li key={x.id} className="py-4 border-b border-gray-200 grid lg:grid-cols-[220px_1fr_260px] gap-4 text-sm">
                <div><p className="font-semibold">{x.entreprise}</p><p className="text-gray-500">{x.secteur} · {x.commune}</p><p>Priorité {x.priorite ?? "—"} · {x.score ?? "—"}/10</p></div>
                <div className="min-w-0"><p>{x.qualification}</p><p className="text-gray-600 mt-1">{x.proposition}</p><p className="mt-1 break-words">{x.contact} {x.site}</p>{x.note && <p className="mt-1 text-gray-500">{x.note}</p>}</div>
                <ActionProspect id={x.id} statut={x.statut} relances={x.relances} />
              </li>
            ))}
          </ul>
        )}
        {onglet === "economie" && (
          <div className="space-y-8">
            <Cartes l={[
              ["Commandes payées", String(payees.length)], ["Barils vendus", String(barils)], ["Chiffre d'affaires net", formatEuros(ca)], ["Panier moyen", payees.length ? formatEuros(Math.round(ca / payees.length)) : "—"],
              ["Coûts directs", formatEuros(somme((x) => x.e.coutsDirects))], ["Marge brute", formatEuros(somme((x) => x.e.margeBrute))], ["Frais de paiement", formatEuros(somme((x) => x.e.fraisPaiement))], ["Marge contributive", formatEuros(somme((x) => x.e.margeContributive))],
              ["Demandes de devis", String(devis.length)], ["Commande → paiement", Number(divers.commandes) ? `${Math.round((payees.length / Number(divers.commandes)) * 100)} %` : "—"], ["Délai moyen de remise", delais.length ? `${(delais.reduce((a, b) => a + b, 0) / delais.length).toFixed(1)} j` : "—"], ["Liste d'attente", divers.attente],
            ]} />
            <p className="text-sm text-gray-600 max-w-3xl leading-relaxed">Les coûts sont des hypothèses du Master Spec (fût {formatEuros(HYPOTHESES.fut)}, thermolaquage {formatEuros(HYPOTHESES.thermolaquageUnite)} avec un minimum de {formatEuros(HYPOTHESES.thermolaquageMinimum)} par commande, graphisme {formatEuros(HYPOTHESES.graphisme)}) tant que les coûts réels n&apos;ont pas été saisis. Emballage, main-d&apos;œuvre et acquisition ne sont pas comptés. La marge contributive n&apos;est pas un bénéfice. Cotisations ({(HYPOTHESES.cotisationsTaux * 100).toFixed(1)} %) et frais Stripe à confirmer. E-mails en attente ou abandonnés : {divers.emails}.</p>
            <table className="w-full text-sm"><thead><tr className="text-left text-gray-500"><th className="py-2">Commande</th><th>CA</th><th>Coûts</th><th>Contributive</th><th>Source</th></tr></thead><tbody>{eco.map(({ c, e }) => <tr key={c.id} className="border-t border-gray-200"><td className="py-2">{c.numero}</td><td>{formatEuros(e.chiffreAffaires)}</td><td>{formatEuros(e.coutsDirects)}</td><td>{formatEuros(e.margeContributive)}</td><td>{e.estime ? "estimé" : "réel"}</td></tr>)}</tbody></table>
          </div>
        )}
      </div>
    </div>
  );
}
