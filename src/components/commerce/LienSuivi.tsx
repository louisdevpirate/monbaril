"use client";

import { useState } from "react";
import CTAButton from "@/components/ui/CTAButton";
import { Alerte, Champ, appeler } from "./champs";

export default function LienSuivi() {
  const [f, setF] = useState({ numero: "", email: "" });
  const [etat, setEtat] = useState<"saisie" | "envoi" | "fait">("saisie");
  const [erreur, setErreur] = useState<string | null>(null);
  if (etat === "fait") return <div className="mt-8 max-w-lg"><Alerte ton="info">Si cette commande existe, son lien vient de partir à l&apos;adresse utilisée lors de l&apos;achat. Pensez à regarder les indésirables.</Alerte></div>;
  return (
    <form
      className="mt-8 max-w-lg space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setEtat("envoi");
        setErreur(null);
        try {
          await appeler("/api/commandes/lien", f);
          setEtat("fait");
        } catch (x) {
          setErreur((x as Error).message);
          setEtat("saisie");
        }
      }}
    >
      <Champ label="Numéro de commande" name="numero" placeholder="MB-2026-0001" required value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} />
      <Champ label="E-mail" name="email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      {erreur && <Alerte>{erreur}</Alerte>}
      <CTAButton type="submit" disabled={etat === "envoi"}>Recevoir mon lien</CTAButton>
    </form>
  );
}
