"use client";

import { useState } from "react";
import { ZONES } from "@/lib/offre/produit";
import { OFFRE_LABEL, chiffrerBoutique, formatEuros } from "@/lib/offre/tarif";
import { FOCUS } from "./interface";
import type { Configurateur } from "./useConfigurateur";

/** Prix et passage au récapitulatif ; dit ce qui manque au lieu de griser en silence. */
export default function BarreAction({
  c,
  onVerifier,
  className = "",
}: {
  c: Configurateur;
  onVerifier: () => void;
  className?: string;
}) {
  const [montrer, setMontrer] = useState(false);
  const { erreurs } = c.verdict;
  const bloquante = erreurs[0];

  const clic = () => {
    if (c.envoiEnCours) return;
    if (!bloquante) {
      setMontrer(false);
      return onVerifier();
    }
    setMontrer(true);
    if (bloquante.zone) c.setZoneActive(bloquante.zone);
    document.getElementById("etape-visuels")?.scrollIntoView({ block: "center" });
  };

  return (
    <div className={`bg-white border-t border-gray-200 font-space-grotesk ${className}`}>
      {montrer && bloquante && (
        <p role="alert" className="mb-3 text-sm text-red-800">
          {bloquante.zone && <strong className="font-semibold">{ZONES[bloquante.zone].label} : </strong>}
          {bloquante.message}
        </p>
      )}
      <div className="flex items-center gap-5">
        <div className="shrink-0">
          <p className="font-bebas-neue text-3xl lg:text-4xl leading-none text-gray-900" aria-live="polite">
            {formatEuros(chiffrerBoutique(c.etat.offre, c.etat.quantite))}
          </p>
          <p className="mt-0.5 text-xs text-gray-600">
            {c.etat.quantite > 1 ? `${c.etat.quantite} × ${OFFRE_LABEL[c.etat.offre]}` : OFFRE_LABEL[c.etat.offre]}
          </p>
        </div>
        <button
          type="button"
          onClick={clic}
          disabled={c.envoiEnCours}
          className={`flex-1 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold px-5 py-4 disabled:opacity-60 disabled:cursor-wait ${FOCUS}`}
        >
          {c.envoiEnCours ? "Import en cours…" : "Vérifier et commander"}
        </button>
      </div>
    </div>
  );
}
