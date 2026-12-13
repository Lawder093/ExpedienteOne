/** Development-only: derive independently selectable meshes; never overwrite the source GLB. */
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(path.join(root, "package.json"));
const tools = createRequire(
  path.join(
    process.env.BRAIN_TOOLS_ROOT || "/private/tmp/microrealidades-atlas-tools",
    "package.json",
  ),
);
const { NodeIO, Document } = await import(
  tools.resolve("@gltf-transform/core")
);
const { ALL_EXTENSIONS } = await import(
  tools.resolve("@gltf-transform/extensions")
);
const { weld, simplifyPrimitive, prune, draco } = await import(
  tools.resolve("@gltf-transform/functions")
);
const { MeshoptSimplifier } = await import(tools.resolve("meshoptimizer"));
const draco3d = tools("draco3dgltf");
const ts = req("typescript");
const mod = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(
    await fs.readFile(
      path.join(root, "lib/brain-atlas/segmentation.ts"),
      "utf8",
    ),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } },
  ).outputText,
)(mod, mod.exports);
const { classifyAtlasNode, sourceHemisphere } = mod.exports;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "draco3d.decoder": await draco3d.createDecoderModule(),
    "draco3d.encoder": await draco3d.createEncoderModule(),
  });
await MeshoptSimplifier.ready;
const source = await io.read(path.join(root, "public/models/brain.glb"));
const groups = new Map(),
  bounds = new THREE.Box3(),
  point = new THREE.Vector3();
for (const node of source.getRoot().listNodes()) {
  const mesh = node.getMesh(),
    id = classifyAtlasNode(node.getName());
  if (!mesh || !id) continue;
  const side = sourceHemisphere(node.getName()),
    key = id + ":" + side;
  let g = groups.get(key);
  if (!g) {
    g = {
      id,
      side,
      positions: [],
      normals: [],
      uv: [],
      indices: [],
      names: [],
    };
    groups.set(key, g);
  }
  const matrix = new THREE.Matrix4().fromArray(node.getWorldMatrix()),
    normal = new THREE.Matrix3().getNormalMatrix(matrix);
  g.names.push(node.getName());
  for (const primitive of mesh.listPrimitives()) {
    const p = primitive.getAttribute("POSITION"),
      n = primitive.getAttribute("NORMAL"),
      uv = primitive.getAttribute("TEXCOORD_0"),
      offset = g.positions.length / 3;
    for (let i = 0; i < p.getCount(); i++) {
      point.fromArray(p.getArray(), i * 3).applyMatrix4(matrix);
      g.positions.push(...point.toArray());
      if (!["other-tracts", "corticospinal"].includes(id))
        bounds.expandByPoint(point);
      if (n) point.fromArray(n.getArray(), i * 3).applyNormalMatrix(normal);
      else point.set(0, 1, 0);
      g.normals.push(...point.toArray());
      g.uv.push(uv?.getArray()[i * 2] ?? 0, uv?.getArray()[i * 2 + 1] ?? 0);
    }
    for (const i of primitive.getIndices()?.getArray() ??
      Array.from({ length: p.getCount() }, (_, i) => i))
      g.indices.push(i + offset);
  }
}
const center = bounds.getCenter(new THREE.Vector3()),
  scale = 1.35 / bounds.getBoundingSphere(new THREE.Sphere()).radius;
const report = {
  version: 1,
  source: "/models/brain.glb",
  license: "CC-BY-SA-4.0",
  reviewedAt: "2026-12-08",
  coordinateSystem:
    "Original glTF transforms baked; uniform translation and scaling only. L/R from source names, not inferred.",
  variants: {},
  structures: {},
};
for (const tier of ["desktop", "mobile"]) {
  const doc = new Document(),
    buffer = doc.createBuffer(),
    scene = doc.createScene("Microrealidades / Atlas / " + tier);
  let triangles = 0;
  for (const [key, g] of groups) {
    const positions = new Float32Array(g.positions.length),
      box = new THREE.Box3();
    for (let i = 0; i < g.positions.length; i += 3) {
      point.fromArray(g.positions, i).sub(center).multiplyScalar(scale);
      positions.set(point.toArray(), i);
      box.expandByPoint(point);
    }
    const accessor = (type, array) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const primitive = doc
      .createPrimitive()
      .setAttribute("POSITION", accessor("VEC3", positions))
      .setAttribute("NORMAL", accessor("VEC3", new Float32Array(g.normals)))
      .setAttribute("TEXCOORD_0", accessor("VEC2", new Float32Array(g.uv)))
      .setIndices(accessor("SCALAR", new Uint32Array(g.indices)))
      .setMaterial(doc.createMaterial(g.id).setDoubleSided(true));
    const before = g.indices.length / 3;
    const target =
      (g.id === "cerebellum" ? 18000 : g.id === "white-matter" ? 12000 : 6000) *
      (tier === "mobile" ? 0.36 : 1);
    scene.addChild(
      doc
        .createNode(key)
        .setMesh(doc.createMesh(key).addPrimitive(primitive))
        .setExtras({
          structureId: g.id,
          hemisphere: g.side,
          sourceStructures: g.names,
        }),
    );
    if (tier === "desktop")
      report.structures[key] = {
        id: g.id,
        hemisphere: g.side,
        sourceNames: g.names,
        center: box.getCenter(new THREE.Vector3()).toArray(),
        size: box.getSize(new THREE.Vector3()).toArray(),
      };
    await doc.transform(weld());
    simplifyPrimitive(primitive, {
      simplifier: MeshoptSimplifier,
      ratio: Math.min(1, target / before),
      error: tier === "mobile" ? 0.006 : 0.002,
      lockBorder: true,
    });
    triangles += primitive.getIndices().getCount() / 3;
  }
  await doc.transform(
    prune({ keepAttributes: true }),
    draco({
      method: "edgebreaker",
      encodeSpeed: 5,
      decodeSpeed: 5,
      quantizePosition: 14,
      quantizeNormal: 10,
      quantizeTexcoord: 12,
    }),
  );
  const file = path.join(root, `public/models/atlas-${tier}.glb`);
  await io.write(file, doc);
  const bytes = (await fs.stat(file)).size;
  report.variants[tier] = { bytes, triangles, meshes: groups.size };
  console.log(tier, report.variants[tier]);
  if (tier === "mobile" && bytes > 1500000)
    throw Error("Mobile geometry exceeds 1.5 MB");
}
await fs.writeFile(
  path.join(root, "public/models/atlas-manifest.json"),
  JSON.stringify(report, null, 2) + "\n",
);

await fs.writeFile(
  path.join(root, "lib/brain-atlas/geometry.json"),
  JSON.stringify(
    Object.values(report.structures).map(
      ({ id, hemisphere, center, size }) => ({ id, hemisphere, center, size }),
    ),
  ),
);
