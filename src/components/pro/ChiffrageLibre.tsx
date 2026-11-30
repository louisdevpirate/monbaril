"use client";

import Link from "next/link";
import {
  PACKS_ENTREPRISE,
  PALIERS_ENTREPRISE,
  PRIX_UNITAIRE,
  QUANTITE_MAX_BOUTIQUE,
  avantagePack,
  chiffrerBoutique,
  chiffrerEntreprise,
  formatEuros,
} from "@/lib/offre/tarif";

const MAX = 60;

/** Prochain palier moins cher, pour dire honnêtement où le prix bascule. */
function prochainPalier(q: number) {
  return PALIERS_ENTREPRISE.find((p) => p.min > q && p.unitaire !== null) ?? null;
}

/**
 * Sélecteur de quantité libre, dessiné comme un réglet gradué. Le prix vient
 * de chiffrerEntreprise() : le serveur recalcule avec la même fonction.
 */
export default function ChiffrageLibre({
  quantite,
  onQuantite,
  onDevis,
}: {
  quantite: number;
  onQuantite: (q: number) => void;
  onDevis: (q: number) => void;
}) {
  const c = chiffrerEntreprise(quantite);
  const avantage = avantagePack(quantite);
  const suivant = prochainPalier(quantite);
  const fixer = (v: number) => onQuantite(Math.max(1, Math.min(999, Math.round(v) || 1)));

  return (
    <div className="mt-5 bg-white text-[#0a1a3c] grid lg:grid-cols-[1.25fr_1fr] print:hidden">
      <div className="p-6 lg:p-9">
        <label htmlFor="quantite-libre" className="block text-2xl font-bebas-neue">
          Votre quantité exacte
        </label>
        <div className="mt-5 flex items-center gap-2">
          <Pas label="Un baril de moins" onClick={() => fixer(quantite - 1)}>
            −
          </Pas>
          <input
            id="quantite-libre"
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            value={quantite}
            onChange={(e) => fixer(Number(e.target.value))}
            className="w-24 h-12 text-center text-3xl font-bebas-neue border border-[#1e3a8a]/25 focus:outline-none focus:border-orange-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
          <Pas label="Un baril de plus" onClick={() => fixer(quantite + 1)}>
            +
          </Pas>
          <span className="ml-2 text-[#0a1a3c]/70">baril{quantite > 1 ? "s" : ""}</span>
        </div>

        <div className="mt-8">
          <input
            type="range"
            min={1}
            max={MAX}
            value={Math.min(quantite, MAX)}
            onChange={(e) => fixer(Number(e.target.value))}
            aria-label="Quantité de barils"
            className="w-full accent-orange-500 h-2"
          />
          {/* Graduations : un trait par unité, un chiffre par palier. */}
          <div aria-hidden className="relative h-9 mx-2">
            {Array.from({ length: MAX }, (_, i) => i + 1).map((n) => {
              const fort = (PACKS_ENTREPRISE as readonly number[]).includes(n);
              return (
                <span
                  key={n}
                  className={`absolute top-1 w-px ${fort ? "h-3.5 bg-orange-500" : "h-1.5 bg-[#1e3a8a]/25"}`}
                  style={{ left: `${((n - 1) / (MAX - 1)) * 100}%` }}
                >
                  {fort && (
                    <span className="absolute top-4 -translate-x-1/2 font-mono text-[11px] text-[#0a1a3c]/75">
                      {n}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="p-6 lg:p-9 border-t lg:border-t-0 lg:border-l border-[#1e3a8a]/15 flex flex-col justify-between gap-6 bg-[#f7f8fb] min-h-[17rem]"
        aria-live="polite"
      >
        {c.type === "prix" && (
          <div>
            <p className="text-sm text-[#0a1a3c]/70">
              {quantite} × {formatEuros(c.unitaire)}
            </p>
            <p className="mt-1 font-bebas-neue text-6xl leading-none tabular-nums">{formatEuros(c.total)}</p>
            <p className="mt-3 text-sm text-[#0a1a3c]/75">
              {avantage !== null && <>Soit {formatEuros(avantage)} de moins que {quantite} Custom à l&apos;unité. </>}
              {suivant?.unitaire && (
                <>
                  À partir de {suivant.min}, l&apos;unité passe à {formatEuros(suivant.unitaire)}.
                </>
              )}
            </p>
          </div>
        )}
        {c.type === "devis" && (
          <div>
            <p className="text-sm text-[#0a1a3c]/70">{quantite} barils</p>
            <p className="mt-1 font-bebas-neue text-6xl leading-none">Sur devis</p>
            <p className="mt-3 text-sm text-[#0a1a3c]/75">
              À partir de 50 unités, le prix se construit avec vous.
            </p>
          </div>
        )}
        {c.type === "standard" && (
          <div>
            <p className="text-sm text-[#0a1a3c]/70">Moins de 5 unités : tarif boutique</p>
            <p className="mt-1 font-bebas-neue text-5xl leading-none tabular-nums">
              {formatEuros(chiffrerBoutique("custom", quantite))}
            </p>
            <p className="mt-3 text-sm text-[#0a1a3c]/75">
              En Custom ({formatEuros(PRIX_UNITAIRE.custom)} l&apos;unité), avec vos visuels. En Monochrome :{" "}
              {formatEuros(chiffrerBoutique("monochrome", quantite))}. Jusqu&apos;à {QUANTITE_MAX_BOUTIQUE} unités, la
              commande se passe en ligne.
            </p>
          </div>
        )}

        {c.type === "standard" ? (
          <Link
            href="/configurateur?offre=custom"
            className="bg-[#0a1a3c] hover:bg-orange-500 text-white text-center px-6 py-3.5 text-sm transition-colors"
          >
            Ouvrir le configurateur
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onDevis(quantite)}
            className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3.5 text-sm"
          >
            {c.type === "prix" ? `Demander la proposition pour ${quantite} barils` : "Demander ce devis"}
          </button>
        )}
      </div>
    </div>
  );
}

function Pas({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="w-12 h-12 border border-[#1e3a8a]/25 text-2xl leading-none hover:border-orange-500 hover:text-orange-500"
    >
      {children}
    </button>
  );
}
