import type { EvaluationItem } from "@/lib/evaluation-items";
import { CATALOGO_ITEMS } from "@/lib/evaluacion/catalogo-items";
import type { Prueba } from "@/types/evaluacion";
import { LIDERAZGO_COORDINACION_ID } from "@/lib/evaluacion/items/liderazgo-coordinacion";
import { currentAssignmentId, isCurrentTest } from "@/lib/evaluacion/revisiones";

export type PsychometricTest = {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  source: "base" | "clinical";
  clinicalTestId?: string;
};

export type BatteryAssignment = {
  testId?: string;
  prueba_id?: string;
  assignmentId?: string;
  asignacion_id?: string;
  order?: number;
  orden?: number;
  timeLimitSeconds?: number;
  tiempo_limite_seg?: number;
};

export function assignmentTestId(assignment: BatteryAssignment) {
  return assignment.testId ?? assignment.prueba_id ?? "";
}

export type BatteryClassification = "1-A" | "1-B" | "2-A" | "2-B" | "3-A" | "3-B" | "3-C" | "3-D" | "PSIC-CLIN-INF" | "custom";

export const clinicalPsychometricTests: PsychometricTest[] = Object.values(CATALOGO_ITEMS).map((test) => ({
  id: `clinical-${test.id}`,
  name: test.nombre,
  description: test.instrucciones,
  itemIds: test.items.map((item) => item.id),
  source: "clinical",
  clinicalTestId: test.id,
}));

export const batteryTestCatalog = clinicalPsychometricTests;

// Congelar las baterías existentes: ampliar el catálogo no añade pruebas a una plantilla anterior.
const originalTestIds = ["cleaver_disc", "dieciseis_factores", "personalidad_trabajo", "etica_profesionalismo", "habilidades_conocimientos", "relacion_terapeutica", "conocimientos_autismo"];
const originalTests = originalTestIds.map((id) => clinicalPsychometricTests.find((test) => test.clinicalTestId === id)!);

export const currentBatteryTestCatalog = batteryTestCatalog.filter(test => isCurrentTest(test.id));

export const defaultBattery = {
  id: "base-super-bateria-01",
  name: "Microtalento",
  classification: "custom" as BatteryClassification,
  tests: originalTests.map((test, index) => ({ testId: test.id, order: index + 1, timeLimitSeconds: 900 })),
  totalMinutes: 150,
};

export const batteryPresets = [
  defaultBattery,
  {id:"custom-position",name:"Personalizada · Nuevo puesto",classification:"custom" as BatteryClassification,tests:[] as Array<{testId:string;order:number;timeLimitSeconds:number}>,totalMinutes:60},
  {
    id: "psic-clin-inf",
    name: "Psic-Clin-Inf · Clínica infantil / Autismo",
    classification: "PSIC-CLIN-INF" as BatteryClassification,
    tests: originalTests.map((test, index) => ({ testId: test.id, order: index + 1, timeLimitSeconds: 900 })),
    totalMinutes: 75,
  },
  {
    id: "liderazgo-coordinacion-sucursal",
    name: "Liderazgo · Coordinación de Sucursal",
    classification: "custom" as BatteryClassification,
    tests: [LIDERAZGO_COORDINACION_ID, "personalidad_trabajo", "etica_profesionalismo", "relacion_terapeutica"].map((id, index) => ({ testId: `clinical-${id}`, order: index + 1, timeLimitSeconds: id === LIDERAZGO_COORDINACION_ID ? 1200 : 900 })),
    totalMinutes: 75,
  },
];

// Plantillas nuevas, independientes de las exportaciones históricas y de las baterías persistidas.
export const currentBatteryPresets = batteryPresets.map(preset => ({
  ...preset, id: `${preset.id}-v2`,
  tests: preset.tests.map(test => ({ ...test, testId: currentAssignmentId(test.testId) })),
}));
export const currentDefaultBattery = currentBatteryPresets[0];

function selectedTests(testIds: string[]) {
  return [...new Set(testIds)].flatMap((id) => {
    const test = batteryTestCatalog.find((entry) => entry.id === id && entry.source === "clinical");
    return test ? [test] : [];
  });
}

export function getClinicalTestIds(testIds: string[]) {
  return selectedTests(testIds).map((test) => test.clinicalTestId as string);
}

function clinicalItemToEvaluationItem(test: Prueba, item: Prueba["items"][number]): EvaluationItem {
  const base = test.id.replace(/_v2$/, "");
  const dimension = base === "personalidad_trabajo" || base === "dieciseis_factores" || base === "cleaver_disc" ? "personality" : base === "relacion_terapeutica" ? "therapeutic" : base === "etica_profesionalismo" ? "ethics" : base === "habilidades_conocimientos" ? "skills" : "judgment";
  if (item.tipo === "likert_5") {
    return { id: item.id, dimension, type: "likert", prompt: item.enunciado, active: true, sourceTestId: test.id, subarea: item.factor };
  }
  if (item.tipo === "forced_choice") return { id: item.id, dimension, type: "case", prompt: item.enunciado, active: true, sourceTestId: test.id, options: item.opciones.map((option) => ({ value: option.valor, label: option.etiqueta })) };
  return {
    id: item.id,
    dimension,
    type: item.tipo === "escenario_clinico" ? "case" : "knowledge",
    prompt: item.enunciado,
    active: true,
    sourceTestId: test.id,
    subarea: item.subarea,
    options: item.opciones.map((option) => ({ value: option.valor, label: option.etiqueta })),
  };
}

/** Reactivos sin claves ni puntuaciones de corrección para la aplicación de candidato. */
export function getBatteryItems(testIds: string[]) {
  return selectedTests(testIds).flatMap((test) => {
    const clinicalTest = test.clinicalTestId ? CATALOGO_ITEMS[test.clinicalTestId] : undefined;
    return clinicalTest ? clinicalTest.items.map((item) => clinicalItemToEvaluationItem(clinicalTest, item)) : [];
  });
}

/** Datos locales para el módulo exploratorio de Evaluación Profesional, fuera del flujo oficial de aplicación. */
export function getBatteryItemsForDraftEvaluation(testIds: string[]) {
  return selectedTests(testIds).flatMap((test) => {
    const clinicalTest = test.clinicalTestId ? CATALOGO_ITEMS[test.clinicalTestId] : undefined;
    return clinicalTest ? clinicalTest.items.map((item) => {
      const mapped = clinicalItemToEvaluationItem(clinicalTest, item);
      if (item.tipo === "forced_choice") {
        return { ...mapped, options: mapped.options?.map((option, index) => ({ ...option, score: item.opciones[index]?.puntuacion ?? index + 1 })) };
      }
      if (item.tipo === "opcion_multiple" || item.tipo === "escenario_clinico") {
        return { ...mapped, options: mapped.options?.map((option, index) => ({ ...option, score: index + 1 })) };
      }
      return mapped;
    }) : [];
  });
}
