"use client";

import { FINITION_INFO, finitionsActives, type FinitionId } from "@/lib/offre/produit";
import { estClaire } from "./couleurs";
import { Etape, FOCUS_INTERNE } from "./interface";
import type { Configurateur } from "./useConfigurateur";

/** Échantillon dessiné : la lumière sur une tôle courbe, selon la finition. */
const LUMIERE: Record<FinitionId, string> = {
  brillant:
    "linear-gradient(90deg, rgba(0,0,0,.34) 0%, rgba(0,0,0,.06) 16%, rgba(255,255,255,0) 30%, rgba(255,255,255,0) 60%, rgba(255,255,255,.85) 64%, rgba(255,255,255,.9) 73%, rgba(255,255,255,.04) 77%, rgba(0,0,0,.32) 100%)",
  mat: "linear-gradient(90deg, rgba(0,0,0,.34) 0%, rgba(255,255,255,.04) 38%, rgba(255,255,255,.2) 62%, rgba(0,0,0,.3) 100%)",
  graine:
    "linear-gradient(90deg, rgba(0,0,0,.34) 0%, rgba(255,255,255,.05) 35%, rgba(255,255,255,.28) 64%, rgba(0,0,0,.3) 100%)",
};
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.5 -.55"/></filter><rect width="160" height="160" filter="url(#g)"/></svg>'
)}")`;

export default function EtapeFinition({ c, numero }: { c: Configurateur; numero: number }) {
  return (
    <Etape numero={numero} titre="La finition" id="etape-finition" valeur={FINITION_INFO[c.etat.finition].label}>
      <fieldset>
        <legend className="sr-only">Choisissez une finition</legend>
        <div className="grid grid-cols-3 gap-2">
          {finitionsActives().map((f) => {
            const choisie = c.etat.finition === f;
            return (
              <label key={f} className={`block cursor-pointer rounded-xl ${FOCUS_INTERNE}`}>
                <input
                  type="radio"
                  name="finition"
                  checked={choisie}
                  onChange={() => c.choisirFinition(f)}
                  className="sr-only"
                  aria-label={`${FINITION_INFO[f].label} : ${FINITION_INFO[f].description}`}
                />
                <span
                  aria-hidden
                  className={`relative block h-20 rounded-xl overflow-hidden transition-shadow duration-200 ${
                    choisie
                      ? "shadow-[0_0_0_2px_#fff,0_0_0_4px_#111827]"
                      : "shadow-[inset_0_0_0_1px_rgba(0,0,0,.1)] hover:shadow-[0_0_0_1px_#6b7280]"
                  }`}
                  style={{ backgroundColor: c.ral.hex }}
                >
                  <span className="absolute inset-0" style={{ background: LUMIERE[f] }} />
                  {f === "graine" && (
                    <span
                      className="absolute inset-0"
                      style={{
                        backgroundImage: GRAIN,
                        backgroundSize: "120px",
                        opacity: estClaire(c.ral.hex) ? 0.3 : 0.5,
                        mixBlendMode: "overlay",
                      }}
                    />
                  )}
                </span>
                <span aria-hidden className="block mt-2 text-sm font-medium text-gray-900">
                  {FINITION_INFO[f].label}
                </span>
                <span aria-hidden className="block text-xs leading-snug text-gray-600">
                  {FINITION_INFO[f].description}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </Etape>
  );
}
