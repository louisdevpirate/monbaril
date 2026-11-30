"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CTAButton from "@/components/ui/CTAButton";
import { Alerte, Champ, appeler, champ } from "./champs";
import { CONTROLES, ETAT_LABEL, type Etat } from "@/lib/commerce/etats";

const ACTION: Partial<Record<Etat, string>> = {
  en_fabrication: "Je commence la fabrication",
  controle_qualite: "Fabrication terminée, passer au contrôle",
  prete_remise: "Contrôle validé, prévenir le client",
  remise: "Remis au client",
  attente_validation_graphique: "Demander une validation graphique",
  informations_manquantes: "Demander une information au client",
  incident: "Signaler un incident",
};

export default function ActionsAtelier({ id, j, version, etat, possibles, batEnvoye }: { id: string; j: string; version: string; etat: Etat; possibles: Etat[]; batEnvoye: boolean }) {
  const router = useRouter();
  const [operateur, setOperateur] = useState("");
  const [message, setMessage] = useState("");
  const [controles, setControles] = useState<string[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    try {
      setOperateur(localStorage.getItem("monbaril:operateur") ?? "");
    } catch {
      /* stockage indisponible */
    }
  }, []);

  const env = async (corps: Record<string, unknown>) => {
    setEnvoi(true);
    setErreur(null);
    try {
      try {
        localStorage.setItem("monbaril:operateur", operateur);
      } catch {
        /* idem */
      }
      await appeler(`/api/atelier/${id}/action?j=${j}`, { operateur, message, version, controles, ...corps });
      setMessage("");
      setControles([]);
      router.refresh();
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  };
  const principales = possibles.filter((e) => !["incident", "informations_manquantes", "attente_validation_graphique", "en_fabrication"].includes(e) || (e === "en_fabrication" && etat === "prete_fabrication"));
  const secondaires = possibles.filter((e) => !principales.includes(e));
  if (possibles.length === 0 && etat !== "attente_validation_graphique") return <aside className="bg-[#f5f0ea] rounded-2xl p-7 text-sm text-gray-700">Aucune action n&apos;est attendue de l&apos;atelier.</aside>;
  return (
    <aside className="bg-[#f5f0ea] rounded-2xl p-7 space-y-5 lg:sticky lg:top-24">
      <h2 className="font-bebas-neue text-3xl">Étape suivante</h2>
      <Champ label="Votre nom" name="operateur" required value={operateur} onChange={(e) => setOperateur(e.target.value)} />
      <div>
        <label htmlFor="msg" className="block text-sm font-medium mb-1.5">Message (visible du client pour une question ou un bon à tirer)</label>
        <textarea id="msg" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className={`${champ} !h-auto py-3`} />
      </div>
      {etat === "controle_qualite" && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium mb-2">Contrôle physique</legend>
          {CONTROLES.map(([k, l]) => (
            <label key={k} className="flex gap-3 text-sm py-1"><input type="checkbox" className="w-5 h-5 accent-orange-500" checked={controles.includes(k)} onChange={(e) => setControles(e.target.checked ? [...controles, k] : controles.filter((x) => x !== k))} />{l}</label>
          ))}
        </fieldset>
      )}
      {erreur && <Alerte>{erreur}</Alerte>}
      {etat === "attente_validation_graphique" && <CTAButton fullWidth showArrow={false} disabled={envoi || operateur.length < 2} onClick={() => env({ action: "bat" })}>{batEnvoye ? "Renvoyer le bon à tirer" : "Envoyer le bon à tirer au client"}</CTAButton>}
      {principales.map((e) => <CTAButton key={e} fullWidth showArrow={false} disabled={envoi || operateur.length < 2} onClick={() => env({ action: "etat", vers: e })}>{ACTION[e] ?? ETAT_LABEL[e]}</CTAButton>)}
      <div className="flex flex-col items-start">
        {secondaires.map((e) => <button key={e} disabled={envoi || operateur.length < 2} onClick={() => env({ action: "etat", vers: e })} className="text-sm underline underline-offset-4 py-2 disabled:opacity-40">{e === "en_fabrication" ? "Retour en fabrication" : ACTION[e] ?? ETAT_LABEL[e]}</button>)}
      </div>
    </aside>
  );
}
