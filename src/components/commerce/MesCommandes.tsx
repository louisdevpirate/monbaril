"use client";

import { useEffect, useState } from "react";
import { useUser } from "@/context/UserContext";
import { formatEuros } from "@/lib/offre/tarif";
import { appeler } from "./champs";

interface L { numero: string; etat: string; total: number; date: string; suivi: string }

/** Commandes du nouveau tunnel, retrouvées par l'e-mail vérifié du compte. */
export default function MesCommandes() {
  const { user } = useUser();
  const [l, setL] = useState<L[]>([]);
  useEffect(() => {
    if (user) appeler<L[]>("/api/commandes/mes").then(setL).catch(() => {});
  }, [user]);
  if (!l.length) return null;
  return (
    <section className="max-w-[95%] mx-auto px-6 lg:px-10 pt-10">
      <h2 className="font-bebas-neue text-4xl">Vos commandes</h2>
      <ul className="mt-4 divide-y divide-gray-200 border-y border-gray-200">
        {l.map((c) => (
          <li key={c.numero}><a href={c.suivi} className="grid sm:grid-cols-4 gap-2 py-4"><strong className="font-semibold">{c.numero}</strong><span>{new Date(c.date).toLocaleDateString("fr-FR")}</span><span>{c.etat}</span><span className="sm:text-right">{formatEuros(c.total)}</span></a></li>
        ))}
      </ul>
    </section>
  );
}
