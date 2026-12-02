"use client";

import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { BarrelPreview } from "@/components/products/BarrelConfigurator";
import { FINITION_INFO, ZONE_IDS } from "@/lib/offre/produit";
import type { VueId } from "./geometrie";
import PlanBandes from "./PlanBandes";
import type { PoigneeScene, VisuelScene } from "./Scene3D";
import type { Configurateur } from "./useConfigurateur";
import { largeurQuiTient } from "./visuels";

const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false });

type Etape = "chargement" | "prete" | "repli";
type Motif = "webgl" | "modele" | "contexte";

const MOTIFS: Record<Motif, string> = {
  webgl: "La vue 3D n'est pas disponible sur cet appareil. L'aperçu photo la remplace : tout le reste fonctionne.",
  modele: "Le modèle 3D n'a pas pu se charger. L'aperçu photo le remplace.",
  contexte: "La vue 3D s'est interrompue. L'aperçu photo la remplace.",
};

function webglDisponible(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class Garde extends Component<{ onErreur(): void; children: ReactNode }, { tombee: boolean }> {
  state = { tombee: false };
  static getDerivedStateFromError() {
    return { tombee: true };
  }
  componentDidCatch() {
    this.props.onErreur();
  }
  render() {
    return this.state.tombee ? null : this.props.children;
  }
}

const reduit = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Visuels à montrer : ceux du client en Custom, ceux de la création en Signature. */
export function useVisuels(c: Configurateur): VisuelScene[] {
  const { offre, visuels, fichiers } = c.etat;
  const modele = offre === "signature" ? c.modele : null;
  const [creation, setCreation] = useState<VisuelScene[]>([]);

  // Une création Signature ne donne que des chemins : on lit le format des images.
  useEffect(() => {
    if (!modele) return setCreation([]);
    let annule = false;
    Promise.all(
      ZONE_IDS.filter((z) => modele.visuels[z]).map(async (zone): Promise<VisuelScene | null> => {
        const img = new Image();
        img.src = modele.visuels[zone]!;
        try {
          await img.decode();
        } catch {
          return null;
        }
        const ratio = img.naturalHeight / img.naturalWidth;
        return { url: img.src, ratio, pose: { zone, x: 0, y: 0, rotation: 0, largeur: largeurQuiTient(zone, ratio, 0) } };
      })
    ).then((r) => !annule && setCreation(r.filter((v) => v !== null)));
    return () => {
      annule = true;
    };
  }, [modele]);

  return useMemo(() => {
    if (offre === "signature") return creation;
    if (offre !== "custom") return [];
    return visuels.flatMap((v) => {
      const f = fichiers.find((x) => x.id === v.fichierId);
      return f ? [{ pose: v, ratio: f.hauteurPx / f.largeurPx, url: f.url }] : [];
    });
  }, [offre, visuels, fichiers, creation]);
}

export interface Capture {
  /** Relecture : face et dos s'il y a des visuels. */
  image: string | null;
  /** Panier et commande : la face seule, au carré. */
  panier: string | null;
  plan: boolean;
}

export interface PoigneeCadre {
  aller(vue: VueId): void;
  /** `plan` : image sans les visuels, à accompagner du plan des bandes. */
  capturer(): Capture;
}

const VUES: { id: VueId; nom: string; aria: string }[] = [
  { id: "face", nom: "Face", aria: "Voir de face" },
  { id: "dos", nom: "Dos", aria: "Voir de dos" },
  { id: "dessus", nom: "Dessus", aria: "Voir de dessus" },
  { id: "haute", nom: "Haut", aria: "Voir la bande haute" },
  { id: "milieu", nom: "Centre", aria: "Voir la bande centrale" },
  { id: "basse", nom: "Bas", aria: "Voir la bande basse" },
];

export default function Cadre({
  ref,
  c,
  className = "",
  onVue,
}: {
  ref?: Ref<PoigneeCadre>;
  c: Configurateur;
  className?: string;
  onVue?: (vue: VueId) => void;
}) {
  const scene = useRef<PoigneeScene>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const toile2d = useRef<HTMLCanvasElement>(null);
  const [etape, setEtape] = useState<Etape>("chargement");
  const [motif, setMotif] = useState<Motif>("webgl");
  const [monter, setMonter] = useState(false);
  const [essai, setEssai] = useState(0);
  const [mouvementReduit, setMouvementReduit] = useState(false);
  const [vue, setVue] = useState<VueId | null>(null);
  const [manipule, setManipule] = useState(false);

  useEffect(() => {
    setMouvementReduit(reduit());
    if (webglDisponible()) setMonter(true);
    else {
      setMotif("webgl");
      setEtape("repli");
    }
  }, [essai]);

  const echec = useCallback((m: "modele" | "contexte") => {
    setMotif(m);
    setMonter(false);
    setEtape("repli");
  }, []);

  // Un réseau lent ne doit pas laisser le client devant une silhouette.
  useEffect(() => {
    if (!monter || etape !== "chargement") return;
    const id = setTimeout(() => echec("modele"), 25000);
    return () => clearTimeout(id);
  }, [monter, etape, echec]);

  const visuels = useVisuels(c);

  const choisirVue = useCallback(
    (v: VueId) => {
      setVue(v);
      scene.current?.aller(v);
      onVue?.(v);
    },
    [onVue]
  );

  // La bande en cours d'édition appelle la caméra
  useEffect(() => {
    if (c.zoneActive && etape === "prete") {
      setVue(c.zoneActive);
      scene.current?.aller(c.zoneActive);
    }
  }, [c.zoneActive, etape]);

  useImperativeHandle(
    ref,
    () => ({
      aller: choisirVue,
      capturer() {
        const vues: VueId[] = visuels.length ? ["face", "dos"] : ["accueil"];
        const rendu = etape === "prete" ? scene.current?.capturer(vues) : null;
        if (rendu) return { image: rendu.relecture, panier: rendu.panier, plan: false };
        const photo = capturer2d(toile2d.current);
        return { image: photo, panier: photo, plan: visuels.length > 0 };
      },
    }),
    [choisirVue, visuels, etape]
  );

  const clavier = (e: React.KeyboardEvent) => {
    if (etape !== "prete" || e.target !== e.currentTarget) return;
    const s = scene.current;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => s?.tourner(-0.35),
      ArrowRight: () => s?.tourner(0.35),
      "+": () => s?.zoomer(0.85),
      "-": () => s?.zoomer(1.18),
      Home: () => choisirVue("accueil"),
    };
    const a = actions[e.key];
    if (a) {
      e.preventDefault();
      setManipule(true);
      a();
    }
  };

  const outil =
    "grid place-items-center w-10 h-10 @xl:w-11 @xl:h-11 rounded-full bg-white/85 backdrop-blur text-gray-800 hover:bg-white hover:text-orange-700 shadow-[0_1px_2px_rgba(0,0,0,.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900";

  return (
    <div className={`@container relative isolate overflow-hidden bg-[#f5f0ea] font-space-grotesk ${className}`}>
      {/* Fond de studio : une nappe de lumière derrière le baril, le sol plus dense */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 55% at 56% 38%, rgba(255,255,255,.95), rgba(255,255,255,0) 72%), linear-gradient(to bottom, rgba(0,0,0,0) 62%, rgba(94,70,44,.07) 100%)",
        }}
      />
      {/* Le code de la teinte, gravé dans le mur du studio */}
      <p
        aria-hidden
        className="absolute inset-x-0 top-[6%] text-center font-bebas-neue leading-none tracking-tight text-[#3d2a17]/[.055] select-none whitespace-nowrap"
        style={{ fontSize: "clamp(9rem, 38cqw, 34rem)" }}
      >
        {c.ral.code.slice(4)}
      </p>

      {etape !== "repli" && (
        <div
          ref={cadre}
          tabIndex={0}
          role="application"
          aria-label={`Baril en 3D, ${c.ral.code} ${c.ral.name}, finition ${FINITION_INFO[c.etat.finition].label.toLowerCase()}. Flèches gauche et droite pour tourner, plus et moins pour zoomer, Origine pour réinitialiser.`}
          onKeyDown={clavier}
          onPointerDown={() => {
            setManipule(true);
            setVue(null);
            cadre.current?.focus({ preventScroll: true });
          }}
          className="absolute inset-0 outline-none focus-visible:shadow-[inset_0_0_0_2px_#111827] cursor-grab active:cursor-grabbing"
        >
          {monter && (
            <Garde key={essai} onErreur={() => echec("contexte")}>
              <div
                className={`absolute inset-0 transition-opacity duration-500 ease-[var(--ease-machined)] ${
                  etape === "prete" ? "opacity-100" : "opacity-0"
                }`}
              >
                <Scene3D
                  ref={scene}
                  hex={c.ral.hex}
                  finition={c.etat.finition}
                  visuels={visuels}
                  zoneActive={c.zoneActive}
                  mouvementReduit={mouvementReduit}
                  moletteLibre={() => !!cadre.current?.contains(document.activeElement)}
                  onPret={() => setEtape("prete")}
                  onEchec={echec}
                  onDeplacer={(z, x, y) => c.modifierVisuel(z, { x, y })}
                  onChoisirZone={c.setZoneActive}
                  onVisuelIllisible={c.visuelIllisible}
                />
              </div>
            </Garde>
          )}
        </div>
      )}

      {etape === "chargement" && <Silhouette hex={c.ral.hex} />}

      {etape === "repli" && (
        <div className="absolute inset-0 flex flex-col">
          <div className="flex-1 min-h-0 flex items-center justify-center gap-4 p-4 lg:p-10">
            {/* La photo a son propre fond gris : on l'estompe dans celui du studio */}
            <div
              className="min-w-0 flex-1 max-w-[46rem] aspect-square [&>div]:h-full [&>div]:bg-transparent [&>div>span]:hidden"
              style={{ maskImage: FONDU, WebkitMaskImage: FONDU }}
            >
              <BarrelPreview color={c.ral} finish={c.etat.finition} canvasRef={toile2d} />
            </div>
            {c.etat.offre === "custom" && (
              <PlanBandes
                hex={c.ral.hex}
                visuels={visuels}
                zoneActive={c.zoneActive}
                onDeplacer={(z, x, y) => c.modifierVisuel(z, { x, y })}
                onChoisirZone={c.setZoneActive}
                onVisuelIllisible={c.visuelIllisible}
                className="min-w-0 flex-1 max-w-[30rem] max-h-full"
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-3 px-4 lg:px-10 py-3 bg-white/80 text-xs text-gray-700">
            <p role="status">{MOTIFS[motif]}</p>
            <button
              type="button"
              onClick={() => {
                setEtape("chargement");
                setEssai((n) => n + 1);
              }}
              className="shrink-0 min-h-11 px-3 font-medium underline underline-offset-4 hover:text-orange-700"
            >
              Réessayer la 3D
            </button>
          </div>
        </div>
      )}

      {/* Cartel : ce qu'on regarde, comme au pied d'une œuvre */}
      {/* Étroit : une seule ligne, dans la marge que la caméra laisse libre en haut */}
      <div className="pointer-events-none absolute left-4 right-16 top-3.5 @xl:right-auto @3xl:left-10 @3xl:top-8">
        <p className="text-[11px] tracking-[0.16em] uppercase text-gray-700 font-medium truncate @xl:whitespace-normal">
          {c.ral.code} · {FINITION_INFO[c.etat.finition].label}
          <span className="@xl:hidden normal-case tracking-normal text-gray-900"> · {c.ral.name}</span>
        </p>
        <p className="hidden @xl:block font-bebas-neue uppercase text-3xl @3xl:text-5xl leading-[0.95] text-gray-900 mt-1 max-w-[9rem] @3xl:max-w-none">
          {c.ral.name}
        </p>
      </div>

      {etape === "prete" && (
        <>
          <div className="absolute right-3 top-3 @3xl:right-8 @3xl:top-8 flex flex-col gap-1.5 @xl:gap-2">
            <button type="button" className={outil} aria-label="Agrandir" onClick={() => scene.current?.zoomer(0.82)}>
              <Trait d="M12 6v12M6 12h12" />
            </button>
            <button type="button" className={outil} aria-label="Réduire" onClick={() => scene.current?.zoomer(1.22)}>
              <Trait d="M6 12h12" />
            </button>
            <button type="button" className={outil} aria-label="Réinitialiser la vue" onClick={() => choisirVue("accueil")}>
              <Trait d="M5.5 9.5A7 7 0 1 1 5 13M5 5v4.5h4.5" />
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-2 @3xl:bottom-6 flex flex-col items-center gap-2">
            <p
              aria-hidden
              className={`pointer-events-none hidden @xl:block text-xs text-gray-600 transition-opacity duration-300 ${
                manipule && !c.zoneActive ? "opacity-0" : ""
              }`}
            >
              {c.zoneActive && visuels.length
                ? "Glissez le visuel sur le baril pour le placer"
                : "Faites glisser pour tourner autour"}
            </p>
            <div
              role="group"
              aria-label="Points de vue"
              className="max-w-[calc(100%-1.5rem)] overflow-x-auto [scrollbar-width:none] flex gap-0 @md:gap-0.5 rounded-full bg-white/85 backdrop-blur p-1 shadow-[0_1px_2px_rgba(0,0,0,.08)]"
            >
              {VUES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-label={v.aria}
                  aria-pressed={vue === v.id}
                  onClick={() => choisirVue(v.id)}
                  className={`h-9 @3xl:h-10 px-2.5 @md:px-3 @3xl:px-4 rounded-full text-[13px] font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-gray-900 ${
                    vue === v.id ? "bg-gray-900 text-white" : "text-gray-700 hover:text-gray-900 hover:bg-black/5"
                  }`}
                >
                  {v.nom}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Trait({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Chargement : la silhouette aux vraies proportions, déjà dans la teinte choisie. */
function Silhouette({ hex }: { hex: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none" role="status">
      <div className="anim-shimmer h-[62%] aspect-[590/910]" style={{ WebkitMaskImage: MASQUE, maskImage: MASQUE, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }}>
        <div className="w-full h-full opacity-80 transition-colors" style={{ backgroundColor: hex }} />
      </div>
      <p className="mt-6 text-xs text-gray-600">Préparation du baril…</p>
    </div>
  );
}

const MASQUE = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 910" preserveAspectRatio="none"><path d="M0 4h590v14l-6 6v262c0 14 5 10 5 30s-5 16-5 30v232c0 14 4 10 4 28s-4 14-4 28v252l4 6v10q-293 24-586 0v-10l4-6V634c0-14-4-10-4-28s4-14 4-28V346c0-14-5-10-5-30s5-16 5-30V24l-6-6z"/></svg>'
)}")`;

const FONDU = "radial-gradient(closest-side, #000 62%, transparent 98%)";

/** Vignette depuis l'aperçu photo, quand la 3D n'est pas là. */
function capturer2d(source: HTMLCanvasElement | null): string | null {
  if (!source?.width) return null;
  const k = Math.min(1, 640 / Math.max(source.width, source.height));
  const c = document.createElement("canvas");
  c.width = Math.round(source.width * k);
  c.height = Math.round(source.height * k);
  const x = c.getContext("2d");
  if (!x) return null;
  x.fillStyle = "#f5f0ea";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(source, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.8);
  return url.length <= 400 * 1024 ? url : null;
}
