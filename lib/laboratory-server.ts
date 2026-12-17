import { CATALOGO_ITEMS } from "@/lib/evaluacion/catalogo-items";
import { CLAVES_RESPUESTAS, prepararClavesRevisadas } from "@/lib/evaluacion/claves-respuesta";
import { isCurrentTest } from "@/lib/evaluacion/revisiones";
import { AccessError, identityRest } from "@/lib/micro-id-server";
import { laboratoryDefinition, type LabDefinition } from "@/lib/laboratory";

export const labCatalog = () => Object.values(CATALOGO_ITEMS).map(test => ({ id: test.id, title: test.nombre, items: test.items.length, current: isCurrentTest(test.id) }));
export async function labSource(id: string): Promise<LabDefinition> {
  const source = CATALOGO_ITEMS[id];
  if (!source) throw new AccessError("Instrumento no encontrado.", 404);
  if (id.endsWith("_v2")) await prepararClavesRevisadas();
  return laboratoryDefinition.parse({ title: source.nombre, instructions: source.instrucciones,
    notes: `Copia de trabajo de ${id}. Los cambios del laboratorio no modifican el instrumento operativo ni sus ligas.`,
    items: source.items.map(item => ({ id: item.id, prompt: item.enunciado,
      dimension: "subarea" in item ? item.subarea : item.factor ?? "Perfil",
      type: item.tipo === "likert_5" ? "likert" : item.tipo === "forced_choice" ? "scored_choice" : "choice",
      reverse: item.tipo === "likert_5" && Boolean(item.invertido),
      options: item.tipo === "likert_5" ? [] : item.opciones.map(o => ({ value: o.valor, label: o.etiqueta, ...("puntuacion" in o ? { score: o.puntuacion } : {}) })),
      ...(item.tipo === "opcion_multiple" || item.tipo === "escenario_clinico" ? { key: CLAVES_RESPUESTAS[id]?.[item.id] } : {}),
    })),
  });
}
export async function labRevision(token: string, id: string, revision?: number) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new AccessError("Prototipo inválido.", 400);
  const prototypes = await identityRest<Array<{id:string;current_revision:number;archived:boolean;source_test_id:string}>>(token, `micro_lab_prototypes?id=eq.${id}&select=id,current_revision,archived,source_test_id&limit=1`);
  if (!prototypes[0]) throw new AccessError("Prototipo no encontrado.", 404);
  const n = revision ?? prototypes[0].current_revision;
  if (!Number.isInteger(n) || n < 1) throw new AccessError("Revisión inválida.", 400);
  const rows = await identityRest<Array<{definition:LabDefinition;revision:number}>>(token, `micro_lab_revisions?prototype_id=eq.${id}&revision=eq.${n}&select=definition,revision&limit=1`);
  if (!rows[0]) throw new AccessError("Revisión no encontrada.", 404);
  return { ...prototypes[0], revision: n, definition: laboratoryDefinition.parse(rows[0].definition) };
}
