"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { appeler } from "./champs";
import { ETAT_LABEL, type Etat } from "@/lib/commerce/etats";

const c = "h-10 px-3 text-sm border border-gray-300 rounded-lg bg-white w-full";
const b = "h-10 px-4 text-sm rounded-lg bg-gray-900 text-white disabled:opacity-40";

function useGestion() {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const agir = async (corps: Record<string, unknown>) => {
    setEnvoi(true);
    try {
      await appeler("/api/gestion/action", corps);
      toast.success("Enregistré");
      router.refresh();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setEnvoi(false);
    }
  };
  return { envoi, agir };
}

export function ActionCommande({ id, numero, possibles, bat, remboursable, couts }: { id: string; numero: string; possibles: Etat[]; bat: boolean; remboursable: number; couts: Record<string, number> | null }) {
  const { envoi, agir } = useGestion();
  const [vers, setVers] = useState("");
  const [message, setMessage] = useState("");
  const [conf, setConf] = useState("");
  // Une saisie = un remboursement : un double clic rejoue la même demande.
  const [cle, setCle] = useState(() => crypto.randomUUID());
  const [montant, setMontant] = useState(String(remboursable / 100));
  const [k, setK] = useState(() => Object.fromEntries(["fut", "thermolaquage", "graphisme", "autres"].map((x) => [x, couts?.[x] ? String(couts[x] / 100) : ""])));
  return (
    <div className="space-y-2">
      <input aria-label="Message" placeholder="Message (client ou journal)" value={message} onChange={(e) => setMessage(e.target.value)} className={c} />
      <div className="flex gap-2">
        <select aria-label="Nouvel état" value={vers} onChange={(e) => setVers(e.target.value)} className={c}><option value="">Changer l&apos;état…</option>{possibles.map((e) => <option key={e} value={e}>{ETAT_LABEL[e]}</option>)}</select>
        <button disabled={!vers || envoi} className={b} onClick={() => agir({ type: "etat", id, vers, message })}>OK</button>
      </div>
      <button disabled={envoi || message.trim().length < 10} className="text-sm underline disabled:opacity-40 disabled:no-underline" onClick={async () => (await agir({ type: "informer", id, message })) && setMessage("")}>Envoyer ce message au client</button>
      {bat && <button disabled={envoi} className={b} onClick={() => agir({ type: "bat", id, message })}>Envoyer le bon à tirer</button>}
      <details className="text-sm">
        <summary className="cursor-pointer py-1 text-gray-600">Coûts réels, remboursement</summary>
        <div className="space-y-2 pt-2">
          <div className="grid grid-cols-2 gap-2">{Object.keys(k).map((x) => <input key={x} aria-label={x} inputMode="decimal" placeholder={`${x} (€)`} value={k[x]} onChange={(e) => setK({ ...k, [x]: e.target.value })} className={c} />)}</div>
          <button disabled={envoi} className={b} onClick={() => agir({ type: "couts", id, couts: Object.fromEntries(Object.entries(k).filter(([, v]) => v !== "").map(([x, v]) => [x, Math.round(Number(v.replace(",", ".")) * 100)])) })}>Enregistrer les coûts</button>
          {remboursable > 0 && (
            <div className="border-t border-gray-200 pt-2 space-y-2">
              <input aria-label="Montant" inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} className={c} />
              <input aria-label="Confirmation" placeholder={`Recopiez ${numero}`} value={conf} onChange={(e) => setConf(e.target.value)} className={c} />
              <button disabled={envoi || conf !== numero} className={`${b} !bg-red-700`} onClick={async () => { if (await agir({ type: "rembourser", id, montant: Math.round(Number(montant.replace(",", ".")) * 100), confirmation: conf, cle })) { setCle(crypto.randomUUID()); setConf(""); } }}>Rembourser</button>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

export function ActionTicket({ id }: { id: string }) {
  const { envoi, agir } = useGestion();
  const [message, setMessage] = useState("");
  return (
    <div className="space-y-2 pt-2">
      <textarea aria-label="Réponse" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className={`${c} !h-auto py-2`} />
      <div className="flex gap-2">
        <button disabled={envoi || !message.trim()} className={b} onClick={async () => (await agir({ type: "ticket", id, message })) && setMessage("")}>Répondre</button>
        <button disabled={envoi} className="text-sm underline px-2" onClick={() => agir({ type: "ticket", id, message, cloturer: true })}>Clore</button>
      </div>
    </div>
  );
}

const Select = ({ valeur, options, envoi, onChange }: { valeur: string; options: string[]; envoi: boolean; onChange: (v: string) => void }) => (
  <select aria-label="État" disabled={envoi} value={valeur} onChange={(e) => onChange(e.target.value)} className={c}>{options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}</select>
);

export function ActionDevis({ id, etat, commune, convertible }: { id: string; etat: string; commune: string | null; convertible: boolean }) {
  const { envoi, agir } = useGestion();
  const [f, setF] = useState({ configurationId: "", codePostal: "", commune: commune ?? "", adresse: "" });
  return (
    <div className="space-y-2">
      <Select valeur={etat} envoi={envoi} options={["a_traiter", "proposition_envoyee", "sur_devis", "accepte", "refuse", "opposition", "clos"]} onChange={(v) => agir({ type: "devis", id, etat: v })} />
      {convertible && (
        <details>
          <summary className="cursor-pointer py-1 text-gray-600">Transformer en commande</summary>
          <div className="space-y-2 pt-2">
            {([["configurationId", "Référence de configuration (panier)"], ["adresse", "Adresse de facturation"], ["codePostal", "Code postal"], ["commune", "Commune"]] as const).map(([k, l]) => <input key={k} aria-label={l} placeholder={l} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.trimStart() })} className={c} />)}
            <button disabled={envoi || !f.configurationId || !f.adresse} className={b} onClick={() => agir({ type: "convertir", devisId: id, ...f, configurationId: f.configurationId.trim() })}>Créer et envoyer au client</button>
          </div>
        </details>
      )}
    </div>
  );
}

export function ActionProspect({ id, statut, relances }: { id: string; statut: string; relances: number }) {
  const { envoi, agir } = useGestion();
  if (statut === "opposition") return <p className="text-red-700">Opposition : ne plus contacter.</p>;
  return (
    <div className="space-y-1">
      <Select valeur={statut} envoi={envoi} options={["a_contacter", "contacte", "reponse_positive", "renseignements", "devis", "commande_potentielle", "refus", "opposition", "cloture"]} onChange={(v) => agir({ type: "prospect", id, statut: v })} />
      <p className="text-xs text-gray-500">{relances} relance(s), 2 au maximum {statut === "contacte" && relances < 2 && <button className="underline" disabled={envoi} onClick={() => agir({ type: "prospect", id, statut: "contacte" })}>noter une relance</button>}</p>
    </div>
  );
}

export function Resoudre({ id }: { id: string }) {
  const { envoi, agir } = useGestion();
  return <button disabled={envoi} className="underline shrink-0" onClick={() => agir({ type: "incident", id })}>Résolu</button>;
}
