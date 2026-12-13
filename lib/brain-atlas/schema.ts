import { z } from "zod";
export const evidenceSchema = z.enum(["anatomy", "review", "model"]);
export const referenceSchema = z.object({
  id: z.string(),
  title: z.string(),
  citation: z.string(),
  url: z.string().url(),
  kind: z.enum(["textbook", "review", "study", "atlas"]),
  reviewedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export const structureSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(["cortex", "deep", "tracts", "hindbrain", "body"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  anatomy: z.string(),
  functions: z.string(),
  psychology: z.string(),
  lesions: z.string(),
  connections: z.array(z.string()),
  references: z.array(z.string()).min(1),
  geometry: z.enum(["surface", "approximate", "schematic", "group"]),
  children: z.array(z.string()).default([]),
  limitations: z.string(),
  reviewedAt: z.string(),
});
export type AtlasStructure = z.infer<typeof structureSchema>;
export const scenarioSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  network: z.array(z.string()).min(2),
  steps: z
    .array(
      z.object({
        title: z.string(),
        text: z.string(),
        nodes: z.array(z.string()),
      }),
    )
    .min(2),
  references: z.array(z.string()).min(1),
  limitations: z.string(),
  evidence: evidenceSchema,
  reviewedAt: z.string(),
});
export type AtlasScenario = z.infer<typeof scenarioSchema>;
export const transmitterSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  mechanism: z.string(),
  receptors: z.string(),
  clearance: z.string(),
  projections: z.string(),
  functions: z.string(),
  limits: z.string(),
  references: z.array(z.string()).min(1),
  network: z.array(z.string()).min(2),
  routes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      from: z.string(),
      to: z.string(),
      detail: z.string(),
    }),
  ),
  reviewedAt: z.string(),
});
export type AtlasTransmitter = z.infer<typeof transmitterSchema>;
export const conditionSchema = z.object({
  id: z.string(),
  name: z.string(),
  network: z.array(z.string()).min(1),
  usual: z.string(),
  altered: z.string(),
  limitations: z.string(),
  references: z.array(z.string()).min(1),
  reviewedAt: z.string(),
});
export type AtlasCondition = z.infer<typeof conditionSchema>;

export const geometrySchema = z.object({
  id: z.string(),
  hemisphere: z.enum(["left", "right", "midline"]),
  center: z.tuple([
    z.number().finite(),
    z.number().finite(),
    z.number().finite(),
  ]),
  size: z.tuple([
    z.number().nonnegative(),
    z.number().nonnegative(),
    z.number().nonnegative(),
  ]),
});
