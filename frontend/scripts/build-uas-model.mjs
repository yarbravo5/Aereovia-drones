/**
 * Builds the demo UAS (drone) 3D model as a glTF 2.0 GLB file.
 *
 * Three.js is the AUTHORING pipeline: composed primitives (hull, dome, tapered
 * arms, X8 coaxial rotors with duct guards, landing skids, camera gimbal,
 * sensor mast, emissive strobes) are serialized with a minimal glTF writer.
 * At runtime only CesiumJS renders the model - no second render engine.
 *
 * Output: public/models/uas-drone.glb (units: meters, ~1.7 m span).
 * Orientation: glTF forward is +Z (gimbal and nose face +Z).
 */
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from "three";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const outDir = path.join(root, "public", "models");
const outFile = path.join(outDir, "uas-drone.glb");

const M = {
  CARBON: 0,
  GUNMETAL: 1,
  ACCENT: 2,
  ROTOR: 3,
  STROBE_RED: 4,
  STROBE_GREEN: 5,
};

const materials = [
  { name: "carbon", baseColorFactor: [0.043, 0.055, 0.078], metallic: 0.35, roughness: 0.6 },
  { name: "gunmetal", baseColorFactor: [0.17, 0.2, 0.24], metallic: 0.7, roughness: 0.42 },
  { name: "accent", baseColorFactor: [0.145, 0.388, 0.922], metallic: 0.4, roughness: 0.38 },
  { name: "rotor", baseColorFactor: [0.028, 0.033, 0.045], metallic: 0.2, roughness: 0.75 },
  { name: "strobe-red", baseColorFactor: [0.55, 0.04, 0.04], metallic: 0.1, roughness: 0.4, emissive: [1, 0.08, 0.08] },
  { name: "strobe-green", baseColorFactor: [0.04, 0.55, 0.1], metallic: 0.1, roughness: 0.4, emissive: [0.1, 1, 0.25] },
];

const primitives = [];

function addPart(geometry, material) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = new Float32Array(flat.getAttribute("position").array);
  const normal = new Float32Array(flat.getAttribute("normal").array);
  primitives.push({ position, normal, material });
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}

const ARM_DIR = [45, 135, 225, 315].map((d) => (d * Math.PI) / 180);

// --- Central hull ---
addPart(new CylinderGeometry(0.24, 0.27, 0.14, 22).translate(0, 0, 0), M.CARBON);
addPart(new CylinderGeometry(0.24, 0.2, 0.05, 22).translate(0, 0.095, 0), M.CARBON);
addPart(new CylinderGeometry(0.29, 0.29, 0.045, 22).translate(0, -0.085, 0), M.GUNMETAL);
addPart(new SphereGeometry(0.21, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, 0.115, 0), M.ACCENT);
addPart(new BoxGeometry(0.11, 0.075, 0.3).translate(0.225, 0.0, 0), M.GUNMETAL);
addPart(new BoxGeometry(0.11, 0.075, 0.3).translate(-0.225, 0.0, 0), M.GUNMETAL);

// --- Arms, joints, motor pods, X8 rotors and duct guards ---
for (const theta of ARM_DIR) {
  const dx = Math.sin(theta);
  const dz = Math.cos(theta);

  const arm = new CylinderGeometry(0.032, 0.021, 0.74, 10);
  arm.rotateX(Math.PI / 2);
  arm.rotateY(theta);
  arm.translate(dx * 0.4, 0.05, dz * 0.4);
  addPart(arm, M.GUNMETAL);

  addPart(new SphereGeometry(0.052, 12, 8).translate(dx * 0.17, 0.05, dz * 0.17), M.GUNMETAL);

  // Motor pod + cap
  addPart(new CylinderGeometry(0.055, 0.055, 0.1, 14).translate(dx * 0.72, 0.105, dz * 0.72), M.GUNMETAL);
  addPart(new CylinderGeometry(0.021, 0.021, 0.06, 10).translate(dx * 0.72, 0.175, dz * 0.72), M.CARBON);

  // Coaxial X8: crossed blade pair above and below each pod
  for (const [y, mat] of [[0.205, M.ROTOR], [0.055, M.ROTOR]]) {
    addPart(new BoxGeometry(0.024, 0.007, 0.5).translate(dx * 0.72, y, dz * 0.72), mat);
    addPart(new BoxGeometry(0.5, 0.007, 0.024).translate(dx * 0.72, y, dz * 0.72), mat);
  }

  // Duct guard ring
  addPart(
    new TorusGeometry(0.26, 0.009, 8, 30).rotateX(Math.PI / 2).translate(dx * 0.72, 0.14, dz * 0.72),
    M.CARBON,
  );
  // Guard struts
  for (const a of [0, Math.PI / 2]) {
    addPart(
      new BoxGeometry(0.44 * Math.abs(Math.cos(a)) + 0.014, 0.007, 0.44 * Math.abs(Math.sin(a)) + 0.014)
        .translate(dx * 0.72, 0.13, dz * 0.72),
      M.CARBON,
    );
  }
}

// --- Landing skids ---
for (const side of [-1, 1]) {
  addPart(new BoxGeometry(0.055, 0.04, 0.78).translate(side * 0.21, -0.24, 0), M.GUNMETAL);
  for (const fore of [-1, 1]) {
    const strut = new CylinderGeometry(0.016, 0.016, 0.17, 8);
    strut.rotateZ(side * 0.35);
    strut.translate(side * 0.15, -0.16, fore * 0.24);
    addPart(strut, M.GUNMETAL);
  }
}

// --- Front camera gimbal ---
addPart(new BoxGeometry(0.1, 0.06, 0.1).translate(0, -0.13, 0.18), M.CARBON);
addPart(new SphereGeometry(0.078, 16, 12).translate(0, -0.2, 0.2), M.CARBON);
addPart(new CylinderGeometry(0.036, 0.036, 0.07, 12).rotateX(Math.PI / 2).translate(0, -0.2, 0.275), M.ACCENT);
addPart(new CylinderGeometry(0.026, 0.026, 0.016, 12).rotateX(Math.PI / 2).translate(0, -0.2, 0.315), M.ROTOR);

// --- Sensor mast, antenna and strobes ---
addPart(new CylinderGeometry(0.013, 0.013, 0.26, 8).translate(0, 0.26, -0.06), M.CARBON);
addPart(new BoxGeometry(0.012, 0.12, 0.14).translate(0, 0.33, -0.06), M.ACCENT);
addPart(new SphereGeometry(0.024, 10, 8).translate(0, 0.4, -0.06), M.STROBE_RED);
addPart(new SphereGeometry(0.02, 10, 8).translate(0, 0.02, 0.31), M.STROBE_GREEN);
addPart(new SphereGeometry(0.02, 10, 8).translate(0, 0.02, -0.31), M.STROBE_RED);
addPart(new BoxGeometry(0.07, 0.045, 0.12).translate(0, -0.105, 0.05), M.ACCENT);

// --- glTF 2.0 serialization (JSON chunk + BIN chunk) ---
const chunks = [];
let byteLength = 0;
const bufferViews = [];
const accessors = [];

function pushBuffer(typedArray) {
  const bytes = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
  const byteOffset = byteLength;
  chunks.push(bytes);
  byteLength += bytes.length;
  bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length, target: 34 });
  return bufferViews.length - 1;
}

const gltfPrimitives = primitives.map((part) => {
  const posView = pushBuffer(part.position);
  const norView = pushBuffer(part.normal);

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < part.position.length; i += 3) {
    const x = part.position[i], y = part.position[i + 1], z = part.position[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  const posAccessor = {
    bufferView: posView, componentType: 5126, count: part.position.length / 3, type: "VEC3",
    min: [minX, minY, minZ], max: [maxX, maxY, maxZ],
  };
  const norAccessor = {
    bufferView: norView, componentType: 5126, count: part.normal.length / 3, type: "VEC3",
  };
  accessors.push(posAccessor, norAccessor);
  return {
    attributes: { POSITION: accessors.indexOf(posAccessor), NORMAL: accessors.indexOf(norAccessor) },
    material: part.material,
  };
});

const gltf = {
  asset: { version: "2.0", generator: "Aereovia UAS X8 model builder (three.js + minimal glTF writer)" },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: "uas-drone-x8", mesh: 0 }],
  meshes: [{ name: "uas-drone-x8", primitives: gltfPrimitives }],
  materials: materials.map((m) => ({
    name: m.name,
    pbrMetallicRoughness: {
      baseColorFactor: m.baseColorFactor,
      metallicFactor: m.metallic,
      roughnessFactor: m.roughness,
      ...(m.emissive ? { emissiveFactor: m.emissive } : {}),
    },
  })),
  accessors,
  bufferViews,
  buffers: [{ byteLength }],
};

const jsonBytes = Buffer.from(JSON.stringify(gltf), "utf8");
const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
const binPad = (4 - (byteLength % 4)) % 4;
const jsonLen = jsonBytes.length + jsonPad;
const binLen = byteLength + binPad;
const total = 12 + 8 + jsonLen + 8 + binLen;

const glb = Buffer.alloc(total);
glb.write("glTF", 0, "ascii");
glb.writeUInt32LE(2, 4);
glb.writeUInt32LE(total, 8);
glb.writeUInt32LE(jsonLen, 12);
glb.write("JSON", 16, "ascii");
jsonBytes.copy(glb, 20);
glb.fill(0x20, 20 + jsonBytes.length, 20 + jsonLen);
const binHeaderAt = 12 + 8 + jsonLen;
glb.writeUInt32LE(binLen, binHeaderAt);
glb.write("BIN", binHeaderAt + 4, "ascii");
let binAt = binHeaderAt + 8;
for (const chunk of chunks) {
  chunk.copy(glb, binAt);
  binAt += chunk.length;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, glb);
console.log(`[build-uas-model] wrote ${outFile} (${glb.length} bytes, ${primitives.length} primitives)`);