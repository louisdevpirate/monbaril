/**
 * Allège le modèle Blender du fondateur pour le configurateur.
 *
 *   node scripts/optimiser-baril.mjs
 *
 * Entrée : public/models/baril-source.glb (jamais modifié)
 * Sorties :
 *  - public/models/baril.glb — cotes réelles en mètres (910 × 590 mm), sol à y = 0,
 *    sans UV ni matériau (posés par le configurateur), EXT_meshopt_compression ;
 *  - src/components/configurateur/profil.json — rayon de la virole selon
 *    l'altitude, pour poser les visuels sur la tôle sans flotter ni pénétrer.
 *
 * Aucun triangle n'est supprimé : la quantification est de 1/32 mm, sous
 * l'épaisseur d'une couche de poudre.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { MeshoptEncoder } from "meshoptimizer";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(RACINE, "public/models/baril-source.glb");
const SORTIE = join(RACINE, "public/models/baril.glb");
const PROFIL = join(RACINE, "src/components/configurateur/profil.json");

const HAUTEUR_MM = 910;
const DIAMETRE_MM = 590;
/** Pas de quantification : 1/32 mm (910 × 32 = 29 120, tient en int16). */
const PAS = 32;

// ─── Lecture ────────────────────────────────────────────────────────────────
const glb = readFileSync(SOURCE);
const longueurJson = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + longueurJson).toString("utf8"));
const bin = glb.subarray(20 + longueurJson + 8);

function accesseur(i) {
  const a = gltf.accessors[i];
  const v = gltf.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
  const debut = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return new Type(bin.buffer.slice(debut, debut + a.count * n * Type.BYTES_PER_ELEMENT));
}

const prim = gltf.meshes[0].primitives[0];
const pos = accesseur(prim.attributes.POSITION);
const nor = accesseur(prim.attributes.NORMAL);
const indices = Uint32Array.from(accesseur(prim.indices));
const nb = pos.length / 3;

// ─── Mise aux cotes réelles ─────────────────────────────────────────────────
const { min, max } = gltf.accessors[prim.attributes.POSITION];
const sy = HAUTEUR_MM / (max[1] - min[1]);
const sr = DIAMETRE_MM / (max[0] - min[0]);

const mm = new Float32Array(pos.length);
const normales = new Float32Array(nb * 4);
for (let i = 0; i < nb; i++) {
  mm[i * 3] = pos[i * 3] * sr;
  mm[i * 3 + 1] = (pos[i * 3 + 1] - min[1]) * sy;
  mm[i * 3 + 2] = pos[i * 3 + 2] * sr;
  // L'échelle n'est pas uniforme (1,8 % d'écart) : inverse transposée.
  const x = nor[i * 3] / sr, y = nor[i * 3 + 1] / sy, z = nor[i * 3 + 2] / sr;
  const l = Math.hypot(x, y, z) || 1;
  // Pourtour du fond supérieur : 32 sommets d'un côté, 128 de l'autre. Les
  // normales interpolées y dessinaient des festons ; le fond est plan, on le dit.
  const r = Math.hypot(mm[i * 3], mm[i * 3 + 2]);
  const fond = r < 282 && mm[i * 3 + 1] > 902 && mm[i * 3 + 1] < 907 && y / l > 0.85;
  normales.set(fond ? [0, 1, 0, 0] : [x / l, y / l, z / l, 0], i * 4);
}

// ─── Profil de la virole (hors fonds sertis) ────────────────────────────────
const anneaux = new Map();
for (let i = 0; i < nb; i++) {
  const y = mm[i * 3 + 1];
  if (y < 8 || y > 892) continue;
  const cle = Math.round(y * 10) / 10;
  const r = Math.hypot(mm[i * 3], mm[i * 3 + 2]);
  anneaux.set(cle, Math.max(anneaux.get(cle) ?? 0, r));
}
const profil = [...anneaux].sort((a, b) => a[0] - b[0]).map(([y, r]) => [y, Math.round(r * 100) / 100]);
mkdirSync(dirname(PROFIL), { recursive: true });
writeFileSync(PROFIL, JSON.stringify(profil) + "\n");

// ─── Compression ────────────────────────────────────────────────────────────
await MeshoptEncoder.ready;
const [remap, uniques] = MeshoptEncoder.reorderMesh(indices, true, true);

const q = new Int16Array(uniques * 4);
const n4 = new Float32Array(uniques * 4);
for (let i = 0; i < nb; i++) {
  const j = remap[i];
  if (j === 0xffffffff) continue;
  for (let k = 0; k < 3; k++) q[j * 4 + k] = Math.round(mm[i * 3 + k] * PAS);
  for (let k = 0; k < 4; k++) n4[j * 4 + k] = normales[i * 4 + k];
}
// 12 bits par axe : sous 8 bits les reflets du brillant ondulent.
const oct = MeshoptEncoder.encodeFilterOct(n4, uniques, 8, 12);
const idx = uniques > 65535 ? indices : Uint16Array.from(indices);
const tailleIdx = idx.BYTES_PER_ELEMENT;

const octets = (t) => new Uint8Array(t.buffer, t.byteOffset, t.byteLength);
const flux = [
  { data: MeshoptEncoder.encodeGltfBuffer(octets(q), uniques, 8, "ATTRIBUTES"), count: uniques, stride: 8, mode: "ATTRIBUTES", filter: "NONE", target: 34962 },
  { data: MeshoptEncoder.encodeGltfBuffer(octets(oct), uniques, 8, "ATTRIBUTES"), count: uniques, stride: 8, mode: "ATTRIBUTES", filter: "OCTAHEDRAL", target: 34962 },
  { data: MeshoptEncoder.encodeGltfBuffer(octets(idx), idx.length, tailleIdx, "TRIANGLES"), count: idx.length, stride: tailleIdx, mode: "TRIANGLES", filter: "NONE", target: 34963 },
];

let curseur = 0, curseurRepli = 0;
const morceaux = [];
const bufferViews = flux.map((f) => {
  const pad = (4 - (f.data.length % 4)) % 4;
  const vue = {
    buffer: 1,
    byteOffset: curseurRepli,
    byteLength: f.count * f.stride,
    ...(f.mode === "ATTRIBUTES" ? { byteStride: f.stride } : {}),
    target: f.target,
    extensions: {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset: curseur,
        byteLength: f.data.length,
        byteStride: f.stride,
        count: f.count,
        mode: f.mode,
        ...(f.filter === "NONE" ? {} : { filter: f.filter }),
      },
    },
  };
  morceaux.push(Buffer.from(f.data), Buffer.alloc(pad));
  curseur += f.data.length + pad;
  curseurRepli += Math.ceil((f.count * f.stride) / 4) * 4;
  return vue;
});

const bornes = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
for (let i = 0; i < uniques; i++)
  for (let k = 0; k < 3; k++) {
    bornes[0][k] = Math.min(bornes[0][k], q[i * 4 + k]);
    bornes[1][k] = Math.max(bornes[1][k], q[i * 4 + k]);
  }

const echelle = 1 / (PAS * 1000); // mètres
const doc = {
  asset: { version: "2.0", generator: "monbaril/optimiser-baril" },
  extensionsUsed: ["KHR_mesh_quantization", "EXT_meshopt_compression"],
  extensionsRequired: ["KHR_mesh_quantization", "EXT_meshopt_compression"],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: "Baril", mesh: 0, scale: [echelle, echelle, echelle] }],
  meshes: [{ name: "Baril", primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
  accessors: [
    { bufferView: 0, componentType: 5122, count: uniques, type: "VEC3", min: bornes[0], max: bornes[1] },
    { bufferView: 1, componentType: 5122, normalized: true, count: uniques, type: "VEC3" },
    { bufferView: 2, componentType: tailleIdx === 2 ? 5123 : 5125, count: idx.length, type: "SCALAR" },
  ],
  bufferViews,
  buffers: [
    { byteLength: curseur },
    { byteLength: curseurRepli, extensions: { EXT_meshopt_compression: { fallback: true } } },
  ],
};

let json = Buffer.from(JSON.stringify(doc));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const corps = Buffer.concat(morceaux);
const entete = Buffer.alloc(20);
entete.write("glTF", 0);
entete.writeUInt32LE(2, 4);
entete.writeUInt32LE(28 + json.length + corps.length, 8);
entete.writeUInt32LE(json.length, 12);
entete.write("JSON", 16);
const enteteBin = Buffer.alloc(8);
enteteBin.writeUInt32LE(corps.length, 0);
enteteBin.write("BIN\0", 4);
writeFileSync(SORTIE, Buffer.concat([entete, json, enteteBin, corps]));

console.log(`Source : ${(glb.length / 1024).toFixed(0)} Ko, ${nb} sommets, ${indices.length / 3} triangles`);
console.log(`Sortie : ${((28 + json.length + corps.length) / 1024).toFixed(0)} Ko, ${uniques} sommets`);
console.log(`Profil : ${profil.length} anneaux, rayon ${Math.min(...profil.map((p) => p[1]))} à ${Math.max(...profil.map((p) => p[1]))} mm`);
