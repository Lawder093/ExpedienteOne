import { z } from "zod";
import geometrySource from "./geometry.json";
import { geometrySchema } from "./schema";
const geometry = z.array(geometrySchema).parse(geometrySource);
import { STRUCTURES, STRUCTURE_BY_ID, structureIds } from "./structures";
import { SCENARIOS } from "./scenarios";
import { TRANSMITTERS } from "./transmitters";
import { CONDITIONS } from "./conditions";
import { REFERENCE_BY_ID } from "./references";
export type AtlasMode =
  | "anatomy"
  | "networks"
  | "transmission"
  | "body"
  | "conditions";
export type AtlasScale = "brain" | "neuron" | "synapse";
export type AtlasSlice = "none" | "sagittal" | "coronal" | "axial";
export type AtlasLayer = "all" | "cortex" | "deep" | "tracts";
export const viewSchema = z.object({
  opacity: z.number().min(0.08).max(1),
  separation: z.number().min(0).max(0.6),
  slice: z.enum(["none", "sagittal", "coronal", "axial"]),
  sliceOffset: z.number().min(-1.4).max(1.4),
  layer: z.enum(["all", "cortex", "deep", "tracts"]),
  hemisphere: z.enum(["both", "left", "right"]),
  isolate: z.boolean(),
});
export type AtlasView = z.infer<typeof viewSchema>;
export const DEFAULT_VIEW: AtlasView = {
  opacity: 0.65,
  separation: 0,
  slice: "none",
  sliceOffset: 0,
  layer: "all",
  hemisphere: "both",
  isolate: false,
};
export const SLICE_NORMALS: Record<
  Exclude<AtlasSlice, "none">,
  [number, number, number]
> = { sagittal: [1, 0, 0], coronal: [0, 0, 1], axial: [0, 1, 0] };
export function shiftedCenter(
  center: readonly number[],
  side: string,
  separation: number,
): [number, number, number] {
  return [
    center[0] +
      (side === "left" ? separation : side === "right" ? -separation : 0),
    center[1],
    center[2],
  ];
}
export function selectedPoint(
  id: string,
  separation = 0,
): [number, number, number] | null {
  const ids = structureIds(id),
    matches = geometry.filter((g) => ids.includes(g.id));
  if (!matches.length) return null;
  // Una mitad evita centrar conexiones en el vacío interhemisférico; no es un origen fisiológico.
  const g = matches.find((g) => g.hemisphere === "left") || matches[0];
  return shiftedCenter(g.center, g.hemisphere, separation);
}
export function searchStructures(query: string, category = "all") {
  const normalized = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return STRUCTURES.filter(
    (s) =>
      (category === "all" || s.category === category) &&
      normalized(s.name + " " + s.anatomy).includes(normalized(query.trim())),
  );
}
export function validateAtlasIntegrity() {
  const errors: string[] = [];
  for (const items of [STRUCTURES, SCENARIOS, TRANSMITTERS, CONDITIONS]) {
    const ids = new Set<string>();
    for (const item of items) {
      if (ids.has(item.id)) errors.push("duplicate:" + item.id);
      ids.add(item.id);
      for (const ref of item.references)
        if (!REFERENCE_BY_ID[ref]) errors.push("reference:" + ref);
    }
  }
  for (const s of STRUCTURES)
    for (const id of [...s.children, ...s.connections])
      if (!STRUCTURE_BY_ID[id]) errors.push("structure:" + id);
  for (const s of [...SCENARIOS, ...TRANSMITTERS, ...CONDITIONS])
    for (const id of s.network)
      if (!STRUCTURE_BY_ID[id]) errors.push("network:" + id);
  for (const s of SCENARIOS)
    for (const step of s.steps)
      for (const id of step.nodes)
        if (!s.network.includes(id)) errors.push("step:" + s.id + ":" + id);
  for (const t of TRANSMITTERS)
    for (const r of t.routes)
      for (const id of [r.from, r.to])
        if (!STRUCTURE_BY_ID[id]) errors.push("route:" + id);
  for (const g of geometry)
    if (!STRUCTURE_BY_ID[g.id]) errors.push("geometry:" + g.id);
  for (const s of STRUCTURES)
    if (
      s.geometry !== "schematic" &&
      !geometry.some((g) => structureIds(s.id).includes(g.id))
    )
      errors.push("missing-geometry:" + s.id);
  return errors;
}
