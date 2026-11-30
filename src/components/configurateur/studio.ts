/**
 * Le studio photo : lumières, finitions, ombre au sol. Tout est fabriqué ici,
 * sans fichier HDR ni texture réseau.
 *
 * Fidélité des teintes : pas de tone mapping (il ternit les oranges et grise
 * les blancs). À la place, l'éclairage diffus est réglé pour qu'une tôle vue
 * de face renvoie exactement sa couleur : la sonde DIFFUS et le plateau sont
 * calibrés ensemble — changer l'un impose de vérifier l'autre à la pipette.
 */
import * as THREE from "three";
import type { FinitionId } from "@/lib/offre/produit";

// ─── Plateau : panneaux lumineux vus en reflet ──────────────────────────────

export function creerEnvironnement(gl: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const plateau = new THREE.Scene();
  const aJeter: { dispose(): void }[] = [];
  const panneau = (
    w: number,
    h: number,
    position: [number, number, number],
    intensite: number,
    teinte = "#ffffff"
  ) => {
    const g = new THREE.PlaneGeometry(w, h);
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(teinte).multiplyScalar(intensite),
      side: THREE.DoubleSide,
    });
    const p = new THREE.Mesh(g, m);
    p.position.set(...position);
    p.lookAt(0, 0.45, 0);
    plateau.add(p);
    aJeter.push(g, m);
  };

  // Murs du studio : gris chaud très bas, pour que les noirs restent noirs.
  const gMur = new THREE.SphereGeometry(9, 32, 16);
  const mMur = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.098, 0.094), side: THREE.BackSide });
  plateau.add(new THREE.Mesh(gMur, mMur));
  aJeter.push(gMur, mMur);

  panneau(1.5, 14, [4.9, 0.5, 2.1], 6.4); //           boîte à lumière principale, droite
  panneau(0.45, 14, [3.5, 0.5, 4.2], 0.9); //          son retour, plus doux
  panneau(0.5, 14, [-4.8, 0.5, 2.2], 5, "#fff6ea"); // bandeau gauche
  panneau(0.9, 9, [-4.2, 1.6, -2.6], 2.6); //          liseré arrière gauche
  panneau(0.7, 9, [4.6, 1.6, -2.4], 2.6); //           liseré arrière droit
  panneau(7, 5, [0, 2.1, -5.2], 0.34, "#f5f0ea"); //    fond clair : sans lui le couvercle paraît creux
  panneau(5, 2.2, [0, 5.4, 1.2], 2.6); //              plafonnier
  panneau(5, 5, [0, -2.4, 0], 0.22, "#f5f0ea"); //     rebond du sol

  const pmrem = new THREE.PMREMGenerator(gl);
  const cible = pmrem.fromScene(plateau, 0.012, 0.1, 30);
  pmrem.dispose();
  aJeter.forEach((x) => x.dispose());
  return cible;
}

// ─── Diffus : une sonde qui suit la caméra ──────────────────────────────────

/** Éclairement voulu : socle + direction (repère caméra, 1 = teinte exacte). */
const DIFFUS = { socle: 0.425, face: 0.07, droite: -0.065, haut: 0.1 };
const Y0 = Math.PI / 0.886227;
const Y1 = Math.PI / (2 * 0.511664);

/**
 * Les lumières tournent avec la caméra : on fait tourner l'objet sur un
 * plateau, pas le visiteur autour. La teinte reste juste sous tous les angles.
 */
export function orienterLumieres(scene: THREE.Scene, sonde: THREE.LightProbe, azimut: number) {
  scene.environmentRotation.set(0, azimut, 0);
  const s = Math.sin(azimut);
  const c = Math.cos(azimut);
  const x = DIFFUS.face * s + DIFFUS.droite * c;
  const z = DIFFUS.face * c - DIFFUS.droite * s;
  const k = sonde.sh.coefficients;
  k[0].setScalar(DIFFUS.socle * Y0);
  k[1].setScalar(DIFFUS.haut * Y1);
  k[2].setScalar(z * Y1);
  k[3].setScalar(x * Y1);
}

// ─── Grain de poudre ────────────────────────────────────────────────────────

/** Carte de normales raccordable : deux tailles de grain, comme une poudre fine structure. */
export function textureGrain(taille = 512): THREE.DataTexture {
  let graine = 20260716;
  const alea = () => {
    graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const flouter = (src: Float32Array, r: number) => {
    let a = src;
    for (let passe = 0; passe < 2; passe++)
      for (const vertical of [false, true]) {
        const b = new Float32Array(a.length);
        for (let y = 0; y < taille; y++)
          for (let x = 0; x < taille; x++) {
            let s = 0;
            for (let k = -r; k <= r; k++) {
              const X = vertical ? x : (x + k + taille) % taille;
              const Y = vertical ? (y + k + taille) % taille : y;
              s += a[Y * taille + X];
            }
            b[y * taille + x] = s / (2 * r + 1);
          }
        a = b;
      }
    let max = 0;
    for (const v of a) max = Math.max(max, Math.abs(v));
    return a.map((v) => v / max);
  };
  const bruit = () => Float32Array.from({ length: taille * taille }, () => alea() - 0.5);
  const fin = flouter(bruit(), 1);
  const gros = flouter(bruit(), 3);
  const h = fin.map((v, i) => v * 0.5 + gros[i]);

  const donnees = new Uint8Array(taille * taille * 4);
  for (let y = 0; y < taille; y++)
    for (let x = 0; x < taille; x++) {
      const g = (X: number, Y: number) => h[((Y + taille) % taille) * taille + ((X + taille) % taille)];
      const dx = (g(x - 1, y) - g(x + 1, y)) * 2.6;
      const dy = (g(x, y - 1) - g(x, y + 1)) * 2.6;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * taille + x) * 4;
      donnees[i] = ((dx / l) * 0.5 + 0.5) * 255;
      donnees[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      donnees[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      donnees[i + 3] = 255;
    }
  const t = new THREE.DataTexture(donnees, taille, taille);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/**
 * Le grain est projeté selon les trois axes : le modèle n'a pas besoin d'UV,
 * et aucune couture n'apparaît à l'arrière du fût.
 */
function poserGrain(m: THREE.MeshPhysicalMaterial, grain: THREE.Texture, force: number) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrain = { value: grain };
    s.uniforms.uForce = { value: force };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPosObjet;\nvarying vec3 vNormObjet;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPosObjet = position;\nvNormObjet = normal;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D uGrain;\nuniform float uForce;\nvarying vec3 vPosObjet;\nvarying vec3 vNormObjet;"
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 poids = pow(abs(normalize(vNormObjet)), vec3(4.0));
          poids /= poids.x + poids.y + poids.z;
          vec3 p = vPosObjet * 7.5;
          vec2 gx = texture2D(uGrain, p.zy).xy * 2.0 - 1.0;
          vec2 gy = texture2D(uGrain, p.xz).xy * 2.0 - 1.0;
          vec2 gz = texture2D(uGrain, p.xy).xy * 2.0 - 1.0;
          vec3 relief = vec3(0.0, gx.y, gx.x) * poids.x + vec3(gy.x, 0.0, gy.y) * poids.y + vec3(gz, 0.0) * poids.z;
          normal = normalize(normal + (viewMatrix * vec4(relief, 0.0)).xyz * uForce);
        }`
      );
  };
  m.customProgramCacheKey = () => "grain";
}

// ─── Finitions ──────────────────────────────────────────────────────────────

/** Une poudre thermolaquée est un polymère : metalness nul, tout se joue au reflet. */
export function creerMateriau(
  finition: FinitionId,
  grain: THREE.Texture,
  visuel = false
): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ metalness: 0, ior: 1.5 });
  if (finition === "brillant") {
    m.roughness = 0.28;
    m.specularIntensity = 0.3;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.05;
  } else if (finition === "mat") {
    m.roughness = 0.74;
    m.specularIntensity = 0.55;
  } else {
    m.roughness = 0.46;
    m.specularIntensity = 0.85;
    poserGrain(m, grain, visuel ? 0.26 : 0.5);
  }
  if (visuel) {
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
  }
  return m;
}

// ─── Ombre de contact ───────────────────────────────────────────────────────

/** Le fût est un disque posé : son ombre se calcule, inutile de la rendre. */
export function textureOmbre(): THREE.CanvasTexture {
  const T = 512;
  const c = document.createElement("canvas");
  c.width = c.height = T;
  const x = c.getContext("2d")!;
  const metre = T / 2.4; // le plan mesure 2,40 m
  const R = 0.29 * metre;
  const tache = (cx: number, cy: number, r0: number, r1: number, force: number, courbe = 2) => {
    const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      g.addColorStop(t, `rgba(40,26,14,${(force * Math.pow(1 - t, courbe)).toFixed(4)})`);
    }
    x.fillStyle = g;
    x.fillRect(0, 0, T, T);
  };
  const o = T / 2;
  tache(o, o, R * 0.9, R * 1.95, 0.22, 2.4); //                 pénombre large
  tache(o, o, R * 0.97, R * 1.16, 0.4, 2); //                   contact net
  tache(o - R * 0.55, o - R * 0.1, R * 0.5, R * 2.4, 0.16, 2); // portée, opposée à la boîte
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ─── Textures des visuels ───────────────────────────────────────────────────

const COTE_MAX = 2048;

/** Charge une image, la ramène sous 2048 px et la prépare pour la tôle. */
export async function chargerTexture(url: string, anisotropie: number): Promise<THREE.CanvasTexture> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.src = url;
  await img.decode();
  const k = Math.min(1, COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const x = c.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropie;
  return t;
}
