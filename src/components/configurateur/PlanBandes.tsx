"use client";

import { useId, useRef } from "react";
import { FUT, ZONES, ZONE_IDS, hauteurZone, type ZoneId } from "@/lib/offre/produit";
import { centreZone, toucheVisuel } from "./geometrie";
import type { VisuelScene } from "./Scene3D";
import { dimensions } from "./visuels";
import { estClaire } from "./couleurs";

/**
 * Le baril mis à plat, coté en millimètres. Sert d'aperçu quand la 3D n'est
 * pas disponible — les visuels s'y glissent aussi — et de plan dans le
 * récapitulatif.
 */
export default function PlanBandes({
  hex,
  visuels,
  zoneActive,
  onDeplacer,
  onChoisirZone,
  onVisuelIllisible,
  className = "",
}: {
  hex: string;
  visuels: VisuelScene[];
  zoneActive?: ZoneId | null;
  onDeplacer?: (zone: ZoneId, x: number, y: number) => void;
  onChoisirZone?: (zone: ZoneId) => void;
  onVisuelIllisible?: (url: string) => void;
  className?: string;
}) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const prise = useRef<{ zone: ZoneId; dx: number; dy: number } | null>(null);
  const trait = estClaire(hex) ? "#141414" : "#ffffff";
  const L = 680;
  const H = FUT.hauteur;
  const haut = (y: number) => H - y;

  const point = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: H - p.y };
  };

  return (
    <svg
      ref={svg}
      viewBox={`${-L / 2 - 60} -10 ${L + 120} ${H + 20}`}
      className={className}
      role="img"
      aria-label="Plan à plat des trois bandes du baril"
      onPointerMove={(e) => {
        const d = prise.current;
        const p = d && point(e);
        if (d && p) onDeplacer?.(d.zone, p.x - d.dx, p.y - d.dy);
      }}
      onPointerUp={() => (prise.current = null)}
      onPointerCancel={() => (prise.current = null)}
    >
      <rect x={-L / 2} y={0} width={L} height={H} rx={10} fill={hex} stroke="rgba(0,0,0,.12)" strokeWidth={2} />
      {[300, 590].map((y) => (
        <g key={y} opacity={0.22}>
          <rect x={-L / 2} y={haut(y + 22)} width={L} height={44} fill={trait} opacity={0.35} />
          <line x1={-L / 2} x2={L / 2} y1={haut(y)} y2={haut(y)} stroke={trait} strokeWidth={3} />
        </g>
      ))}
      {ZONE_IDS.map((z) => {
        const v = visuels.find((x) => x.pose.zone === z);
        const { yMin, yMax, largeur } = ZONES[z];
        const cy = haut(centreZone(z));
        return (
          <g key={z}>
            <rect
              x={-largeur / 2}
              y={haut(yMax)}
              width={largeur}
              height={yMax - yMin}
              fill="transparent"
              stroke={trait}
              strokeOpacity={zoneActive === z ? 0.9 : 0.35}
              strokeWidth={zoneActive === z ? 4 : 2.5}
              strokeDasharray="14 11"
              onPointerDown={() => onChoisirZone?.(z)}
              style={onChoisirZone ? { cursor: "pointer" } : undefined}
            />
            {v ? (
              <image
                href={v.url}
                x={-v.pose.largeur / 2}
                y={(-v.pose.largeur * v.ratio) / 2}
                width={v.pose.largeur}
                height={v.pose.largeur * v.ratio}
                preserveAspectRatio="none"
                transform={`translate(${v.pose.x} ${cy - v.pose.y}) rotate(${v.pose.rotation})`}
                onError={() => onVisuelIllisible?.(v.url)}
                style={onDeplacer ? { cursor: "grab", touchAction: "none" } : undefined}
                onPointerDown={(e) => {
                  const p = point(e);
                  if (!onDeplacer || !p || !toucheVisuel(v.pose, v.ratio, p.x, p.y)) return;
                  onChoisirZone?.(z);
                  prise.current = { zone: z, dx: p.x - v.pose.x, dy: p.y - v.pose.y };
                  svg.current?.setPointerCapture(e.pointerId);
                }}
              />
            ) : (
              <text
                x={0}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                fill={trait}
                fillOpacity={0.55}
                fontSize={26}
                style={{ pointerEvents: "none" }}
              >
                {ZONES[z].label} — {largeur} × {hauteurZone(z)} mm
              </text>
            )}
            {v && (
              <text id={`${id}${z}`} x={L / 2 + 14} y={cy} fontSize={20} fill="#6b7280" dominantBaseline="central"
                transform={`rotate(90 ${L / 2 + 24} ${cy})`} textAnchor="middle" style={{ pointerEvents: "none" }}>
                {dimensions(v.pose.largeur, v.ratio)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
