"use client";

import { modelesEnVente } from "@/lib/offre/signature";
import { OFFRES, OFFRE_LABEL, PRIX_UNITAIRE, formatEuros, type OffreId } from "@/lib/offre/tarif";
import { offreOuverte } from "./etat";
import { Etape, FOCUS_INTERNE } from "./interface";
import type { Configurateur } from "./useConfigurateur";

const PROMESSE: Record<OffreId, string> = {
  monochrome: "Une seule couleur, de bord à bord.",
  signature: "Une création MonBaril.",
  custom: "Votre couleur et vos visuels, sur trois bandes.",
};

export default function EtapeOffre({ c, numero }: { c: Configurateur; numero: number }) {
  const modeles = modelesEnVente();
  return (
    <Etape numero={numero} titre="L'offre" id="etape-offre">
      <fieldset>
        <legend className="sr-only">Choisissez une offre</legend>
        <div className="space-y-2">
          {OFFRES.map((o) => {
            const ouverte = offreOuverte(o);
            const choisie = c.etat.offre === o;
            return (
              <label
                key={o}
                className={`relative flex items-center gap-4 rounded-xl border px-4 py-3.5 transition-colors duration-200 ${FOCUS_INTERNE} ${
                  choisie
                    ? "border-gray-900 bg-gray-900 text-white"
                    : ouverte
                      ? "border-gray-200 bg-white hover:border-gray-500 cursor-pointer"
                      : "border-dashed border-gray-300 bg-transparent"
                }`}
              >
                <input
                  type="radio"
                  name="offre"
                  value={o}
                  checked={choisie}
                  disabled={!ouverte}
                  onChange={() => c.choisirOffre(o)}
                  className="sr-only"
                />
                <span className="flex-1">
                  <span className={`block font-bebas-neue uppercase text-2xl leading-none ${ouverte ? "" : "text-gray-600"}`}>
                    {OFFRE_LABEL[o]}
                  </span>
                  <span className={`block mt-1 text-[13px] leading-snug ${choisie ? "text-white/75" : "text-gray-600"}`}>
                    {ouverte ? PROMESSE[o] : "Première collection en préparation"}
                  </span>
                </span>
                <span className={`font-bebas-neue text-2xl leading-none whitespace-nowrap ${ouverte ? "" : "text-gray-500"}`}>
                  {formatEuros(PRIX_UNITAIRE[o])}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {c.etat.offre === "signature" && modeles.length > 0 && (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-gray-700 mb-2">La création</legend>
          <div className="grid grid-cols-2 gap-2">
            {modeles.map((m) => (
              <label
                key={m.id}
                className={`rounded-xl border px-4 py-3 cursor-pointer ${FOCUS_INTERNE} ${
                  c.etat.modele === m.id ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-500"
                }`}
              >
                <input
                  type="radio"
                  name="modele"
                  className="sr-only"
                  checked={c.etat.modele === m.id}
                  onChange={() => c.choisirModele(m.id)}
                />
                <span className="block text-xs text-gray-600">{m.collection}</span>
                <span className="block font-medium text-gray-900">{m.titre}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </Etape>
  );
}
