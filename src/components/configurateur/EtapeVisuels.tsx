"use client";

import { useRef } from "react";
import { ZONES, ZONE_IDS, hauteurZone, type ZoneId } from "@/lib/offre/produit";
import { CASE_DROITS, Curseur, ERREUR_COMMANDE, Etape, FOCUS } from "./interface";
import type { Configurateur } from "./useConfigurateur";
import { TYPES_ACCEPTES, bornesTaille, course, dimensions, mm, qualite } from "./visuels";

const NIVEAU = {
  nette: "bg-emerald-50 text-emerald-900 border-emerald-200",
  moyenne: "bg-amber-50 text-amber-950 border-amber-300",
  insuffisante: "bg-red-50 text-red-900 border-red-300",
} as const;

/** Ordre de haut en bas, comme sur le fût. */
const ORDRE: ZoneId[] = [...ZONE_IDS];

export default function EtapeVisuels({ c, numero }: { c: Configurateur; numero: number }) {
  const champ = useRef<HTMLInputElement>(null);
  const cible = useRef<ZoneId>("milieu");
  const zone = c.zoneActive ?? "milieu";
  const visuel = c.etat.visuels.find((v) => v.zone === zone);
  const fichier = visuel && c.fichierDe(visuel);
  const envoi = c.envois[zone];

  const ouvrir = (z: ZoneId) => {
    cible.current = z;
    champ.current?.click();
  };

  return (
    <Etape
      numero={numero}
      titre="Vos visuels"
      id="etape-visuels"
      valeur={c.etat.visuels.length ? `${c.etat.visuels.length} sur 3 bandes` : undefined}
    >
      <p className="text-sm leading-relaxed text-gray-700 mb-4">
        Trois bandes lisses, entre les nervures. Un visuel par bande : choisissez-en une, importez votre image, puis
        placez-la directement sur le baril.
      </p>

      <input
        ref={champ}
        type="file"
        accept={TYPES_ACCEPTES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label={`Image pour la ${ZONES[zone].label.toLowerCase()} (PNG, JPEG ou WebP, 4 Mo maximum)`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void c.importer(cible.current, f);
        }}
      />

      {/* Le fût, découpé en trois : on clique la bande qu'on veut */}
      <div role="group" aria-label="Bande à personnaliser" className="rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-200 bg-white">
        {ORDRE.map((z) => {
          const v = c.etat.visuels.find((x) => x.zone === z);
          const f = v && c.fichierDe(v);
          const active = zone === z && c.zoneActive !== null;
          return (
            <button
              key={z}
              type="button"
              aria-pressed={active}
              onClick={() => c.setZoneActive(z)}
              className={`w-full flex items-center gap-4 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-900 ${
                active ? "bg-gray-900 text-white" : "hover:bg-gray-50 text-gray-900"
              }`}
            >
              <span
                className="w-16 h-11 rounded-md grid place-items-center overflow-hidden border border-black/10 shrink-0"
                style={{ backgroundColor: c.ral.hex }}
              >
                {f && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.url} alt="" className="max-w-full max-h-full object-contain p-0.5" />
                )}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium">{ZONES[z].label}</span>
                <span className={`block text-xs truncate ${active ? "text-white/75" : "text-gray-600"}`}>
                  {f && v
                    ? `${f.nom}, ${dimensions(v.largeur, f.hauteurPx / f.largeurPx)}`
                    : `Jusqu'à ${ZONES[z].largeur} × ${hauteurZone(z)} mm`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4" aria-live="polite">
        {envoi?.etat === "erreur" && (
          <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
            {envoi.message}
          </p>
        )}
        {envoi?.etat === "envoi" && (
          <p className="anim-shimmer mb-3 rounded-lg bg-gray-100 px-4 py-3 text-sm text-gray-800">
            Import de {envoi.nom}…
          </p>
        )}
      </div>

      {!visuel || !fichier ? (
        <button
          type="button"
          disabled={envoi?.etat === "envoi"}
          onClick={() => ouvrir(zone)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) void c.importer(zone, f);
          }}
          className={`w-full rounded-xl border-2 border-dashed border-gray-300 hover:border-orange-600 px-4 py-7 text-center disabled:opacity-50 ${FOCUS}`}
        >
          <span className="block text-sm font-semibold text-gray-900">
            Importer une image pour la {ZONES[zone].label.toLowerCase()}
          </span>
          <span className="block mt-1 text-xs text-gray-600">PNG, JPEG ou WebP, 4 Mo maximum</span>
        </button>
      ) : (
        <Reglages c={c} zone={zone} onRemplacer={() => ouvrir(zone)} />
      )}

      {c.etat.visuels.length > 0 && (
        <label className={`mt-6 flex gap-3 cursor-pointer text-sm leading-relaxed text-gray-800`}>
          <input
            type="checkbox"
            id={CASE_DROITS}
            aria-describedby={c.verdict.erreurs.some((e) => e.code === "droits") ? ERREUR_COMMANDE : undefined}
            aria-invalid={c.verdict.erreurs.some((e) => e.code === "droits") || undefined}
            checked={c.etat.droits}
            onChange={(e) => c.declarerDroits(e.target.checked)}
            className={`mt-0.5 w-5 h-5 shrink-0 accent-gray-900 ${FOCUS}`}
          />
          <span>
            Je détiens les droits nécessaires sur ces visuels (image, logo, photographie) et j&apos;autorise leur
            reproduction sur mon baril.
          </span>
        </label>
      )}
    </Etape>
  );
}

function Reglages({ c, zone, onRemplacer }: { c: Configurateur; zone: ZoneId; onRemplacer: () => void }) {
  const v = c.etat.visuels.find((x) => x.zone === zone)!;
  const f = c.fichierDe(v)!;
  const ratio = f.hauteurPx / f.largeurPx;
  const taille = bornesTaille(zone, f, v.rotation);
  const jeu = course(v, ratio);
  const q = qualite(f.largeurPx, v.largeur);
  const action = `min-h-11 px-3 rounded-lg text-sm font-medium ${FOCUS}`;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <Curseur
        label="Taille"
        valeur={v.largeur}
        min={taille.min}
        max={Math.floor(taille.max * 10) / 10}
        pas={0.5}
        affichage={mm(v.largeur)}
        onChange={(largeur) => c.modifierVisuel(zone, { largeur })}
      />
      <Curseur
        label="Horizontal"
        valeur={v.x}
        min={-jeu.x}
        max={jeu.x}
        pas={0.5}
        affichage={mm(v.x)}
        onChange={(x) => c.modifierVisuel(zone, { x })}
      />
      <Curseur
        label="Vertical"
        valeur={v.y}
        min={-jeu.y}
        max={jeu.y}
        pas={0.5}
        affichage={mm(v.y)}
        onChange={(y) => c.modifierVisuel(zone, { y })}
      />
      <Curseur
        label="Rotation"
        valeur={v.rotation}
        min={-180}
        max={180}
        affichage={`${Math.round(v.rotation)}°`}
        onChange={(rotation) => c.modifierVisuel(zone, { rotation })}
      />

      <p className="mt-1 text-xs text-gray-600">
        {taille.limite === "definition"
          ? "La taille maximale est fixée par la définition de votre image. Un fichier plus grand permettrait d'aller plus loin."
          : `Posé à ${dimensions(v.largeur, ratio)}, dans une bande de ${ZONES[zone].largeur} × ${hauteurZone(zone)} mm.`}
      </p>

      <div role="status" className={`mt-4 rounded-lg border px-4 py-3 text-sm ${NIVEAU[q.niveau]}`}>
        <p className="font-semibold">
          {q.titre} <span className="font-normal opacity-75">({q.ppp} ppp)</span>
        </p>
        <p className="mt-0.5 text-[13px] leading-snug">{q.detail}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1 -mx-1">
        <button type="button" className={`${action} text-gray-900 hover:bg-gray-100`} onClick={() => c.modifierVisuel(zone, { x: 0, y: 0 })}>
          Centrer
        </button>
        <button type="button" className={`${action} text-gray-900 hover:bg-gray-100`} onClick={() => c.modifierVisuel(zone, { rotation: 0 })}>
          Redresser
        </button>
        <button type="button" className={`${action} text-gray-900 hover:bg-gray-100`} onClick={onRemplacer}>
          Remplacer
        </button>
        <button type="button" className={`${action} text-red-700 hover:bg-red-50`} onClick={() => c.supprimerVisuel(zone)}>
          Supprimer
        </button>
      </div>
    </div>
  );
}
