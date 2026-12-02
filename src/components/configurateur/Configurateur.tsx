"use client";

import { useRef, useState } from "react";
import BarreAction from "./BarreAction";
import Cadre, { type Capture, type PoigneeCadre } from "./Cadre";
import EtapeCouleur from "./EtapeCouleur";
import EtapeFinition from "./EtapeFinition";
import EtapeOffre from "./EtapeOffre";
import EtapeQuantite from "./EtapeQuantite";
import EtapeVisuels from "./EtapeVisuels";
import Recapitulatif from "./Recapitulatif";
import { useConfigurateur } from "./useConfigurateur";

/** Page /configurateur : la scène plein cadre, le panneau de choix à côté. */
export default function Configurateur() {
  const c = useConfigurateur();
  const cadre = useRef<PoigneeCadre>(null);
  const [recap, setRecap] = useState(false);
  const [apercu, setApercu] = useState<Capture | null>(null);

  const verifier = () => {
    setApercu(cadre.current?.capturer() ?? null);
    setRecap(true);
  };

  const custom = c.etat.offre === "custom";

  return (
    <>
      {/* Scène et barre collantes : l'élément qui reçoit le focus ne doit pas se cacher dessous */}
      <style>{`@media(min-height:500px){html{scroll-padding:5rem 0 7rem}}@media(min-height:500px) and (max-width:1023px){html{scroll-padding-top:calc(46svh + 5rem)}}`}</style>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_30rem] bg-white">
        {/* Fenêtre basse (paysage, zoom 400 %) : rien de collant, tout défile */}
        <div className="relative [@media(min-height:500px)]:sticky top-16 z-20 lg:z-0 h-[max(46svh,15rem)] lg:h-[max(calc(100svh-4.0625rem),30rem)]">
          <Cadre ref={cadre} c={c} className="w-full h-full" />
        </div>

        <div className="relative z-10 bg-white">
          <div className="px-5 lg:px-9 pt-7 lg:pt-9 pb-10">
            <header className="mb-8">
              <p className="text-orange-700 text-xs tracking-[0.25em] font-space-grotesk font-medium">
                +&nbsp;&nbsp;LE CONFIGURATEUR
              </p>
              <h1 className="mt-3 font-bebas-neue uppercase text-5xl lg:text-6xl leading-[0.92] text-gray-900">
                Composez votre baril
              </h1>
              <p className="mt-3 text-[15px] leading-relaxed text-gray-700 font-space-grotesk font-normal">
                Un fût acier de 200 litres, thermolaqué à la commande dans la teinte que vous choisissez.
              </p>
            </header>

            {c.reprise && (
              <p className="mb-8 flex items-center justify-between gap-4 rounded-xl bg-[#f5f0ea] px-4 py-3 text-sm text-gray-800 font-space-grotesk font-normal anim-enter">
                Votre composition vous attendait, telle que vous l&apos;aviez laissée.
                <button type="button" onClick={c.fermerReprise} className="min-h-11 px-2 font-medium underline underline-offset-4">
                  Fermer
                </button>
              </p>
            )}

            <div className="font-normal">
              <EtapeOffre c={c} numero={1} />
              <EtapeCouleur c={c} numero={2} />
              <EtapeFinition c={c} numero={3} />
              {custom && <EtapeVisuels c={c} numero={4} />}
              <EtapeQuantite c={c} numero={custom ? 5 : 4} />
            </div>
          </div>

          <BarreAction
            c={c}
            onVerifier={verifier}
            className="relative [@media(min-height:500px)]:sticky bottom-0 z-30 px-5 lg:px-9 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          />
        </div>
      </div>
      <Recapitulatif c={c} ouvert={recap} apercu={apercu} onFermer={() => setRecap(false)} />
    </>
  );
}
