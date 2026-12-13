/** Contornos envolventes 2D derivados de las mallas. No son cortes de RM. */
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
  tools = createRequire(
    path.join(
      process.env.BRAIN_TOOLS_ROOT ||
        "/private/tmp/microrealidades-atlas-tools",
      "package.json",
    ),
  );
const { NodeIO } = await import(tools.resolve("@gltf-transform/core"));
const { ALL_EXTENSIONS } = await import(
  tools.resolve("@gltf-transform/extensions")
);
const draco = tools("draco3dgltf");
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "draco3d.decoder": await draco.createDecoderModule(),
  });
const doc = await io.read(path.join(root, "public/models/atlas-desktop.glb"));
const maps = [];
function hull(points) {
  const sorted = [
    ...new Map(points.map((p) => [p.join(","), p])).values(),
  ].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  let lower = [],
    upper = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0)
      lower.pop();
    lower.push(p);
  }
  for (const p of sorted.toReversed()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0)
      upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const points = [];
  for (const primitive of mesh.listPrimitives()) {
    const p = primitive.getAttribute("POSITION").getArray();
    for (let i = 0; i < p.length; i += 3)
      points.push([
        +(p[i] * 100 + 170).toFixed(2),
        +(150 - p[i + 1] * 100).toFixed(2),
      ]);
  }
  const polygon = hull(points);
  maps.push({
    ...node.getExtras(),
    path: polygon.map((p, i) => (i ? "L" : "M") + p.join(" ")).join(" ") + "Z",
  });
}
await fs.writeFile(
  path.join(root, "lib/brain-atlas/map.json"),
  JSON.stringify(
    maps.map(({ structureId, hemisphere, path }) => ({
      id: structureId,
      hemisphere,
      path,
    })),
  ),
);
