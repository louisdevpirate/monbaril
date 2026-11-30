"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CTAButton from "@/components/ui/CTAButton";
import { Alerte, appeler, champ } from "./champs";

export default function RepondreTicket({ id, j, resolu }: { id: string; j: string; resolu: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const env = async (cloturer: boolean) => {
    setEnvoi(true);
    setErreur(null);
    try {
      await appeler(`/api/aide/${id}?j=${j}`, { message, cloturer });
      setMessage("");
      router.refresh();
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  };
  return (
    <div className="mt-8 space-y-4">
      <textarea aria-label="Votre réponse" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={resolu ? "Répondre rouvre la demande" : "Votre réponse"} className={`${champ} !h-auto py-3`} />
      {erreur && <Alerte>{erreur}</Alerte>}
      <div className="flex flex-wrap gap-3 items-center">
        <CTAButton disabled={envoi || message.trim().length < 2} onClick={() => env(false)}>Envoyer</CTAButton>
        {!resolu && <button disabled={envoi} onClick={() => env(true)} className="text-sm underline underline-offset-4 p-3">Mon problème est résolu</button>}
      </div>
    </div>
  );
}
