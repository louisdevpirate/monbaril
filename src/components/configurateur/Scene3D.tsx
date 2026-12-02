"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ZONE_IDS, type FinitionId, type ZoneId } from "@/lib/offre/produit";
import {
  azimutProche,
  cadrage,
  courbeUsinee,
  distanceCadrage,
  maillerContour,
  maillerVisuel,
  toucheVisuel,
  viserVirole,
  type Pose,
  type VueId,
} from "./geometrie";
import { estClaire } from "./couleurs";
import { MeshoptDecoder } from "./meshopt.js";
import {
  chargerTexture,
  creerEnvironnement,
  creerMateriau,
  orienterLumieres,
  textureGrain,
  textureOmbre,
} from "./studio";

export interface VisuelScene {
  pose: Pose;
  ratio: number;
  url: string;
}

export interface PoigneeScene {
  aller(vue: VueId): void;
  zoomer(facteur: number): void;
  tourner(radians: number): void;
  /** Images JPEG : face et dos côte à côte pour la relecture, face seule et carrée pour le panier. */
  capturer(vues: VueId[]): { relecture: string; panier: string } | null;
}

export interface PropsScene {
  ref?: Ref<PoigneeScene>;
  hex: string;
  finition: FinitionId;
  visuels: VisuelScene[];
  zoneActive: ZoneId | null;
  mouvementReduit: boolean;
  /** Molette sans touche : seulement quand le visiteur a pris la scène en main. */
  moletteLibre: () => boolean;
  onPret(): void;
  onEchec(motif: "modele" | "contexte"): void;
  onDeplacer(zone: ZoneId, x: number, y: number): void;
  onChoisirZone(zone: ZoneId): void;
  onVisuelIllisible(url: string): void;
}

const FOV = 27;
const FOND = "#f5f0ea";
const MODELE = "/models/baril.glb";
const FINITIONS3 = ["brillant", "mat", "graine"] as const;

/** Le modèle est quantifié en entiers : on le ramène en mètres une fois pour toutes. */
async function chargerBaril(): Promise<THREE.BufferGeometry> {
  const chargeur = new GLTFLoader();
  chargeur.setMeshoptDecoder(MeshoptDecoder as unknown as Parameters<GLTFLoader["setMeshoptDecoder"]>[0]);
  const gltf = await chargeur.loadAsync(MODELE);
  let maille: THREE.Mesh | null = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) maille = o as THREE.Mesh;
  });
  if (!maille) throw new Error("Modèle vide");
  const { geometry, matrixWorld } = maille as THREE.Mesh;
  const source = geometry.getAttribute("position");
  const p = new Float32Array(source.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < source.count; i++) {
    v.fromBufferAttribute(source, i).applyMatrix4(matrixWorld).toArray(p, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", geometry.getAttribute("normal"));
  g.setIndex(geometry.getIndex());
  g.computeBoundingSphere();
  return g;
}

// ─── Visuel posé sur la tôle ────────────────────────────────────────────────

function VisuelPose({
  visuel,
  finition,
  grain,
  onIllisible,
}: {
  visuel: VisuelScene;
  finition: FinitionId;
  grain: THREE.Texture;
  onIllisible(url: string): void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const anisotropie = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const { url, ratio, pose } = visuel;

  useEffect(() => {
    let annule = false;
    let chargee: THREE.Texture | null = null;
    chargerTexture(url, anisotropie)
      .then((t) => {
        if (annule) return t.dispose();
        chargee = t;
        setTexture(t);
        invalidate();
      })
      .catch(() => !annule && onIllisible(url));
    return () => {
      annule = true;
      chargee?.dispose();
      setTexture(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, anisotropie, invalidate]);

  const materiau = useMemo(() => {
    const m = creerMateriau(finition, grain, true);
    m.map = texture;
    return m;
  }, [finition, grain, texture]);
  useEffect(() => () => materiau.dispose(), [materiau]);

  const { zone, x, y, largeur, rotation } = pose;
  const geometrie = useMemo(() => {
    const m = maillerVisuel({ zone, x, y, largeur, rotation }, ratio);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(m.normales, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    return g;
  }, [zone, x, y, largeur, rotation, ratio]);
  useEffect(() => () => geometrie.dispose(), [geometrie]);
  useEffect(() => invalidate(), [geometrie, materiau, invalidate]);

  if (!texture) return null;
  return <mesh geometry={geometrie} material={materiau} renderOrder={2} />;
}

// ─── Contour de la bande en cours d'édition ─────────────────────────────────

function Contour({ zone, hex, prise }: { zone: ZoneId; hex: string; prise: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const geometrie = useMemo(() => {
    const m = maillerContour(zone);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    return g;
  }, [zone]);
  useEffect(() => () => geometrie.dispose(), [geometrie]);
  useEffect(() => invalidate(), [geometrie, hex, prise, invalidate]);
  return (
    <mesh geometry={geometrie} renderOrder={3} name="contour">
      <meshBasicMaterial
        color={estClaire(hex) ? "#141414" : "#ffffff"}
        transparent
        opacity={prise ? 0.95 : 0.6}
        side={THREE.DoubleSide}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-4}
        polygonOffsetUnits={-4}
      />
    </mesh>
  );
}

// ─── Contenu de la scène ────────────────────────────────────────────────────

function Plateau({
  ref,
  hex,
  finition,
  visuels,
  zoneActive,
  mouvementReduit,
  moletteLibre,
  onPret,
  onEchec,
  onDeplacer,
  onChoisirZone,
  onVisuelIllisible,
}: PropsScene) {
  const { gl, scene, camera, invalidate, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const [baril, setBaril] = useState<THREE.BufferGeometry | null>(null);
  const [prise, setPrise] = useState(false);
  const controles = useRef<OrbitControls | null>(null);
  const socle = useRef<THREE.Group>(null);
  const vue = useRef<VueId>("accueil");
  const libre = useRef(false); // le visiteur a bougé la caméra lui-même
  const trajet = useRef<{
    t0: number;
    duree: number;
    de: [number, number, number, number];
    vers: [number, number, number, number];
  } | null>(null);

  // Marges réservées au cartel (haut) et à la barre des vues (bas), en pixels CSS
  const etroit = size.width < 576;
  const marge = { haut: etroit ? 46 : 0, bas: etroit ? 70 : 104 };
  const hautile = Math.max(120, size.height - marge.haut - marge.bas);
  const aspectUtile = size.width / hautile;

  const props = useRef({ visuels, zoneActive, onDeplacer, onChoisirZone, moletteLibre, mouvementReduit, onEchec, onPret });
  props.current = { visuels, zoneActive, onDeplacer, onChoisirZone, moletteLibre, mouvementReduit, onEchec, onPret };

  // Ressources partagées, créées une fois et rendues à la sortie
  const grain = useMemo(() => textureGrain(), []);
  const ombre = useMemo(() => textureOmbre(), []);
  const sonde = useMemo(() => new THREE.LightProbe(), []);
  const materiaux = useMemo(
    () =>
      Object.fromEntries(FINITIONS3.map((f) => [f, creerMateriau(f, grain)])) as Record<
        FinitionId,
        THREE.MeshPhysicalMaterial
      >,
    [grain]
  );
  useEffect(
    () => () => {
      grain.dispose();
      ombre.dispose();
      Object.values(materiaux).forEach((m) => m.dispose());
    },
    [grain, ombre, materiaux]
  );

  useEffect(() => {
    const env = creerEnvironnement(gl);
    scene.environment = env.texture;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    let annule = false;
    let g: THREE.BufferGeometry | null = null;
    chargerBaril()
      .then((x) => {
        g = x;
        if (annule) return x.dispose();
        setBaril(x);
        invalidate();
      })
      .catch(() => !annule && props.current.onEchec("modele"));
    return () => {
      annule = true;
      g?.dispose();
    };
  }, [invalidate]);

  // Teinte : fondu bref, la matière change et l'objet ne bouge pas
  const teinte = useRef({ cible: new THREE.Color(hex), depuis: new THREE.Color(hex), t0: -1 });
  useEffect(() => {
    const t = teinte.current;
    t.depuis.copy(materiaux.brillant.color);
    t.cible.set(hex);
    t.t0 = mouvementReduit || !baril ? -1 : performance.now();
    if (t.t0 < 0) Object.values(materiaux).forEach((m) => m.color.copy(t.cible));
    invalidate();
    // `baril` volontairement absent : il ne doit pas rejouer le fondu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hex, materiaux, mouvementReduit, invalidate]);
  useEffect(() => invalidate(), [finition, invalidate]);

  // ─── Caméra ───────────────────────────────────────────────────────────────

  const placer = useCallback(
    (az: number, pol: number, dist: number, cible: number) => {
      const s = Math.sin(pol);
      cam.position.set(Math.sin(az) * s * dist, cible + Math.cos(pol) * dist, Math.cos(az) * s * dist);
      cam.lookAt(0, cible, 0);
      controles.current?.target.set(0, cible, 0);
    },
    [cam]
  );

  const lire = useCallback((): [number, number, number, number] => {
    const c = controles.current;
    if (!c) return [0, Math.PI / 2, 3, 0.45];
    return [c.getAzimuthalAngle(), c.getPolarAngle(), c.getDistance(), c.target.y];
  }, []);

  const viser = useCallback(
    (vers: [number, number, number, number], duree: number) => {
      const de = lire();
      vers[0] = azimutProche(de[0], vers[0]);
      const c = controles.current;
      if (!c) return;
      if (props.current.mouvementReduit || duree === 0) {
        trajet.current = null;
        placer(...vers);
        c.update();
        invalidate();
        return;
      }
      trajet.current = { t0: performance.now(), duree, de, vers };
      invalidate();
    },
    [invalidate, lire, placer]
  );

  const aller = useCallback(
    (v: VueId, duree = 750) => {
      vue.current = v;
      libre.current = false;
      const c = cadrage(v);
      viser([c.azimut, c.polaire, distanceCadrage(c, FOV, aspectUtile), c.cible], duree);
    },
    [aspectUtile, viser]
  );

  useEffect(() => {
    const c = new OrbitControls(cam, gl.domElement);
    c.enablePan = false;
    c.enableDamping = true;
    c.dampingFactor = 0.075;
    c.rotateSpeed = 0.85;
    c.zoomSpeed = 0.7;
    c.minPolarAngle = 0.35;
    c.maxPolarAngle = Math.PI / 2 - 0.035;
    c.minDistance = 0.95;
    c.maxDistance = 4.6;
    // La page doit pouvoir défiler quand le doigt part verticalement ; pincer
    // et tourner restent à la scène.
    gl.domElement.style.touchAction = "pan-y";
    const change = () => invalidate();
    const debut = () => {
      trajet.current = null;
      libre.current = true;
    };
    c.addEventListener("change", change);
    c.addEventListener("start", debut);
    controles.current = c;
    return () => {
      c.removeEventListener("change", change);
      c.removeEventListener("start", debut);
      c.dispose();
      controles.current = null;
    };
  }, [cam, gl, invalidate]);

  // Recadrage au changement de format, sauf si le visiteur a choisi sa vue
  useEffect(() => {
    cam.fov = FOV;
    cam.near = 0.2;
    cam.far = 14;
    // Le baril se cadre dans la partie libre de la scène, sous le cartel et
    // au-dessus des vues : la pellicule est décalée, pas le baril.
    cam.aspect = aspectUtile;
    cam.setViewOffset(size.width, hautile, 0, -marge.haut, size.width, size.height);
    cam.updateProjectionMatrix();
    const c = cadrage(vue.current);
    const dist = distanceCadrage(c, FOV, aspectUtile);
    if (!libre.current) {
      trajet.current = null;
      placer(c.azimut, c.polaire, dist, c.cible);
      controles.current?.update();
    }
    invalidate();
  }, [cam, size, hautile, aspectUtile, marge.haut, placer, invalidate]);

  // Entrée : un quart de tour qui se pose, une seule fois
  const presente = useRef(false);
  useEffect(() => {
    if (!baril || presente.current) return;
    presente.current = true;
    const c = cadrage(vue.current);
    const dist = distanceCadrage(c, FOV, aspectUtile);
    if (!mouvementReduit) {
      placer(c.azimut - 0.75, c.polaire, dist * 1.05, c.cible);
      controles.current?.update();
      viser([c.azimut, c.polaire, dist, c.cible], 1300);
    }
    // Les trois finitions sont compilées d'avance : changer ne doit pas saccader.
    const essais = FINITIONS3.map((f) => new THREE.Mesh(baril, materiaux[f]));
    const temp = new THREE.Scene();
    temp.environment = scene.environment;
    temp.add(sonde.clone(), ...essais);
    gl.compile(temp, cam);
    const id = requestAnimationFrame(() => props.current.onPret());
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baril]);

  useFrame(() => {
    const maintenant = performance.now();
    const t = trajet.current;
    if (t) {
      const k = Math.min(1, (maintenant - t.t0) / t.duree);
      const e = courbeUsinee(k);
      const v = t.de.map((d, i) => d + (t.vers[i] - d) * e) as typeof t.de;
      placer(...v);
      if (k >= 1) trajet.current = null;
      invalidate();
    }
    controles.current?.update();
    const c = teinte.current;
    if (c.t0 >= 0) {
      const k = Math.min(1, (maintenant - c.t0) / 260);
      for (const m of Object.values(materiaux)) m.color.lerpColors(c.depuis, c.cible, courbeUsinee(k));
      if (k >= 1) c.t0 = -1;
      invalidate();
    }
    const az = Math.atan2(cam.position.x, cam.position.z);
    orienterLumieres(scene, sonde, az);
    if (socle.current) socle.current.rotation.y = az;
  });

  // ─── Prise en main des visuels ────────────────────────────────────────────

  useEffect(() => {
    const toile = gl.domElement;
    const cadre = toile.parentElement!;
    const rayon = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let enCours: { zone: ZoneId; dx: number; dy: number; pointeur: number } | null = null;

    const point = (e: PointerEvent) => {
      const r = toile.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      rayon.setFromCamera(ndc, cam);
      return viserVirole(rayon.ray.origin.toArray(), rayon.ray.direction.toArray());
    };
    const touche = (e: PointerEvent) => {
      const { visuels: vs, zoneActive: za } = props.current;
      if (!za) return null;
      const p = point(e);
      if (!p) return null;
      const v = vs.find((x) => toucheVisuel(x.pose, x.ratio, p.x, p.y));
      return v ? { v, p } : null;
    };

    const bas = (e: PointerEvent) => {
      if (!e.isPrimary || e.button > 0) return;
      const h = touche(e);
      if (!h) return;
      e.stopPropagation(); // les contrôles orbitaux ne doivent pas démarrer
      const { pose } = h.v;
      if (pose.zone !== props.current.zoneActive) props.current.onChoisirZone(pose.zone);
      trajet.current = null;
      enCours = { zone: pose.zone, dx: h.p.x - pose.x, dy: h.p.y - pose.y, pointeur: e.pointerId };
      try {
        cadre.setPointerCapture(e.pointerId);
      } catch {
        /* pointeur déjà relâché */
      }
      cadre.style.cursor = "grabbing";
      setPrise(true);
    };
    const bouge = (e: PointerEvent) => {
      if (enCours) {
        if (e.pointerId !== enCours.pointeur) return;
        e.stopPropagation();
        const p = point(e);
        if (p) props.current.onDeplacer(enCours.zone, p.x - enCours.dx, p.y - enCours.dy);
      } else if (e.pointerType === "mouse" && e.buttons === 0) {
        cadre.style.cursor = touche(e) ? "grab" : "";
      }
    };
    const haut = (e: PointerEvent) => {
      if (!enCours || e.pointerId !== enCours.pointeur) return;
      e.stopPropagation();
      enCours = null;
      cadre.style.cursor = "";
      setPrise(false);
    };
    // Sur écran tactile, le geste a déjà été attribué : on empêche la page de
    // défiler uniquement quand le doigt tient un visuel.
    const doigt = (e: TouchEvent) => {
      if (enCours && e.cancelable) e.preventDefault();
    };
    const molette = (e: WheelEvent) => {
      const c = controles.current;
      if (c) c.enableZoom = e.ctrlKey || e.metaKey || props.current.moletteLibre();
    };
    const avantPincement = (e: PointerEvent) => {
      if (e.pointerType === "touch" && controles.current) controles.current.enableZoom = true;
    };
    const perdu = (e: Event) => {
      e.preventDefault();
      props.current.onEchec("contexte");
    };

    const capture = { capture: true };
    cadre.addEventListener("pointerdown", avantPincement, capture);
    cadre.addEventListener("pointerdown", bas, capture);
    cadre.addEventListener("pointermove", bouge, capture);
    cadre.addEventListener("pointerup", haut, capture);
    cadre.addEventListener("pointercancel", haut, capture);
    cadre.addEventListener("touchstart", doigt, { capture: true, passive: false });
    cadre.addEventListener("touchmove", doigt, { capture: true, passive: false });
    cadre.addEventListener("wheel", molette, { capture: true, passive: true });
    toile.addEventListener("webglcontextlost", perdu);
    return () => {
      cadre.removeEventListener("pointerdown", avantPincement, capture);
      cadre.removeEventListener("pointerdown", bas, capture);
      cadre.removeEventListener("pointermove", bouge, capture);
      cadre.removeEventListener("pointerup", haut, capture);
      cadre.removeEventListener("pointercancel", haut, capture);
      cadre.removeEventListener("touchstart", doigt, capture);
      cadre.removeEventListener("touchmove", doigt, capture);
      cadre.removeEventListener("wheel", molette, capture);
      toile.removeEventListener("webglcontextlost", perdu);
    };
  }, [gl, cam]);

  // ─── Commandes exposées ───────────────────────────────────────────────────

  useImperativeHandle(
    ref,
    (): PoigneeScene => ({
      aller,
      zoomer(facteur) {
        const c = controles.current;
        if (!c) return;
        libre.current = true;
        const [az, pol, d, y] = trajet.current?.vers ?? lire();
        viser([az, pol, Math.min(c.maxDistance, Math.max(c.minDistance, d * facteur)), y], 420);
      },
      tourner(radians) {
        libre.current = true;
        const [az, pol, d, y] = trajet.current?.vers ?? lire();
        viser([az + radians, pol, d, y], 420);
      },
      capturer(vues) {
        if (!baril) return null;
        const avant = { p: cam.position.clone(), q: cam.quaternion.clone(), aspect: cam.aspect };
        const contour = scene.getObjectByName("contour");
        if (contour) contour.visible = false;
        for (const m of Object.values(materiaux)) m.color.copy(teinte.current.cible);
        // Plein cadre, sans marges d'interface ; l'ombre est resserrée pour
        // tenir entière dans chaque vignette.
        cam.clearViewOffset();
        cam.aspect = size.width / size.height;
        cam.updateProjectionMatrix();
        socle.current?.scale.setScalar(0.6);

        const planche = (liste: VueId[], L: number, H: number, cible: number, hauteur: number) => {
          const feuille = document.createElement("canvas");
          feuille.width = L * liste.length;
          feuille.height = H;
          const x = feuille.getContext("2d")!;
          x.fillStyle = FOND;
          x.fillRect(0, 0, feuille.width, H);
          x.imageSmoothingQuality = "high";
          const voulu = L / H;
          liste.forEach((v, i) => {
            const c = { ...cadrage(v), cible, hauteur, largeur: hauteur * voulu };
            const d = distanceCadrage(c, FOV, Math.min(cam.aspect, voulu));
            const s = Math.sin(c.polaire);
            cam.position.set(Math.sin(c.azimut) * s * d, c.cible + Math.cos(c.polaire) * d, Math.cos(c.azimut) * s * d);
            cam.lookAt(0, c.cible, 0);
            cam.updateMatrixWorld();
            orienterLumieres(scene, sonde, c.azimut);
            if (socle.current) socle.current.rotation.y = c.azimut;
            gl.render(scene, cam);
            const W0 = gl.domElement.width;
            const H0 = gl.domElement.height;
            const sw = Math.min(W0, H0 * voulu);
            const sh = Math.min(H0, W0 / voulu);
            x.drawImage(gl.domElement, (W0 - sw) / 2, (H0 - sh) / 2, sw, sh, i * L, 0, L, H);
          });
          for (let q = 0.86; q > 0.3; q -= 0.12) {
            const url = feuille.toDataURL("image/jpeg", q);
            if (url.length <= 400 * 1024) return url;
          }
          return null;
        };

        const relecture = planche(vues, 520, 760, 0.452, 1.02);
        // Panier et commande : la face seule, le fût sur ~85 % de la hauteur.
        const panier = planche(["face"], 640, 640, 0.455, 1.07);

        socle.current?.scale.setScalar(1);
        cam.aspect = avant.aspect;
        cam.setViewOffset(size.width, hautile, 0, -marge.haut, size.width, size.height);
        cam.updateProjectionMatrix();
        cam.position.copy(avant.p);
        cam.quaternion.copy(avant.q);
        cam.updateMatrixWorld();
        if (contour) contour.visible = true;
        gl.render(scene, cam);
        invalidate();
        return relecture && panier ? { relecture, panier } : null;
      },
    }),
    [aller, baril, cam, gl, hautile, invalidate, lire, marge.haut, materiaux, scene, size, sonde, viser]
  );

  const visibles = useMemo(
    () => ZONE_IDS.map((z) => visuels.find((v) => v.pose.zone === z)).filter((v) => !!v),
    [visuels]
  );

  return (
    <>
      <primitive object={sonde} />
      <group ref={socle}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0005, 0]} renderOrder={-1}>
          <planeGeometry args={[2.4, 2.4]} />
          <meshBasicMaterial map={ombre} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      {baril && (
        <>
          <mesh geometry={baril} material={materiaux[finition]} />
          {visibles.map((v) => (
            <VisuelPose
              key={v.pose.zone}
              visuel={v}
              finition={finition}
              grain={grain}
              onIllisible={onVisuelIllisible}
            />
          ))}
          {zoneActive && <Contour zone={zoneActive} hex={hex} prise={prise} />}
        </>
      )}
    </>
  );
}

export default function Scene3D(props: PropsScene) {
  return (
    <Canvas
      flat
      dpr={[1, 2]}
      frameloop="demand"
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 0.2, far: 14, position: [0.9, 0.95, 2.6], manual: true }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      style={{ position: "absolute", inset: 0 }}
      aria-hidden
    >
      <Plateau {...props} />
    </Canvas>
  );
}
