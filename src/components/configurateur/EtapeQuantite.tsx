"use client";

import Link from "next/link";
import { QUANTITE_MAX_BOUTIQUE } from "@/lib/offre/tarif";
import { Etape, FOCUS } from "./interface";
import type { Configurateur } from "./useConfigurateur";

export default function EtapeQuantite({ c, numero }: { c: Configurateur; numero: number }) {
  const n = c.etat.quantite;
  const bouton = `w-12 h-12 rounded-xl border border-gray-300 text-xl leading-none text-gray-900 hover:border-gray-900 disabled:opacity-30 disabled:hover:border-gray-300 ${FOCUS}`;
  return (
    <Etape numero={numero} titre="La quantité" id="etape-quantite">
      <div className="flex items-center gap-3">
        <button type="button" className={bouton} aria-label="Retirer un baril" disabled={n <= 1} onClick={() => c.choisirQuantite(n - 1)}>
          −
        </button>
        <output aria-live="polite" aria-label="Quantité" className="w-14 text-center font-bebas-neue text-3xl text-gray-900">
          {n}
        </output>
        <button
          type="button"
          className={bouton}
          aria-label="Ajouter un baril"
          disabled={n >= QUANTITE_MAX_BOUTIQUE}
          onClick={() => c.choisirQuantite(n + 1)}
        >
          +
        </button>
        <p className="ml-2 text-[13px] leading-snug text-gray-600">
          {n >= QUANTITE_MAX_BOUTIQUE ? "Besoin de plus ? " : "À partir de 5, "}
          <Link href="/pro" className={`text-gray-900 font-medium underline decoration-orange-500 decoration-2 underline-offset-4 hover:text-orange-600 ${FOCUS}`}>
            voir l&apos;offre Entreprise
          </Link>
        </p>
      </div>
    </Etape>
  );
}
