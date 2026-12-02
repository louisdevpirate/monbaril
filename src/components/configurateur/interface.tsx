import type { ReactNode } from "react";

/** Intertitre d'étape : même accroche « + » orange que le reste du site. */
export function Etape({
  numero,
  titre,
  valeur,
  id,
  children,
}: {
  numero: number;
  titre: string;
  valeur?: ReactNode;
  id: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="py-8 first:pt-0 border-b border-gray-200 last:border-0 font-space-grotesk">
      <div className="flex items-baseline justify-between gap-4 mb-5">
        <h2 id={id} className="font-bebas-neue uppercase text-[1.75rem] leading-none text-gray-900">
          <span aria-hidden className="text-orange-600 mr-2.5">
            {String(numero).padStart(2, "0")}
          </span>
          {titre}
        </h2>
        {valeur && <p className="text-sm font-medium text-gray-700 text-right">{valeur}</p>}
      </div>
      {children}
    </section>
  );
}

export function Curseur({
  label,
  valeur,
  min,
  max,
  pas = 1,
  affichage,
  onChange,
}: {
  label: string;
  valeur: number;
  min: number;
  max: number;
  pas?: number;
  affichage: string;
  onChange: (n: number) => void;
}) {
  const bloque = max - min < pas;
  return (
    <label className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 min-h-11 text-sm">
      <span className="text-gray-700 font-medium">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={pas}
        value={valeur}
        disabled={bloque}
        aria-valuetext={affichage}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-11 accent-gray-900 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
      />
      <output className="text-right tabular-nums text-gray-900 font-medium">{affichage}</output>
    </label>
  );
}

/** Identifiants partagés entre la case des droits et le message qui la réclame. */
export const CASE_DROITS = "case-droits";
export const ERREUR_COMMANDE = "erreur-commande";

export const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900";
export const FOCUS_INTERNE =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gray-900";
