"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CTAButton from "@/components/ui/CTAButton";
import { Alerte, appeler, champ } from "./champs";
import { RAL_CLASSIC, findRal } from "@/lib/ral";
import { FINITION_INFO, RAL_INDISPONIBLES, finitionsActives, type FinitionId } from "@/lib/offre/produit";

const useAction = () => {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const lancer = async (fn: () => Promise<void>) => {
    if (envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  };
  return { envoi, erreur, lancer };
};

export function Paiement({ id, j }: { id: string; j: string }) {
  const a = useAction();
  return (
    <div className="space-y-4">
      <CTAButton disabled={a.envoi} onClick={() => a.lancer(async () => window.location.assign((await appeler<{ url: string }>(`/api/commandes/${id}/paiement?j=${j}`, {})).url))}>Régler ma commande</CTAButton>
      <p className="text-xs text-gray-600">En réglant, vous acceptez les <a className="underline" href="/terms" target="_blank">conditions de vente</a>.</p>
      {a.erreur && <Alerte>{a.erreur}</Alerte>}
    </div>
  );
}

export function ReponseClient({ id, j, mode, message }: { id: string; j: string; mode: "bat" | "info"; message: string }) {
  const a = useAction();
  const [texte, setTexte] = useState("");
  const [corriger, setCorriger] = useState(mode === "info");
  const [fait, setFait] = useState(false);
  const env = (action: string) => a.lancer(async () => {
    await appeler(`/api/commandes/${id}/reponse?j=${j}`, { action, message: texte });
    setTexte("");
    setFait(true);
  });
  return (
    <section className="rounded-2xl border border-orange-500/40 p-6 space-y-4">
      <h2 className="font-bebas-neue text-3xl">{mode === "bat" ? "Votre bon à tirer" : "Votre réponse"}</h2>
      {message && <p className="text-gray-800 whitespace-pre-line">{message}</p>}
      {mode === "bat" && <p><a className="underline underline-offset-4" href={`/api/commandes/${id}/bat?j=${j}`} target="_blank" rel="noreferrer">Ouvrir les planches cotées (PDF)</a></p>}
      {mode === "bat" && <p className="text-sm text-gray-600">Vérifiez ci-dessous la teinte, la finition, la taille et la qualité des visuels. Votre accord lance la fabrication : la configuration ne pourra plus être modifiée une fois celle-ci commencée.</p>}
      {fait && <Alerte ton="info">Bien reçu, merci.</Alerte>}
      {corriger && <textarea aria-label="Votre message" rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} className={`${champ} !h-auto py-3`} placeholder={mode === "bat" ? "Ce que vous souhaitez changer" : "Votre réponse"} />}
      {a.erreur && <Alerte>{a.erreur}</Alerte>}
      <div className="flex flex-wrap gap-3">
        {mode === "bat" && !corriger && <CTAButton disabled={a.envoi} showArrow={false} onClick={() => env("approuver")}>J&apos;approuve, lancez la fabrication</CTAButton>}
        {mode === "bat" && !corriger && <CTAButton variant="secondary" showArrow={false} onClick={() => setCorriger(true)}>Demander un changement</CTAButton>}
        {corriger && <CTAButton disabled={a.envoi} showArrow={false} onClick={() => env(mode === "bat" ? "corriger" : "repondre")}>Envoyer</CTAButton>}
      </div>
    </section>
  );
}

export function Retractation({ id, j }: { id: string; j: string }) {
  const a = useAction();
  const [ouvert, setOuvert] = useState(false);
  if (!ouvert) return <button onClick={() => setOuvert(true)} className="underline underline-offset-4 py-1">Exercer mon droit de rétractation</button>;
  return (
    <div className="space-y-3">
      <p className="leading-relaxed">Vous renoncez à votre commande, hors barils Custom. Vous recevrez un accusé de réception par e-mail. Sans motif à donner.</p>
      {a.erreur && <Alerte>{a.erreur}</Alerte>}
      <CTAButton size="sm" variant="secondary" showArrow={false} disabled={a.envoi} onClick={() => a.lancer(async () => { await appeler(`/api/commandes/${id}/retractation?j=${j}`, { confirmation: true }); })}>Confirmer la rétractation</CTAButton>
      <button onClick={() => setOuvert(false)} className="underline underline-offset-4">Annuler</button>
    </div>
  );
}

export function ModifierLigne({ id, j, ligneId, ral, finition }: { id: string; j: string; ligneId: string; ral: string; finition: FinitionId }) {
  const a = useAction();
  const [ouvert, setOuvert] = useState(false);
  const [r, setR] = useState(ral);
  const [f, setF] = useState<FinitionId>(finition);
  if (!ouvert) return <button onClick={() => setOuvert(true)} className="mt-4 text-sm underline underline-offset-4 py-2">Changer la teinte ou la finition</button>;
  return (
    <div className="mt-5 space-y-4 rounded-xl bg-[#f5f0ea] p-5">
      <label className="block text-sm">Teinte
        <span className="flex items-center gap-3 mt-1.5">
          <span aria-hidden className="w-12 h-12 rounded-lg border border-black/10 shrink-0" style={{ background: findRal(r)?.hex }} />
          <select value={r} onChange={(e) => setR(e.target.value)} className={champ}>
            {RAL_CLASSIC.filter((x) => !RAL_INDISPONIBLES.has(x.code)).map((x) => <option key={x.code} value={x.code}>{x.code} — {x.name}</option>)}
          </select>
        </span>
      </label>
      <label className="block text-sm">Finition
        <select value={f} onChange={(e) => setF(e.target.value as FinitionId)} className={`${champ} mt-1.5`}>
          {finitionsActives().map((x) => <option key={x} value={x}>{FINITION_INFO[x].label}</option>)}
        </select>
      </label>
      {a.erreur && <Alerte>{a.erreur}</Alerte>}
      <div className="flex gap-3">
        <CTAButton size="sm" showArrow={false} disabled={a.envoi || (r === ral && f === finition)} onClick={() => a.lancer(async () => {
          await appeler(`/api/commandes/${id}/modifier?j=${j}`, { ligneId, ral: r, finition: f });
          setOuvert(false);
        })}>Enregistrer, sans supplément</CTAButton>
        <button onClick={() => setOuvert(false)} className="text-sm px-3">Annuler</button>
      </div>
    </div>
  );
}
