"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { RalColor } from "@/lib/ral";
import { chercher, estClaire, familles, favoris, teintesDisponibles } from "./couleurs";
import { Etape, FOCUS, FOCUS_INTERNE } from "./interface";
import type { Configurateur } from "./useConfigurateur";

/** Pastille = bouton radio natif : flèches, tabulation et lecteurs d'écran gratuits. */
function Pastille({
  teinte,
  nom,
  choisie,
  onChoix,
  forme,
}: {
  teinte: RalColor;
  nom: string;
  choisie: boolean;
  onChoix: (code: string) => void;
  forme: string;
}) {
  return (
    <label
      title={`${teinte.code} — ${teinte.name}`}
      className={`relative block aspect-square cursor-pointer transition-transform duration-200 ease-[var(--ease-machined)] hover:scale-[1.06] ${forme} ${FOCUS_INTERNE}`}
      style={{ backgroundColor: teinte.hex }}
    >
      <input
        type="radio"
        name={nom}
        className="sr-only"
        checked={choisie}
        onChange={() => onChoix(teinte.code)}
        aria-label={`${teinte.code} ${teinte.name}`}
      />
      <span aria-hidden className={`absolute inset-0 border border-black/10 ${forme}`} />
      {choisie && (
        <span aria-hidden className="absolute inset-0 grid place-items-center">
          <span className={`w-2.5 h-2.5 rounded-full ${estClaire(teinte.hex) ? "bg-gray-900" : "bg-white"}`} />
        </span>
      )}
    </label>
  );
}

export default function EtapeCouleur({ c, numero }: { c: Configurateur; numero: number }) {
  const id = useId();
  const toutes = useMemo(() => teintesDisponibles(), []);
  const rapides = useMemo(() => favoris(), []);
  const [ouvert, setOuvert] = useState(false);
  const [requete, setRequete] = useState("");
  const [famille, setFamille] = useState<string | null>(null);

  // Une teinte venue d'un lien ou d'un brouillon doit se voir dans le nuancier
  useEffect(() => {
    setFamille(c.ral.code[4]);
  }, [ouvert]); // eslint-disable-line react-hooks/exhaustive-deps

  const groupes = useMemo(() => familles(toutes), [toutes]);
  const resultats = useMemo(() => {
    const r = chercher(toutes, requete);
    return requete.trim() ? familles(r) : groupes.filter((g) => g.id === famille);
  }, [toutes, requete, groupes, famille]);
  const total = resultats.reduce((n, g) => n + g.teintes.length, 0);

  return (
    <Etape numero={numero} titre="La couleur" id="etape-couleur" valeur={`${c.ral.code} · ${c.ral.name}`}>
      <fieldset>
        <legend className="sr-only">Teintes favorites</legend>
        <div className="grid grid-cols-8 gap-2">
          {rapides.map((t) => (
            <Pastille
              key={t.code}
              teinte={t}
              nom={`${id}-favoris`}
              choisie={t.code === c.etat.ral}
              onChoix={c.choisirRal}
              forme="rounded-full"
            />
          ))}
        </div>
      </fieldset>

      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={`${id}-nuancier`}
        onClick={() => setOuvert((o) => !o)}
        className={`mt-5 w-full min-h-12 rounded-xl border border-gray-200 bg-white overflow-hidden flex items-center justify-between gap-3 pl-4 text-sm font-medium text-gray-900 hover:border-gray-500 ${FOCUS}`}
      >
        <span>{ouvert ? "Fermer le nuancier" : `Tout le nuancier RAL, ${toutes.length} teintes`}</span>
        <span
          aria-hidden
          className="self-stretch w-24"
          style={{
            background: `linear-gradient(to right, ${groupes.map((g) => g.teintes[Math.floor(g.teintes.length / 2)].hex).join(",")})`,
          }}
        />
      </button>

      {ouvert && (
        <div id={`${id}-nuancier`} className="mt-3 rounded-xl border border-gray-200 bg-white p-4 anim-enter">
          <label className="block">
            <span className="sr-only">Chercher une teinte par code ou par nom</span>
            <input
              type="search"
              value={requete}
              onChange={(e) => setRequete(e.target.value)}
              placeholder="Code ou nom : 7016, bleu nuit…"
              autoComplete="off"
              className="w-full h-11 rounded-lg border border-gray-300 px-3 text-base lg:text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus:border-gray-900"
            />
          </label>

          {!requete.trim() && (
            <div role="group" aria-label="Familles de teintes" className="mt-3 flex flex-wrap gap-1.5">
              {groupes.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={famille === g.id}
                  onClick={() => setFamille(g.id)}
                  className={`h-9 rounded-full border pl-2 pr-3 text-[13px] flex items-center gap-1.5 ${FOCUS} ${
                    famille === g.id
                      ? "border-gray-900 text-gray-900 font-medium"
                      : "border-gray-200 text-gray-700 hover:border-gray-500"
                  }`}
                >
                  <span
                    aria-hidden
                    className="w-4 h-4 rounded-full border border-black/10"
                    style={{ backgroundColor: g.teintes[Math.floor(g.teintes.length / 2)].hex }}
                  />
                  {g.nom}
                </button>
              ))}
            </div>
          )}

          <p aria-live="polite" className="sr-only">
            {total} teinte{total > 1 ? "s" : ""}
          </p>

          <div className="mt-4 max-h-[22rem] overflow-y-auto -mx-1 px-1 py-1">
            {total === 0 && (
              <p className="py-6 text-sm text-gray-700">
                Aucune teinte ne correspond à « {requete.trim()} ». Essayez un code à quatre chiffres ou un nom de couleur.
              </p>
            )}
            {resultats.map((g) => (
              <fieldset key={g.id} className="mb-4 last:mb-0">
                <legend className="text-xs font-medium text-gray-600 mb-2">
                  {g.nom} ({g.teintes.length})
                </legend>
                <div className="grid grid-cols-6 gap-x-1.5 gap-y-2.5">
                  {g.teintes.map((t) => (
                    <div key={t.code}>
                      <Pastille
                        teinte={t}
                        nom={`${id}-nuancier`}
                        choisie={t.code === c.etat.ral}
                        onChoix={c.choisirRal}
                        forme="rounded-md"
                      />
                      <p
                        aria-hidden
                        className={`mt-1 text-center text-[11px] tabular-nums ${
                          t.code === c.etat.ral ? "font-semibold text-gray-900" : "text-gray-600"
                        }`}
                      >
                        {t.code.slice(4)}
                      </p>
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 text-xs leading-relaxed text-gray-600">
        L&apos;image est un rendu 3D. Votre écran et la lumière de la pièce font varier la teinte : c&apos;est le code{" "}
        {c.ral.code} qui sert à la fabrication.
      </p>
    </Etape>
  );
}
