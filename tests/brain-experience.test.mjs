import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
const require = createRequire(import.meta.url),
  ts = require("typescript"),
  root = fileURLToPath(new URL("..", import.meta.url)),
  modules = new Map();
function load(relative) {
  const file = path.resolve(root, relative);
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  if (file.endsWith(".json"))
    return (mod.exports = JSON.parse(fs.readFileSync(file, "utf8")));
  const output = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const local = (name) =>
    name === "three"
      ? THREE
      : name.startsWith(".")
        ? load(
            path.relative(
              root,
              path.resolve(
                path.dirname(file),
                name + (path.extname(name) ? "" : ".ts"),
              ),
            ),
          )
        : name.startsWith("@/")
          ? load(name.slice(2) + (path.extname(name) ? "" : ".ts"))
          : require(name);
  new Function("require", "module", "exports", output)(local, mod, mod.exports);
  return mod.exports;
}
const { STRUCTURES, structureIds } = load("lib/brain-atlas/structures.ts"),
  {
    validateAtlasIntegrity,
    viewSchema,
    DEFAULT_VIEW,
    SLICE_NORMALS,
    shiftedCenter,
    searchStructures,
  } = load("lib/brain-atlas/state.ts");
const { SCENARIOS } = load("lib/brain-atlas/scenarios.ts"),
  { TRANSMITTERS } = load("lib/brain-atlas/transmitters.ts"),
  { CONDITIONS } = load("lib/brain-atlas/conditions.ts");
const { classifyAtlasNode } = load("lib/brain-atlas/segmentation.ts");
function glb(name) {
  const b = fs.readFileSync(path.join(root, "public/models", name));
  return {
    b,
    json: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()),
  };
}
test("all atlas content, scenario steps, routes, bibliography and mesh identifiers resolve", () => {
  assert.deepEqual(validateAtlasIntegrity(), []);
  assert.ok(STRUCTURES.length >= 30);
  assert.equal(SCENARIOS.length, 13);
  assert.equal(TRANSMITTERS.length, 7);
  assert.equal(CONDITIONS.length, 8);
});
test("LOD preserves independent hemisphere structure IDs, normals and compression under budget", () => {
  for (const tier of ["mobile", "desktop"]) {
    const { b, json } = glb(`atlas-${tier}.glb`);
    assert.ok(b.length < 1500000);
    assert.ok(json.extensionsRequired.includes("KHR_draco_mesh_compression"));
    const nodes = json.nodes.filter((n) => n.mesh !== undefined);
    assert.ok(nodes.length >= 50 && nodes.length <= 80);
    for (const id of [
      "hippocampus",
      "amygdala",
      "insula",
      "accumbens",
      "motor",
      "somatosensory",
    ])
      for (const side of ["left", "right"])
        assert.ok(
          nodes.some(
            (n) => n.extras.structureId === id && n.extras.hemisphere === side,
          ),
          id + ":" + side,
        );
    for (const mesh of json.meshes)
      for (const p of mesh.primitives)
        assert.ok(p.attributes.NORMAL !== undefined);
  }
});
test("nominal classification avoids insula/temporal, basal/thalamic and motor/frontal conflation", () => {
  for (const [name, id] of [
    ["Insula (Subcentral gyrus and ant. and post. sulci*).l", "insula"],
    ["Precentral gyrus.r", "motor"],
    ["Postcentral gyrus.l", "somatosensory"],
    ["Basolateral complex.l", "amygdala"],
    ["Caudate nucleus.r", "caudate"],
    ["Anterior nuclei of thalamus.l", "thalamus"],
    ["Subthalamic nucleus.l", "subthalamic"],
    ["Orbital gyri.r", "pfc-orbitofrontal"],
  ])
    assert.equal(classifyAtlasNode(name), id);
  assert.equal(classifyAtlasNode("Vagus nerve (X).l"), null);
  assert.ok(structureIds("frontal").includes("motor"));
});
test("slice normals match original glTF anatomy and separated left remains positive X", () => {
  assert.deepEqual(SLICE_NORMALS, {
    sagittal: [1, 0, 0],
    coronal: [0, 0, 1],
    axial: [0, 1, 0],
  });
  assert.deepEqual(
    shiftedCenter([0.2, 0.3, 0.4], "left", 0.5),
    [0.7, 0.3, 0.4],
  );
  assert.deepEqual(
    shiftedCenter([-0.2, 0.3, 0.4], "right", 0.5),
    [-0.7, 0.3, 0.4],
  );
  assert.deepEqual(shiftedCenter([0, 0.3, 0.4], "midline", 0.5), [0, 0.3, 0.4]);
  assert.ok(viewSchema.safeParse(DEFAULT_VIEW).success);
  assert.equal(
    viewSchema.safeParse({ ...DEFAULT_VIEW, opacity: 3 }).success,
    false,
  );
  const plane = new THREE.Plane(
    new THREE.Vector3(...SLICE_NORMALS.sagittal),
    -0.2,
  );
  assert.ok(plane.distanceToPoint(new THREE.Vector3(0.4, 0, 0)) > 0);
  assert.ok(plane.distanceToPoint(new THREE.Vector3(0, 0, 0)) < 0);
});
test("search handles accents, categories and absent data without changing content", () => {
  assert.ok(searchStructures("insula").some((s) => s.id === "insula"));
  assert.ok(searchStructures("hipocampo", "deep").length);
  assert.equal(searchStructures("hipocampo", "cortex").length, 0);
  assert.equal(searchStructures("no-existe-123").length, 0);
});
test("dopamine has four named routes and clearance distinguishes ACh and peptides", () => {
  const d = TRANSMITTERS.find((t) => t.id === "dopamine");
  assert.equal(d.routes.length, 4);
  assert.ok(
    d.routes.some(
      (r) => r.id === "tuberoinfundibular" && /portal/.test(r.detail),
    ),
  );
  assert.match(
    TRANSMITTERS.find((t) => t.id === "acetylcholine").clearance,
    /Hidrólisis/,
  );
  assert.match(
    TRANSMITTERS.find((t) => t.id === "endorphins").clearance,
    /peptidasas/,
  );
  assert.ok(
    STRUCTURES.find((s) => s.id === "spinal-cord").geometry === "schematic",
  );
});
test("reduced mobile tiers choose compact segmented model and do not request bloom", () => {
  const { chooseBrainQuality } = load("components/brain/brain-quality.ts");
  assert.equal(
    chooseBrainQuality(true, 4).modelPath,
    "/models/atlas-mobile.glb",
  );
  assert.equal(chooseBrainQuality(true).maxDpr, 1);
  assert.equal(chooseBrainQuality(true, 8).maxDpr, 1.5);
  assert.equal(chooseBrainQuality(false, 8).bloom, false);
});
test("holographic shader preserves geometry by disabling glitch and motion when requested", () => {
  const { applyBrainHologram, hologramSettings } = load(
    "components/brain/brain-hologram-material.ts",
  );
  assert.equal(hologramSettings.glitchIntensity, 0);
  const material = new THREE.MeshPhysicalMaterial();
  applyBrainHologram(
    material,
    { time: { value: 0 }, reveal: { value: 1 } },
    true,
  );
  const u = material.userData.hologramUniforms;
  assert.equal(u.uScanlineSpeed.value, 0);
  assert.equal(u.uGlitchIntensity.value, 0);
  material.dispose();
});

test("owned GPU resources are disposed once even across shared meshes", () => {
  const { disposeAtlas } = load("lib/brain-atlas/resources.ts");
  const scene = new THREE.Group(),
    geometry = new THREE.BoxGeometry(),
    texture = new THREE.Texture(),
    a = new THREE.MeshBasicMaterial({ map: texture }),
    b = new THREE.MeshBasicMaterial({ map: texture });
  const disposed = { geometry: 0, texture: 0, a: 0, b: 0 };
  for (const [item, key] of [
    [geometry, "geometry"],
    [texture, "texture"],
    [a, "a"],
    [b, "b"],
  ])
    item.addEventListener("dispose", () => disposed[key]++);
  scene.add(new THREE.Mesh(geometry, a), new THREE.Mesh(geometry, b));
  disposeAtlas(scene);
  assert.deepEqual(disposed, { geometry: 1, texture: 1, a: 1, b: 1 });
});
