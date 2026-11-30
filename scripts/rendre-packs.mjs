/**
 * Rend les compositions de barils (packs Entreprise, offres, démonstrations
 * sectorielles) à partir du modèle 3D du fondateur, dans Chrome headless.
 *
 *   node scripts/rendre-packs.mjs            # tout
 *   node scripts/rendre-packs.mjs packs      # un groupe : packs | offres | demos
 *   node scripts/rendre-packs.mjs pack-10    # une seule image
 *
 * Règles de composition :
 *  - chaque baril est posé AU SOL, espacé de quelques centimètres : aucun
 *    empilement, qui suggérerait un usage ou une stabilité jamais validés ;
 *  - le nombre de barils à l'image est exactement celui du pack ;
 *  - les teintes viennent du nuancier du site (src/lib/ral.ts) ;
 *  - les graphismes restent dans les zones imprimables de produit.ts ;
 *  - les enseignes des démonstrations sont des mots génériques, pas des marques.
 *
 * Le rendu accumule des dizaines d'images, chacune avec une lumière et un
 * sous-pixel différents : ombres douces, occlusion au contact et bords nets
 * sans dépendre d'un moteur de rendu externe.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const filtre = process.argv[2];

const ral = Object.fromEntries(
  [...fs.readFileSync(path.join(RACINE, "src/lib/ral.ts"), "utf8").matchAll(
    /code: "RAL (\d{4})".*?hex: "(#[0-9A-Fa-f]{6})"/g
  )].map((m) => [m[1], m[2]])
);
const teinte = (code) => {
  if (!ral[code]) throw new Error(`RAL ${code} absent du nuancier`);
  return ral[code];
};

/** Rangées en quinconce : la première est devant. */
function rangees(nombres, pas = 2.16) {
  const pts = [];
  const prof = pas * 0.866;
  nombres.forEach((n, r) => {
    for (let i = 0; i < n; i++) {
      pts.push({
        x: (i - (n - 1) / 2) * pas,
        z: -(r - (nombres.length - 1) / 2) * prof,
        rangee: r,
        t: n > 1 ? i / (n - 1) : 0.5,
      });
    }
  });
  return pts;
}

const parRangee = (codes) => (p) => teinte(codes[p.rangee % codes.length]);

const SCENES = [
  // ── Packs ────────────────────────────────────────────────
  {
    id: "pack-5", groupe: "packs", dossier: "public/images/pro/packs", l: 1200, h: 1000,
    barils: rangees([2, 3]), couleur: () => teinte("2003"), angle: -16, elevation: 20,
  },
  {
    id: "pack-10", groupe: "packs", dossier: "public/images/pro/packs", l: 1400, h: 1000,
    barils: rangees([1, 2, 3, 4]), couleur: parRangee(["2003", "2003", "9001", "9001"]), angle: -16, elevation: 22,
  },
  {
    id: "pack-20", groupe: "packs", dossier: "public/images/pro/packs", l: 1600, h: 1000,
    barils: rangees([2, 3, 4, 5, 6]), couleur: parRangee(["2003", "2004", "2002", "3003", "3004"]), angle: -14, elevation: 24,
  },
  {
    id: "pack-50", groupe: "packs", dossier: "public/images/pro/packs", l: 2400, h: 900,
    barils: rangees([8, 9, 10, 11, 12]),
    // Dégradé continu en colonnes : du jaune au bordeaux, uniquement des RAL.
    couleur: (p) => {
      const codes = ["1018", "1003", "1028", "1007", "2000", "2003", "2004", "2002", "3020", "3003", "3004", "3005"];
      return teinte(codes[Math.min(codes.length - 1, Math.max(0, Math.round((p.x / 25.92 + 0.5) * codes.length - 0.5)))]);
    },
    angle: -8, elevation: 24,
  },

  // ── Offres ───────────────────────────────────────────────
  {
    id: "monochrome", groupe: "offres", dossier: "public/images/offres", l: 1000, h: 1250,
    barils: [{ x: 0, z: 0 }], couleur: () => teinte("2003"), angle: 0, elevation: 10, marge: 0.84, fondu: 0.15,
  },
  {
    id: "signature", groupe: "offres", dossier: "public/images/offres", l: 1000, h: 1250,
    barils: [{ x: 0, z: 0 }], couleur: () => teinte("9005"), finition: 0.28, angle: 0, elevation: 10, contre: true, marge: 0.84, fondu: 0.15,
  },
  {
    id: "custom", groupe: "offres", dossier: "public/images/offres", l: 1000, h: 1250,
    barils: [{ x: 0, z: 0, ry: 8, decor: "custom" }], couleur: () => teinte("9001"), angle: 0, elevation: 10, marge: 0.84, fondu: 0.15,
  },
  {
    id: "entreprise", groupe: "offres", dossier: "public/images/offres", l: 1300, h: 1250,
    barils: rangees([2, 3]).map((p) => ({ ...p, decor: "logo" })), couleur: () => teinte("5010"), angle: -14, elevation: 16,
  },
  {
    id: "trio", groupe: "offres", dossier: "public/images/offres", l: 2000, h: 1150,
    barils: [
      { x: -2.75, z: -0.3, c: "2003" },
      { x: 0, z: 0.45, c: "9005" },
      { x: 2.75, z: -0.3, c: "9001", decor: "custom", ry: -8 },
    ],
    couleur: (p) => teinte(p.c), angle: 0, elevation: 11,
  },

  // ── Démonstrations sectorielles (enseignes fictives) ─────
  {
    id: "garage", groupe: "demos", dossier: "public/images/pro/demos", l: 1600, h: 1200,
    decorPlateau: "garage",
    barils: [
      { x: -2.5, z: -0.9, c: "9005", decor: "garage", ry: 10 },
      { x: 0.15, z: 0.35, c: "3020", decor: "garage", ry: -2 },
      { x: 2.75, z: -1.2, c: "9005", decor: "garage", ry: -14 },
    ],
    couleur: (p) => teinte(p.c), angle: -6, elevation: 9, marge: 0.76,
  },
  {
    id: "bar", groupe: "demos", dossier: "public/images/pro/demos", l: 1600, h: 1200,
    decorPlateau: "bar",
    barils: [
      { x: -1.5, z: -0.2, c: "6005", decor: "bar", ry: 8 },
      { x: 1.35, z: 0.5, c: "9001", decor: "bar", ry: -8 },
    ],
    couleur: (p) => teinte(p.c), angle: 7, elevation: 9, marge: 0.62,
  },
  {
    id: "sport", groupe: "demos", dossier: "public/images/pro/demos", l: 1600, h: 1200,
    decorPlateau: "sport",
    barils: [
      { x: -2.6, z: -0.8, c: "1026", decor: "sport", ry: 12 },
      { x: 0.05, z: 0.3, c: "7021", decor: "sport", ry: 0 },
      { x: 2.7, z: -0.8, c: "1026", decor: "sport", ry: -12 },
    ],
    couleur: (p) => teinte(p.c), angle: 5, elevation: 9, marge: 0.76,
  },
  {
    id: "evenement", groupe: "demos", dossier: "public/images/pro/demos", l: 1600, h: 1200,
    decorPlateau: "evenement",
    barils: [
      { x: -3.7, z: -0.6, c: "4003", decor: "evenement", ry: 16 },
      { x: -1.25, z: 0.3, c: "5013", decor: "evenement", ry: 5 },
      { x: 1.25, z: 0.3, c: "4003", decor: "evenement", ry: -5 },
      { x: 3.7, z: -0.6, c: "5013", decor: "evenement", ry: -16 },
    ],
    couleur: (p) => teinte(p.c), angle: -4, elevation: 9, marge: 0.84,
  },

  // ── Propositions prospects : couleurs seules, aucun logo, jamais publiées ──
  {
    id: "honda-moto-dijon", groupe: "prospects", dossier: "docs/commercial/demos", l: 1600, h: 1000, fond: "#e9e6e1",
    barils: rangees([2, 3]).map((p, i) => ({ ...p, c: ["3020", "9005", "3020", "9010", "3020"][i] })), couleur: (p) => teinte(p.c), angle: -16, elevation: 16, marge: 0.8,
  },
  {
    id: "climb-up-dijon", groupe: "prospects", dossier: "docs/commercial/demos", l: 1600, h: 1000, fond: "#ece7e0",
    barils: rangees([2, 3]).map((p, i) => ({ ...p, c: ["9005", "9005", "2004", "9005", "9005"][i] })), couleur: (p) => teinte(p.c), angle: -16, elevation: 16, marge: 0.8,
  },
  {
    id: "mob-dijon", groupe: "prospects", dossier: "docs/commercial/demos", l: 1600, h: 1000, fond: "#efe9e0",
    barils: rangees([2, 3]).map((p, i) => ({ ...p, c: ["7044", "9001", "8017", "9001", "7044"][i] })), couleur: (p) => teinte(p.c), angle: -16, elevation: 16, marge: 0.8,
  },
  {
    id: "90-bpm-brewing", groupe: "prospects", dossier: "docs/commercial/demos", l: 1600, h: 1000, fond: "#f2ede4",
    barils: rangees([2, 3]).map((p, i) => ({ ...p, c: ["1021", "5015", "3020", "6018", "9005"][i] })), couleur: (p) => teinte(p.c), angle: -16, elevation: 16, marge: 0.8,
  },
  {
    id: "cowork-in-dijon", groupe: "prospects", dossier: "docs/commercial/demos", l: 1600, h: 1000, fond: "#eeeae2",
    barils: rangees([2, 3]).map((p, i) => ({ ...p, c: ["6005", "7035", "1015", "7035", "6005"][i] })), couleur: (p) => teinte(p.c), angle: -16, elevation: 16, marge: 0.8,
  },
].map((s) => ({
  ...s,
  barils: s.barils.map((b) => ({ ...b, hex: s.couleur(b) })),
  couleur: undefined,
}));

// ───────────────────────── Page de rendu ─────────────────────────
const PAGE = /* html */ `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Space+Grotesk:wght@500;700&display=block">
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const U = 3.0762 / 910;            // unités du modèle par millimètre
const ZONES = { haute: [635, 875], milieu: [345, 555], basse: [35, 260] };
const R_DECOR = 296.2 * U;         // affleure la virole, sous les nervures
const DEVELOPPE = 600;

await Promise.all([document.fonts.load("200px 'Bebas Neue'", "ABCÉÈ"), document.fonts.load("700 80px 'Space Grotesk'")]);

const gltf = await new GLTFLoader().loadAsync("/public/models/baril-source.glb");
let geo;
gltf.scene.traverse((o) => { if (o.isMesh && !geo) { geo = o.geometry.clone(); geo.translate(0, -geo.boundingBox.min.y, 0); } });
geo.computeBoundingBox();

// Environnement : trois boîtes à lumière sur fond gris, comme un plateau photo.
function environnement(renderer, contre) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(contre ? 0x0b0b0c : 0x8d8b88);
  const boite = (x, y, z, w, h, i, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 1.5, 0); s.add(m); return m;
  };
  if (contre) {
    boite(-9, 3, -5, 2.2, 13, 16); boite(9, 3, -5, 2.2, 13, 10);
    boite(0, 12, -2, 10, 3, 3); boite(-6, 2, 9, 2.4, 10, 3.2); boite(5, 2, 10, 1, 10, 1.4);
  } else {
    boite(-8, 5, 6, 2.6, 12, 17); boite(9.5, 4, 2, 1.8, 11, 11);
    boite(0, 12, 0, 12, 8, 3.2); boite(2, 3, 12, 5, 7, 0.9); boite(0, 3, -12, 22, 10, 0.5);
  }
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: contre ? 0x040404 : 0x9a9793 }));
  sol.rotation.x = -Math.PI / 2; sol.position.y = -1.2; s.add(sol);
  const g = new THREE.PMREMGenerator(renderer);
  return g.fromScene(s, 0.03).texture;
}

// ── Graphismes maison, dessinés en millimètres ──────────────
const E = 4; // pixels par mm
function toile(zone) {
  const [a, b] = ZONES[zone]; const c = document.createElement("canvas");
  c.width = DEVELOPPE * E; c.height = (b - a) * E;
  const x = c.getContext("2d"); x.scale(E, E); x.translate(DEVELOPPE / 2, (b - a) / 2);
  x.textAlign = "center"; x.textBaseline = "middle"; x.H = b - a; return [c, x];
}
const bebas = (x, t, taille, y = 0, coul, esp = 0) => {
  x.font = taille + "px 'Bebas Neue'"; x.letterSpacing = esp + "px"; x.fillStyle = coul;
  const m = x.measureText(t); const haut = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  x.fillText(t, esp / 2, y + haut);
};
const sg = (x, t, taille, y, coul, esp = 3) => {
  x.font = "700 " + taille + "px 'Space Grotesk'"; x.letterSpacing = esp + "px"; x.fillStyle = coul;
  x.fillText(t, esp / 2, y);
};
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };

const DECORS = {
  custom(hex) {
    const o = "#E8530E", n = "#16181C";
    const [c1, x1] = toile("haute");
    // Soleil et collines : l'illustration type qu'un client importe.
    x1.save(); x1.beginPath(); x1.rect(-210, -110, 420, 220); x1.clip();
    x1.fillStyle = o; x1.beginPath(); x1.arc(40, 10, 88, 0, 7); x1.fill();
    for (let i = 0; i < 6; i++) x1.clearRect(-60, 12 + i * 15, 220, 2 + i * 1.6);
    x1.fillStyle = n; x1.beginPath(); x1.moveTo(-210, 110); x1.lineTo(-210, 62); x1.bezierCurveTo(-130, 0, -70, 40, -10, 70); x1.bezierCurveTo(60, 104, 130, 60, 210, 84); x1.lineTo(210, 110); x1.fill();
    x1.restore();
    const [c2, x2] = toile("milieu"); bebas(x2, "VOTRE VISUEL", 128, -6, n, 2);
    const [c3, x3] = toile("basse");
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
      const px = -192 + i * 48, py = -66 + j * 44;
      x3.fillStyle = (i + j) % 3 === 0 ? o : n; x3.beginPath();
      if ((i * 2 + j) % 4 === 0) { x3.arc(px, py, 15, 0, 7); } else if ((i + j) % 2) { x3.arc(px, py, 15, 0, Math.PI); } else { x3.arc(px, py, 15, Math.PI, 0); }
      x3.fill();
    }
    return { haute: c1, milieu: c2, basse: c3 };
  },
  logo() {
    const w = "#F4F1EA", o = "#F26A1B";
    const [c2, x2] = toile("milieu");
    bebas(x2, "VOTRE LOGO", 132, -4, w, 3);
    const [c1, x1] = toile("haute");
    x1.lineWidth = 11; x1.strokeStyle = w; x1.beginPath(); x1.arc(0, 0, 70, 0, 7); x1.stroke();
    x1.fillStyle = o; x1.beginPath(); x1.arc(0, 0, 38, 0, 7); x1.fill();
    return { haute: c1, milieu: c2 };
  },
  garage(hex) {
    const sombre = lum(hex) < 0.25; const p = "#F3F0E8"; const r = sombre ? "#C1121C" : "#111315";
    const [c1, x1] = toile("haute");
    x1.lineWidth = 9; x1.strokeStyle = p; x1.beginPath(); x1.arc(0, 0, 92, 0, 7); x1.stroke();
    bebas(x1, "21", 158, 0, p, 2);
    const [c2, x2] = toile("milieu");
    bebas(x2, "GARAGE", 196, -18, p, 6); sg(x2, "MÉCANIQUE · ENTRETIEN", 22, 80, p, 5);
    const [c3, x3] = toile("basse"); const t = 32;
    for (let i = 0; i < 18; i++) for (let j = 0; j < 3; j++) { x3.fillStyle = (i + j) % 2 ? p : r; x3.fillRect(-288 + i * t, -48 + j * t, t + 0.3, t + 0.3); }
    return { haute: c1, milieu: c2, basse: c3 };
  },
  bar(hex) {
    const clair = lum(hex) > 0.6; const p = clair ? "#173E2E" : "#F0E4C8"; const o = clair ? "#B8552B" : "#D69A4C";
    const [c1, x1] = toile("haute");
    // Éventail de rayons : soleil d'affiche, aucun emprunt.
    for (let i = 0; i < 15; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 15; x1.fillStyle = i % 2 ? p : o; x1.beginPath(); x1.moveTo(0, 82); x1.arc(0, 82, 172, a - Math.PI / 30, a + Math.PI / 30); x1.fill(); }
    x1.fillStyle = hex; x1.beginPath(); x1.arc(0, 82, 64, Math.PI, 0); x1.fill();
    const [c2, x2] = toile("milieu");
    x2.fillStyle = o; x2.fillRect(-235, -88, 470, 5); x2.fillRect(-235, 83, 470, 5);
    bebas(x2, "COMPTOIR", 160, 0, p, 6);
    const [c3, x3] = toile("basse");
    sg(x3, "CUISINE DU JOUR", 30, -26, p, 8); sg(x3, "MIDI & SOIR", 30, 24, o, 8);
    return { haute: c1, milieu: c2, basse: c3 };
  },
  sport(hex) {
    const jaune = lum(hex) > 0.5; const p = jaune ? "#15171A" : "#EFFA3C"; const w = jaune ? "#15171A" : "#F4F4F2";
    const [c1, x1] = toile("haute");
    x1.fillStyle = p; for (let i = 0; i < 5; i++) { x1.save(); x1.transform(1, 0, -0.42, 1, -176 + i * 88, 0); x1.globalAlpha = 1; x1.fillRect(-13 - i * 4, -86, 26 + i * 8, 172); x1.restore(); }
    const [c2, x2] = toile("milieu"); bebas(x2, "LA SALLE", 186, 0, w, 4);
    const [c3, x3] = toile("basse");
    x3.strokeStyle = p; x3.lineWidth = 20; x3.lineJoin = "miter";
    for (let k = 0; k < 2; k++) { x3.beginPath(); for (let i = 0; i <= 10; i++) { const px = -260 + i * 52; const py = (i % 2 ? -34 : 22) + k * 54 - 18; i ? x3.lineTo(px, py) : x3.moveTo(px, py); } x3.stroke(); }
    return { haute: c1, milieu: c2, basse: c3 };
  },
  evenement(hex) {
    const bleu = parseInt(hex.slice(1, 3), 16) < 100; const p = "#F6EFE6"; const o = bleu ? "#F26A1B" : "#1E2460";
    const [c1, x1] = toile("haute");
    for (let j = 0; j < 7; j++) for (let i = 0; i < 17; i++) { x1.fillStyle = p; x1.beginPath(); x1.arc(-240 + i * 30, -90 + j * 30, 2 + 10.5 * (j / 6), 0, 7); x1.fill(); }
    const [c2, x2] = toile("milieu"); bebas(x2, "SCÈNE", 200, -2, p, 14);
    const [c3, x3] = toile("basse");
    x3.fillStyle = o; x3.fillRect(-270, -62, 540, 64); sg(x3, "ACCUEIL", 34, -29, p, 16);
    sg(x3, "ÉDITION DE DÉMONSTRATION", 18, 34, p, 5);
    return { haute: c1, milieu: c2, basse: c3 };
  },
};

const cacheDecor = new Map();
function decors(nom, hex, renderer) {
  const k = nom + hex; if (cacheDecor.has(k)) return cacheDecor.get(k);
  const toiles = DECORS[nom](hex);
  const ms = Object.entries(toiles).map(([zone, c]) => {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const [a, b] = ZONES[zone]; const arc = DEVELOPPE / 295;
    const g = new THREE.CylinderGeometry(R_DECOR, R_DECOR, (b - a) * U, 96, 1, true, -arc / 2, arc);
    g.translate(0, ((a + b) / 2) * U, 0);
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.42, metalness: 0, envMapIntensity: 0.55 });
    return [g, m];
  });
  cacheDecor.set(k, ms); return ms;
}

// ── Plateaux des démonstrations ─────────────────────────────
const PLATEAUX = {
  garage(s, M) {
    M.sol("#D9D8D3", 0.45); M.mur("#C9CCCC", -5.2);
    // Damier peint au sol, porte sectionnelle en fond.
    for (let i = -9; i < 9; i++) for (let j = -4; j < 8; j++) if ((i + j) % 2 === 0) M.plaque(i * 1.25 + 0.6, j * 1.25, 1.25, 1.25, "#2B2E31");
    for (let i = 0; i < 6; i++) M.boite(0, 0.55 + i * 1.12, -5.05, 11, 1.04, 0.12, "#E6E5E0", 0.55);
    M.boite(-5.7, 4, -5, 0.3, 8, 0.4, "#B5151F", 0.5); M.boite(5.7, 4, -5, 0.3, 8, 0.4, "#B5151F", 0.5);
  },
  bar(s, M) {
    M.sol("#A9795A", 0.6); M.mur("#234437", -4.6);
    for (let i = 0; i < 46; i++) M.boite(-11.4 + i * 0.5, 1.35, -4.5, 0.43, 2.7, 0.16, "#1C392E", 0.55);
    M.boite(0, 2.78, -4.45, 26, 0.14, 0.3, "#B07A3E", 0.4);
    M.arche(0.2, -4.42, 2.1, 4.1, "#E9D9B8");
    M.boule(-4.9, 5.0, -2.6, 0.5); M.boule(4.6, 5.5, -2.6, 0.5); 
  },
  sport(s, M) {
    M.sol("#2A2D31", 0.85); M.mur("#D7D6D2", -4.8);
    M.boite(0, 1.1, -4.72, 26, 2.2, 0.06, "#2A2D31", 0.8); M.boite(0, 2.32, -4.71, 26, 0.16, 0.07, "#E8E800", 0.6);
    M.plaque(0, 2.35, 26, 0.16, "#E8E800"); M.plaque(0, -2.6, 26, 0.16, "#E8E800");
    for (const x of [-6.2, 6.2]) { M.boite(x, 3.2, -3.9, 0.22, 6.4, 0.22, "#17191B", 0.45); }
    
    for (const x of [-5.3, 5.3]) { M.disque(x, 0.82, -3.3, 0.82, "#17191B"); }
  },
  evenement(s, M) {
    M.sol("#D9CFC4", 0.6); M.mur("#EADFD2", -5.4);
    M.disqueMur(0.3, 3.2, -5.3, 3.5, "#F26A1B"); 
    M.estrade(0, -1.6, 7.0, 0.22, "#F4EEE6"); M.boite(-7.2, 3.4, -4.4, 0.9, 6.8, 0.9, "#1E2460", 0.6); M.boite(7.4, 2.4, -4.2, 0.9, 4.8, 0.9, "#1E2460", 0.6);
  },
};

window.rendre = async (sc, N) => {
  const { l, h } = sc; const opaque = !!sc.decorPlateau;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
  renderer.setSize(l, h, false); renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.environment = environnement(renderer, sc.contre);
  scene.environmentIntensity = sc.contre ? 1.5 : 0.62;
  const groupe = new THREE.Group(); scene.add(groupe);
  const base = opaque && sc.decorPlateau === "evenement" ? 0.22 : 0;

  const mats = new Map();
  for (const b of sc.barils) {
    if (!mats.has(b.hex)) mats.set(b.hex, new THREE.MeshPhysicalMaterial({ color: b.hex, roughness: sc.finition ?? 0.4, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.24, side: THREE.DoubleSide }));
    const g = new THREE.Group(); g.position.set(b.x, base, b.z); g.rotation.y = (((b.ry ?? 0) * 0.5 + sc.angle) * Math.PI) / 180;
    const m = new THREE.Mesh(geo, mats.get(b.hex)); m.castShadow = m.receiveShadow = true; g.add(m);
    if (b.decor) for (const [dg, dm] of decors(b.decor, b.hex, renderer)) { const d = new THREE.Mesh(dg, dm); d.receiveShadow = true; g.add(d); }
    groupe.add(g);
  }

  if (opaque) {
    const ajoute = (g, coul, rug = 0.6, ombre = true) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: coul, roughness: rug, metalness: 0, envMapIntensity: 0.55 })); m.castShadow = ombre; m.receiveShadow = true; scene.add(m); return m; };
    const M = {
      sol: (c, r) => { const m = ajoute(new THREE.PlaneGeometry(80, 60), c, r, false); m.rotation.x = -Math.PI / 2; },
      mur: (c, z) => { const m = ajoute(new THREE.PlaneGeometry(80, 40), c, 0.9, false); m.position.set(0, 20, z); },
      boite: (x, y, z, a, b, c, coul, r) => { const m = ajoute(new THREE.BoxGeometry(a, b, c), coul, r); m.position.set(x, y, z); },
      plaque: (x, z, a, b, coul) => { const m = ajoute(new THREE.PlaneGeometry(a, b), coul, 0.5, false); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); },
      disque: (x, y, z, r, coul) => { const m = ajoute(new THREE.CylinderGeometry(r, r, 0.22, 96), coul, 0.55); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); const n = ajoute(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.24, 64), "#C9CBCC", 0.35); n.rotation.x = Math.PI / 2; n.position.set(x, y, z); },
      disqueMur: (x, y, z, r, coul) => { const m = ajoute(new THREE.CylinderGeometry(r, r, 0.1, 160), coul, 0.8); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); },
      estrade: (x, z, r, e, coul) => { const m = ajoute(new THREE.CylinderGeometry(r, r, e, 200), coul, 0.6); m.scale.z = 0.62; m.position.set(x, e / 2, z + 1.2); },
      arche: (x, z, r, hh, coul) => { const sh = new THREE.Shape(); sh.moveTo(-r, 0); sh.lineTo(-r, hh - 0.2); sh.absarc(0, hh - 0.2, r, Math.PI, 0, true); sh.lineTo(r, 0); const m = ajoute(new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false, curveSegments: 80 }), coul, 0.85); m.position.set(x, 0, z); },
      boule: (x, y, z, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.25, 0.9) })); m.position.set(x, y, z); scene.add(m); const f = ajoute(new THREE.CylinderGeometry(0.02, 0.02, 12, 12), "#14201B", 0.6, false); f.position.set(x, y + 6 + r, z); },
    };
    PLATEAUX[sc.decorPlateau](scene, M);
    // Halo sur le fond : évite l'aplat et détache les barils.
    const halo = new THREE.SpotLight(sc.decorPlateau === "bar" ? 0xffd9a0 : 0xffffff, sc.decorPlateau === "garage" ? 60 : 120, 0, 0.62, 1, 1.6);
    halo.position.set(-2, 8.5, 5); halo.target.position.set(0.4, 2.2, -5); scene.add(halo, halo.target);
  } else {
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: 0x140c06, opacity: 0.58 }));
    // L'ombre s'efface avec la distance : aucun bord visible sur la page.
    const bx = Math.max(...sc.barils.map((b) => Math.abs(b.x))) + 1, bz = Math.max(...sc.barils.map((b) => Math.abs(b.z))) + 1;
    sol.material.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vSol; void main() { vSol = vec2(position.x, -position.y);");
      s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vSol; void main() {")
        .replace("#include <tonemapping_fragment>", "float dSol = length(max(abs(vSol) - vec2(" + bx.toFixed(2) + "," + bz.toFixed(2) + "), 0.0)); gl_FragColor.a *= pow(1.0 - smoothstep(0.0, 1.7, dSol), 1.8);" + String.fromCharCode(10) + "#include <tonemapping_fragment>");
    };
    sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);
  }

  // Cadrage : la boîte englobante projetée occupe la marge demandée.
  const cam = new THREE.PerspectiveCamera(opaque ? 24 : 20, l / h, 0.1, 400);
  const pts = []; for (const b of sc.barils) for (let i = 0; i < 12; i++) for (const y of [0, 3.08]) pts.push(new THREE.Vector3(b.x + 1.02 * Math.cos(i * 0.5236), y + base, b.z + 1.02 * Math.sin(i * 0.5236)));
  const ang = (sc.angle * Math.PI) / 180, el = (sc.elevation * Math.PI) / 180;
  const dir = new THREE.Vector3(Math.sin(ang) * Math.cos(el), Math.sin(el), Math.cos(ang) * Math.cos(el));
  const cible = new THREE.Vector3(0, 1.4, 0); let dist = 40; const marge = sc.marge ?? 0.86;
  for (let k = 0; k < 40; k++) {
    cam.position.copy(cible).addScaledVector(dir, dist); cam.lookAt(cible); cam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const taille = Math.max((x1 - x0) / 2, (y1 - y0) / 2 * (opaque ? 1.12 : 1.04));
    dist *= Math.pow(taille / marge, 0.7);
    const dec = opaque ? -0.27 : -0.02; // léger décalage : plus d'air au-dessus
    const droite = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0), haut = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1);
    const k2 = dist * Math.tan((cam.fov * Math.PI) / 360);
    cible.addScaledVector(droite, ((x0 + x1) / 2) * k2 * cam.aspect * 0.6).addScaledVector(haut, ((y0 + y1) / 2 - dec) * k2 * 0.6);
  }

  const etendue = Math.max(6, ...sc.barils.map((b) => Math.hypot(b.x, b.z) + 5)) + (opaque ? 8 : 0);
  const lum = new THREE.DirectionalLight(0xffffff, 1); lum.castShadow = true; lum.shadow.mapSize.set(2048, 2048);
  Object.assign(lum.shadow.camera, { left: -etendue, right: etendue, top: etendue, bottom: -etendue, near: 1, far: 120 });
  lum.shadow.bias = -0.0006; lum.shadow.normalBias = 0.03; lum.shadow.radius = 2; scene.add(lum, lum.target);

  const gl = renderer.getContext(); const acc = new Float32Array(l * h * 4); const tampon = new Uint8Array(l * h * 4);
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  for (let i = 0; i < N; i++) {
    const a = halton(i + 1, 2), b = halton(i + 1, 3), c = halton(i + 1, 5), d = halton(i + 1, 7);
    cam.setViewOffset(l, h, a - 0.5, b - 0.5, l, h);
    const cle = i % 2 === 0;
    if (cle) { // boîte principale, en haut à gauche
      lum.position.set(-9 + (c - 0.5) * 7, 13 + (d - 0.5) * 4, 9 + (b - 0.5) * 5).normalize().multiplyScalar(50);
      lum.intensity = sc.contre ? 1.2 : 3.3;
    } else { // dôme : occlusion douce
      const phi = c * Math.PI * 2, r = Math.sqrt(d * 0.8);
      lum.position.set(Math.cos(phi) * r, Math.sqrt(1 - r * r), Math.sin(phi) * r).multiplyScalar(50);
      lum.intensity = sc.contre ? 0.9 : 2.5;
    }
    renderer.render(scene, cam);
    gl.readPixels(0, 0, l, h, gl.RGBA, gl.UNSIGNED_BYTE, tampon);
    for (let k = 0; k < tampon.length; k++) acc[k] += tampon[k];
  }
  // Le voile lointain de l'occlusion s'efface ; seule l'ombre portée reste.
  const nette = (a) => { const t = Math.min(1, a / 255 / 0.5); return a * t * t * (3 - 2 * t); };
  const cv = document.createElement("canvas"); cv.width = l; cv.height = h; const cx = cv.getContext("2d"); const im = cx.createImageData(l, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const s = ((h - 1 - y) * l + x) * 4, t = (y * l + x) * 4; const al = acc[s + 3] / N;
    const f = al > 0 ? 255 / al : 0;
    for (let k = 0; k < 3; k++) im.data[t + k] = Math.min(255, (acc[s + k] / N) * f);
    // Le plateau s'éteint avant le bord du cadre (les barils n'y entrent jamais).
    const bord = Math.min(Math.min(x / l, 1 - x / l) / (sc.fondu ?? 0.065), (1 - y / h) / 0.07);
    im.data[t + 3] = opaque ? 255 : nette(al) * (bord >= 1 ? 1 : bord * bord * (3 - 2 * bord));
  }
  cx.putImageData(im, 0, 0);
  renderer.dispose(); renderer.forceContextLoss(); cacheDecor.clear();
  return cv.toDataURL("image/png");
};
window.pret = true;
</script></body>`;

const TYPES = { ".js": "text/javascript", ".glb": "model/gltf-binary", ".json": "application/json" };
const serveur = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (url === "/") return res.writeHead(200, { "Content-Type": "text/html" }).end(PAGE);
  const f = path.join(RACINE, url);
  const permis = ["node_modules/three/", "public/models/"].some((d) => f.startsWith(path.join(RACINE, d)));
  if (!permis || !fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] ?? "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => serveur.listen(0, "127.0.0.1", r));

const navigateur = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await navigateur.newPage();
  page.on("pageerror", (e) => console.error("page :", e.message));
  await page.goto(`http://127.0.0.1:${serveur.address().port}/`);
  await page.waitForFunction(() => window.pret, null, { timeout: 60000 });
  const N = Number(process.env.ECHANTILLONS ?? 144);
  for (const sc of SCENES.filter((s) => (!filtre && s.groupe !== "prospects") || s.groupe === filtre || s.id === filtre)) {
    const t0 = Date.now();
    const data = await page.evaluate(([s, n]) => window.rendre(s, n), [sc, N]);
    const png = Buffer.from(data.split(",")[1], "base64");
    const sortie = path.join(RACINE, sc.dossier, `${sc.id}.webp`);
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    const opaque = !!sc.decorPlateau;
    let img = sharp(png);
    if (opaque) img = img.removeAlpha();
    if (sc.fond) {
      // Image d'envoi : fond uni et mention obligatoire incrustée.
      const mention = `<svg xmlns="http://www.w3.org/2000/svg" width="${sc.l}" height="64"><rect width="100%" height="100%" fill="#161412"/><text x="32" y="40" font-family="Helvetica" font-size="22" fill="#f5f0ea">Proposition visuelle non sollicitée, non contractuelle, sans partenariat — rendu 3D MonBaril</text></svg>`;
      img = sharp(await img.flatten({ background: sc.fond }).png().toBuffer()).composite([{ input: Buffer.from(mention), left: 0, top: sc.h - 64 }]);
    }
    const info = await img.webp({ quality: 84, alphaQuality: 100, effort: 6 }).toFile(sortie);
    console.log(`${sc.id} ${info.width}×${info.height} ${(info.size / 1024).toFixed(0)} Ko ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
} finally {
  await navigateur.close();
  serveur.close();
}
