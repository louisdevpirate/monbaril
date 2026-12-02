"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/hooks/useCart";
import { FINITION_INFO, ZONES, ZONE_IDS } from "@/lib/offre/produit";
import { MENTION_TVA, OFFRE_LABEL, QUANTITE_MAX_BOUTIQUE, chiffrerBoutique, formatEuros } from "@/lib/offre/tarif";
import { ConfigurationRefusee, creerConfiguration } from "./api";
import { useVisuels, type Capture } from "./Cadre";
import { FOCUS } from "./interface";
import PlanBandes from "./PlanBandes";
import type { Configurateur } from "./useConfigurateur";
import { dimensions, emplacement, qualite } from "./visuels";

/** Enregistre la configuration puis la met au panier. Partagé avec les outils WebMCP. */
export function useAjoutPanier(c: Configurateur) {
  const { addToCart } = useCart();
  return async (apercu: string | null) => {
    const cree = await creerConfiguration(c.configuration, c.etat.fichiers, apercu);
    // Le serveur fait foi sur le prix et le libellé.
    const ok = await addToCart({
      id: `cfg::${cree.id}`,
      configurationId: cree.id,
      offre: c.etat.offre,
      name: `Baril ${OFFRE_LABEL[c.etat.offre]}`,
      options: cree.libelle,
      image: cree.apercuUrl ?? apercu ?? "/images/og-default.jpg",
      price: cree.prixUnitaire / 100,
      quantity: c.etat.quantite,
    });
    if (!ok) {
      throw new Error(
        `Le panier n'a pas pu être mis à jour : ${QUANTITE_MAX_BOUTIQUE} barils maximum par commande. Au-delà, demandez l'offre Entreprise.`
      );
    }
    c.oublierBrouillon();
    return cree;
  };
}

export default function Recapitulatif({
  c,
  ouvert,
  apercu,
  onFermer,
}: {
  c: Configurateur;
  ouvert: boolean;
  apercu: Capture | null;
  onFermer: () => void;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const contenu = useRef<HTMLDivElement>(null);
  const aPlat = useVisuels(c);
  const ajouter = useAjoutPanier(c);
  const [phase, setPhase] = useState<"relecture" | "envoi" | "ajoute">("relecture");
  const appelant = useRef<HTMLElement | null>(null);
  const panier = useRef<HTMLAnchorElement>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);

  useEffect(() => {
    const d = dialogue.current;
    if (!d) return;
    if (ouvert && !d.open) {
      setPhase("relecture");
      setErreurs([]);
      appelant.current = document.activeElement as HTMLElement | null;
      d.showModal();
      // Le focus initial tombe sur « Fermer » : on veut d'abord montrer l'aperçu
      contenu.current?.scrollTo(0, 0);
    } else if (!ouvert && d.open) d.close();
  }, [ouvert]);

  const { offre, quantite, finition } = c.etat;
  const visuels = ZONE_IDS.flatMap((z) => c.configuration.visuels.filter((v) => v.zone === z));

  const valider = async () => {
    if (phase === "envoi") return;
    setPhase("envoi");
    setErreurs([]);
    try {
      await ajouter(apercu?.panier ?? apercu?.image ?? null);
      setPhase("ajoute");
      // Le bouton « Ajouter » disparaît : le focus va à la suite logique
      requestAnimationFrame(() => panier.current?.focus());
    } catch (e) {
      setPhase("relecture");
      setErreurs(
        e instanceof ConfigurationRefusee
          ? e.erreurs.map((x) => x.message)
          : [e instanceof Error ? e.message : "Une erreur est survenue."]
      );
    }
  };

  const ligne = "grid grid-cols-[7rem_1fr] gap-4 py-3 text-sm";

  return (
    <dialog
      ref={dialogue}
      aria-labelledby="titre-recap"
      onClose={() => {
        onFermer();
        // Retour au bouton qui a ouvert la relecture
        appelant.current?.focus({ preventScroll: true });
      }}
      onClick={(e) => e.target === e.currentTarget && phase !== "envoi" && dialogue.current?.close()}
      className="m-auto w-[min(64rem,100vw)] max-w-none max-h-[100svh] lg:max-h-[92svh] h-[100svh] sm:h-auto overflow-hidden sm:rounded-2xl bg-white p-0 font-space-grotesk font-normal text-gray-900 backdrop:bg-black/55"
    >
      <div ref={contenu} className="grid grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[1fr_1.05fr] max-h-[100svh] lg:max-h-[92svh] h-full overflow-y-auto">
        <div className="bg-[#f5f0ea] flex items-center justify-center overflow-hidden min-h-72 lg:min-h-[34rem]">
          {apercu?.plan && (
            <PlanBandes hex={c.ral.hex} visuels={aPlat} className="w-1/2 max-h-[30rem] p-4" />
          )}
          {apercu?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={apercu.image}
              alt={`Aperçu de votre baril ${c.ral.code} ${FINITION_INFO[finition].label}${visuels.length ? ", face et dos" : ""}`}
              className={`${apercu.plan ? "w-1/2" : "w-full"} max-h-72 lg:max-h-none object-contain`}
            />
          ) : (
            <span className="w-40 h-60 rounded-xl border border-black/10" style={{ backgroundColor: c.ral.hex }} />
          )}
        </div>

        <div className="p-6 lg:p-9 flex flex-col">
          {phase === "ajoute" ? (
            <div className="my-auto py-6 anim-enter" role="status">
              <p className="text-orange-700 text-xs tracking-[0.2em] font-medium">+&nbsp;&nbsp;C&apos;EST NOTÉ</p>
              <h2 id="titre-recap" className="mt-3 font-bebas-neue uppercase text-5xl leading-[0.92]">
                Dans votre panier
              </h2>
              <p className="mt-4 text-gray-700 leading-relaxed">
                {quantite > 1 ? `${quantite} barils` : "Votre baril"} {OFFRE_LABEL[offre]}, {c.ral.code} {c.ral.name},{" "}
                {FINITION_INFO[finition].label.toLowerCase()}.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link ref={panier} href="/cart" className={`rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold px-7 py-4 ${FOCUS}`}>
                  Voir mon panier
                </Link>
                <button type="button" onClick={() => dialogue.current?.close()} className={`rounded-xl border border-gray-300 hover:border-gray-900 font-semibold px-7 py-4 ${FOCUS}`}>
                  Continuer
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <h2 id="titre-recap" className="font-bebas-neue uppercase text-4xl lg:text-5xl leading-[0.92]">
                  Vérifiez votre baril
                </h2>
                <button type="button" aria-label="Fermer" onClick={() => dialogue.current?.close()} className={`-mr-2 -mt-2 w-11 h-11 grid place-items-center text-2xl text-gray-600 hover:text-gray-900 ${FOCUS}`}>
                  ×
                </button>
              </div>

              <dl className="mt-5 divide-y divide-gray-200 border-y border-gray-200">
                <div className={ligne}>
                  <dt className="text-gray-600">Offre</dt>
                  <dd className="font-medium">
                    {OFFRE_LABEL[offre]}
                    {c.modele && `, ${c.modele.titre}`}
                  </dd>
                </div>
                <div className={ligne}>
                  <dt className="text-gray-600">Couleur</dt>
                  <dd className="font-medium flex items-center gap-2">
                    <span aria-hidden className="w-5 h-5 rounded-full border border-black/15" style={{ backgroundColor: c.ral.hex }} />
                    {c.ral.code} {c.ral.name}
                  </dd>
                </div>
                <div className={ligne}>
                  <dt className="text-gray-600">Finition</dt>
                  <dd className="font-medium">{FINITION_INFO[finition].label}</dd>
                </div>
                {visuels.map((v) => {
                  const f = c.fichierDe(v);
                  if (!f) return null;
                  const q = qualite(f.largeurPx, v.largeur);
                  return (
                    <div className={ligne} key={v.zone}>
                      <dt className="text-gray-600">{ZONES[v.zone].label}</dt>
                      <dd>
                        <span className="font-medium">{dimensions(v.largeur, f.hauteurPx / f.largeurPx)}</span>, {emplacement(v)}
                        <span className={`block text-[13px] ${q.niveau === "nette" ? "text-gray-600" : "text-amber-800"}`}>
                          {f.nom}, {q.titre.toLowerCase()}
                        </span>
                      </dd>
                    </div>
                  );
                })}
                <div className={ligne}>
                  <dt className="text-gray-600">Quantité</dt>
                  <dd className="font-medium">
                    {quantite} × {formatEuros(c.prixUnitaire)}
                  </dd>
                </div>
              </dl>

              {c.verdict.avertissements.length > 0 && (
                <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-snug text-amber-950">
                  Un visuel sera un peu doux à cette taille. Nous vous enverrons un bon à tirer avant fabrication.
                </p>
              )}
              {erreurs.length > 0 && (
                <ul role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 space-y-1">
                  {erreurs.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}

              <p className="mt-4 text-xs leading-relaxed text-gray-600">
                {apercu?.plan ? "L'image est un aperçu, accompagné du plan des bandes ; la teinte" : "L'image est un rendu 3D, la teinte"} à l&apos;écran peut différer de la teinte réelle. Thermolaqué à la
                commande, dans la référence {c.ral.code}.
              </p>

              <div className="mt-auto pt-6">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs text-gray-600">{MENTION_TVA}</span>
                  <span className="font-bebas-neue text-4xl leading-none">{formatEuros(chiffrerBoutique(offre, quantite))}</span>
                </div>
                <button
                  type="button"
                  onClick={valider}
                  disabled={phase === "envoi"}
                  className={`mt-4 w-full rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold py-4 disabled:opacity-70 disabled:cursor-wait ${FOCUS}`}
                >
                  {phase === "envoi" ? "Enregistrement…" : "Ajouter au panier"}
                </button>
                <button type="button" onClick={() => dialogue.current?.close()} disabled={phase === "envoi"} className={`mt-1 w-full min-h-11 text-sm font-medium text-gray-700 hover:text-gray-900 ${FOCUS}`}>
                  Modifier
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
