import { getBatteryItems } from "@/lib/psychometric-battery-public";
import type { EvaluationItem } from "@/lib/evaluation-items";
import type { Respuesta } from "@/lib/evaluacion/motor";

/** Presentación v2: permutaciones independientes por sesión, sin cambiar la rúbrica. Solo servidor. */
export async function evaluationPresentation(testIds: string[], sessionId: string) {
  const original = getBatteryItems(testIds);
  const version = testIds.some(id => id.endsWith("_v2")) ? 2 : 1;
  const decode = new Map<string, Map<string, string>>();
  if (version === 1) return { version, items: original, patterns: () => ({}), decode: (responses: Record<string, Respuesta>) => responses };
  const secret = process.env.EVALUATION_PRESENTATION_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Falta configurar la presentación segura de evaluaciones.");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  let counter = 0, words: number[] = [];
  const signature = async (label: string) => new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`presentation-v2:${sessionId}:${label}`)));
  async function uniform(bound: number) {
    const limit = Math.floor(0x100000000 / bound) * bound;
    for (;;) {
      if (!words.length) {
        const block = await signature(`stream:${counter++}`);
        const view = new DataView(block.buffer);
        words = Array.from({ length: 8 }, (_, i) => view.getUint32(i * 4));
      }
      const value = words.pop()!;
      // Rechazo del resto: evita el sesgo de aplicar módulo a cualquier entero.
      if (value < limit) return value % bound;
    }
  }
  async function shuffle<T>(source: T[]) {
    const items = [...source];
    for (let i = items.length - 1; i > 0; i--) {
      const j = await uniform(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  const items: EvaluationItem[] = [];
  // No barajar pruebas, descansos ni las cinco anclas Likert; solo reactivos dentro de cada bloque.
  for (const testId of testIds) {
    const group = await shuffle(getBatteryItems([testId]));
    for (const item of group) {
      if (item.type === "likert" || !item.options) { items.push(item); continue; }
      const mapping = new Map<string, string>();
      const options = [];
      for (const option of await shuffle(item.options)) {
        // El valor enviado al navegador tampoco revela la letra canónica ni el puntaje.
        const bytes = await signature(`option:${item.id}:${option.value}`);
        const value = Array.from(bytes.slice(0, 16), x => x.toString(16).padStart(2, "0")).join("");
        mapping.set(value, String(option.value));
        options.push({ value, label: option.label });
      }
      decode.set(item.id, mapping);
      items.push({ ...item, options });
    }
  }
  return {
    version, items,
    patterns(responses: Record<string, Respuesta>) {
      const counts: Record<string, number[]> = {};
      for (const item of items) {
        if (!item.options || !item.sourceTestId || responses[item.id] === undefined) continue;
        const position = item.options.findIndex(option => option.value === responses[item.id]);
        if (position < 0) continue;
        const current = counts[item.sourceTestId] ?? Array(item.options.length).fill(0);
        current[position] += 1;
        counts[item.sourceTestId] = current;
      }
      return counts;
    },
    decode(responses: Record<string, Respuesta>): Record<string, Respuesta> {
      return Object.fromEntries(Object.entries(responses).map(([id, answer]) => {
        const mapping = decode.get(id);
        if (!mapping) return [id, answer];
        const canonical = typeof answer === "string" ? mapping.get(answer) : undefined;
        if (!canonical) throw new Error("La respuesta no corresponde a la presentación de esta sesión.");
        return [id, canonical];
      }));
    },
  };
}
