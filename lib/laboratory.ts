import { z } from "zod";

const option = z.object({ value: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,19}$/), label: z.string().trim().min(1).max(1500), score: z.number().int().min(1).max(5).optional() }).strict();
export const laboratoryDefinition = z.object({
  title: z.string().trim().min(3).max(200),
  instructions: z.string().trim().min(1).max(5000),
  notes: z.string().max(10000),
  items: z.array(z.object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
    prompt: z.string().trim().min(1).max(3000),
    dimension: z.string().trim().min(1).max(120),
    type: z.enum(["likert", "choice", "scored_choice"]),
    reverse: z.boolean(),
    options: z.array(option).max(8),
    key: z.string().max(20).optional(),
  }).strict()).min(2).max(100),
}).strict().superRefine((value, ctx) => {
  if (new Set(value.items.map(item => item.id)).size !== value.items.length)
    ctx.addIssue({ code: "custom", message: "Los identificadores de reactivos deben ser únicos." });
  for (const item of value.items) {
    if (item.type === "likert") {
      if (item.options.length || item.key !== undefined) ctx.addIssue({ code: "custom", message: `${item.id}: Likert utiliza la escala fija 1–5, sin clave.` });
    } else if (item.options.length < 2 || new Set(item.options.map(o => o.value)).size !== item.options.length ||
      (item.type === "choice" && !item.options.some(o => o.value === item.key)) ||
      (item.type === "scored_choice" && (item.key !== undefined || item.options.some(o => o.score === undefined))) || item.reverse) {
      ctx.addIssue({ code: "custom", message: `${item.id}: revisa alternativas, clave y puntuaciones.` });
    }
  }
});
export type LabDefinition = z.infer<typeof laboratoryDefinition>;
export type LabAnswer = string | number | null;

/** Matriz original; nunca imputa omisiones ni mezcla revisiones. */
export function validateLabRows(definition: LabDefinition, input: unknown): LabAnswer[][] {
  if (!Array.isArray(input) || input.length < 1 || input.length > 1000) throw new Error("Utiliza entre 1 y 1,000 filas.");
  return input.map((row, index) => {
    if (!Array.isArray(row) || row.length !== definition.items.length) throw new Error(`Fila ${index + 1}: faltan columnas o sobran datos.`);
    return definition.items.map((item, column) => {
      const value = row[column];
      if (value === null || value === "") return null;
      if (item.type === "likert") {
        const n = typeof value === "number" ? value : typeof value === "string" && /^[1-5]$/.test(value) ? Number(value) : NaN;
        if (Number.isInteger(n) && n >= 1 && n <= 5) return n;
      } else if (typeof value === "string" && item.options.some(option => option.value === value)) return value;
      throw new Error(`Fila ${index + 1}, ${item.id}: respuesta fuera de la escala.`);
    });
  });
}

/** CSV con encabezados exactos: no admite columnas de nombre, correo u otros identificadores. */
export function parseLabCsv(definition: LabDefinition, csv: string): LabAnswer[][] {
  if (csv.length > 1_000_000) throw new Error("El CSV supera 1 MB.");
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const text = csv.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (!quoted && cell.length) throw new Error("Comillas no válidas en el CSV.");
      else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(cell.trim()); cell = "";
      if (c === "\n") { if (row.some(Boolean)) rows.push(row); row = []; }
    } else cell += c;
  }
  if (quoted) throw new Error("El CSV contiene comillas sin cerrar.");
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  const header = rows.shift();
  if (!header || header.length !== definition.items.length || definition.items.some((item, i) => header[i] !== item.id))
    throw new Error("Utiliza la plantilla de esta revisión, en el mismo orden y sin columnas de datos personales.");
  return validateLabRows(definition, rows);
}

export function labCsv(definition: LabDefinition, rows: LabAnswer[][] = []): string {
  return [definition.items.map(item => item.id).join(","), ...rows.map(row => row.map(value => value ?? "").join(","))].join("\n") + "\n";
}
