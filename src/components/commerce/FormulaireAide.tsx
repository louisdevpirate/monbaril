"use client";

import { useEffect, useRef, useState } from "react";
import CTAButton from "@/components/ui/CTAButton";
import { Alerte, Champ, appeler, champ } from "./champs";
import { CATEGORIES } from "@/lib/commerce/categories";

export default function FormulaireAide({ commande }: { commande: string }) {
  const [f, setF] = useState({ nom: "", email: "", categorie: commande ? "suivi" : "", commande, message: "", site: "" });
  const [cle] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : undefined));
  const [envoi, setEnvoi] = useState(false);
  // Un humain ne remplit pas ce formulaire en 3 s : le serveur écarte les envois plus rapides.
  const ouvertLe = useRef(0);
  useEffect(() => {
    ouvertLe.current = Date.now();
  }, []);
  const [erreur, setErreur] = useState<string | null>(null);
  const [r, setR] = useState<{ numero: string; reponse: string; etat: string } | null>(null);
  const maj = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [e.target.name]: e.target.value });

  if (r) {
    return (
      <section className="bg-[#f5f0ea] rounded-2xl p-7 lg:p-10" aria-live="polite">
        <p className="text-sm text-gray-600">{r.numero}</p>
        <h2 className="font-bebas-neue text-4xl mt-1">{r.etat === "escalade" ? "C'est transmis" : "Notre réponse"}</h2>
        <p className="mt-4 text-gray-800 leading-relaxed whitespace-pre-line">{r.reponse}</p>
        <p className="mt-6 text-sm text-gray-600">Une copie part à {f.email}, avec un lien pour nous répondre ou clore la demande.</p>
      </section>
    );
  }
  return (
    <form
      className="space-y-5 bg-[#f5f0ea] rounded-2xl p-7 lg:p-10"
      onSubmit={async (e) => {
        e.preventDefault();
        setEnvoi(true);
        setErreur(null);
        try {
          setR(await appeler("/api/aide", { ...f, cleIdempotence: cle, ouvertLe: ouvertLe.current }));
        } catch (x) {
          setErreur((x as Error).message);
        } finally {
          setEnvoi(false);
        }
      }}
    >
      <div>
        <label htmlFor="categorie" className="block text-sm font-medium text-gray-800 mb-1.5">Votre demande</label>
        <select id="categorie" name="categorie" required value={f.categorie} onChange={maj} className={champ}>
          <option value="">Choisissez</option>
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <Champ label="Nom" name="nom" autoComplete="name" required value={f.nom} onChange={maj} />
        <Champ label="E-mail" name="email" type="email" autoComplete="email" required value={f.email} onChange={maj} />
      </div>
      <Champ label="Numéro de commande (si vous en avez un)" name="commande" placeholder="MB-2026-0001" value={f.commande} onChange={maj} />
      <div>
        <label htmlFor="message" className="block text-sm font-medium text-gray-800 mb-1.5">Votre message</label>
        <textarea id="message" name="message" required minLength={5} rows={6} value={f.message} onChange={maj} className={`${champ} !h-auto py-3`} />
      </div>
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.site} onChange={maj} style={{ position: "absolute", left: "-10000px", width: 1, height: 1 }} />
      {erreur && <Alerte>{erreur}</Alerte>}
      <CTAButton type="submit" disabled={envoi}>{envoi ? "Envoi…" : "Envoyer"}</CTAButton>
      <p className="text-xs text-gray-600">Vos informations servent uniquement à traiter cette demande.</p>
    </form>
  );
}
