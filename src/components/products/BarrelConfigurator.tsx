"use client";

import { useEffect, useRef, useState } from "react";
import type { RalColor } from "@/lib/ral";
import {
  FINISHES,
  DEFAULT_TUNING,
  buildFinishAssets,
  renderMonochrome,
  type Finish,
  type FinishAssets,
} from "@/lib/barrel/render";

// ---------------------------------------------------------------------------
// Aperçu — canvas recoloré en direct (colonne gauche de la page produit)
// ---------------------------------------------------------------------------

export function BarrelPreview({
  color,
  finish,
  canvasRef,
}: {
  color: RalColor;
  finish: Finish;
  /** Exposé au parent pour produire la vignette envoyée au panier. */
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
}) {
  const localRef = useRef<HTMLCanvasElement>(null);
  const ref = canvasRef ?? localRef;
  const assetsRef = useRef<Partial<Record<Finish, FinishAssets>>>({});
  const [ready, setReady] = useState(false);

  // Construit les cartes de la finition demandée (puis précharge les autres
  // en tâche de fond, pour que le changement de finition soit instantané)
  useEffect(() => {
    let cancelled = false;

    const ensure = async (id: Finish) => {
      if (assetsRef.current[id]) return assetsRef.current[id]!;
      const f = FINISHES.find((x) => x.id === id)!;
      const assets = await buildFinishAssets(
        f.src,
        f.bgSrc,
        f.engine,
        f.specStrength,
        f.specBlur
      );
      assetsRef.current[id] = assets;
      return assets;
    };

    setReady(!!assetsRef.current[finish]);

    ensure(finish)
      .then(() => {
        if (cancelled) return;
        setReady(true);
        // Préchauffage des finitions restantes, une fois l'aperçu affiché
        const idle =
          typeof window !== "undefined" && "requestIdleCallback" in window
            ? window.requestIdleCallback
            : (cb: () => void) => setTimeout(cb, 400);
        idle(() => {
          for (const f of FINISHES) {
            if (!cancelled && f.id !== finish) void ensure(f.id).catch(() => {});
          }
        });
      })
      .catch(() => {
        /* asset manquant : l'aperçu reste sur son état de chargement */
      });

    return () => {
      cancelled = true;
    };
  }, [finish]);

  // Rendu à chaque changement de couleur / finition
  useEffect(() => {
    const canvas = ref.current;
    const assets = assetsRef.current[finish];
    if (!canvas || !assets || !ready) return;
    renderMonochrome(canvas, assets, color.hex, DEFAULT_TUNING);
  }, [color, finish, ready, ref]);

  return (
    <div className="relative aspect-square bg-[#f5f0ea] rounded-2xl overflow-hidden">
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm text-gray-400 font-space-grotesk animate-pulse">
            Préparation de l&apos;aperçu…
          </span>
        </div>
      )}
      <canvas
        ref={ref}
        className={`w-full h-full object-contain transition-opacity duration-300 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] tracking-wide text-gray-400 font-space-grotesk">
        Aperçu indicatif — la teinte réelle suit la référence RAL
      </span>
    </div>
  );
}
