"use client";

import { createContext, useCallback, useContext, useState } from "react";
import PacksEntreprise from "./PacksEntreprise";
import ChiffrageLibre from "./ChiffrageLibre";
import FormulaireDevis from "./FormulaireDevis";

/**
 * Les tuiles, en haut de page, et le formulaire, en bas, partagent la même
 * quantité. Le contexte laisse tout le reste de la page au serveur.
 */
const Quantite = createContext<{
  quantite: number | null;
  fixer: (q: number | null) => void;
  versDevis: (q: number) => void;
} | null>(null);

export function EspaceEntreprise({ children }: { children: React.ReactNode }) {
  const [quantite, fixer] = useState<number | null>(null);
  const versDevis = useCallback((q: number) => {
    fixer(q);
    document.getElementById("devis")?.scrollIntoView();
    document.getElementById("company")?.focus({ preventScroll: true });
  }, []);
  return <Quantite.Provider value={{ quantite, fixer, versDevis }}>{children}</Quantite.Provider>;
}

function useQuantite() {
  const c = useContext(Quantite);
  if (!c) throw new Error("EspaceEntreprise manquant");
  return c;
}

export function Packs() {
  const { quantite, fixer, versDevis } = useQuantite();
  return (
    <>
      <PacksEntreprise quantite={quantite} onChoisir={versDevis} />
      <ChiffrageLibre quantite={quantite ?? 12} onQuantite={fixer} onDevis={versDevis} />
    </>
  );
}

export function Devis() {
  const { quantite, fixer } = useQuantite();
  return <FormulaireDevis quantite={quantite} onQuantite={fixer} />;
}

export function BoutonImprimer({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      Imprimer cette page
    </button>
  );
}
