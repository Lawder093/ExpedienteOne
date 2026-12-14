// Reporte ficticio reproducible, generado con el mismo motor que las aplicaciones.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createTsLoader } from "../tests/load-typescript.mjs";
const load = createTsLoader();
const { batteryPresets } = load("lib/psychometric-battery-public.ts");
const { CATALOGO } = load("lib/evaluacion/motor.ts");
const { CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
const { calculateConfiguredBatteryResult } = load("lib/psychometric-battery.ts");
const { buildEvaluationPdfTests, createEvaluationFolioHash } = load("lib/evaluation-pdf-data.ts");
const { createEvaluationPdf } = load("lib/evaluation-pdf.ts");
const preset = batteryPresets.find((p) => p.id === "liderazgo-coordinacion-sucursal");
const ids = preset.tests.map((t) => t.testId), answers = {};
for (const [id, correct] of [["liderazgo_coordinacion_v1", 22], ["etica_profesionalismo", 26], ["relacion_terapeutica", 24]]) {
  CATALOGO[id].items.forEach((item, index) => { answers[item.id] = index < correct ? CLAVES_RESPUESTAS[id][item.id] : item.opciones.find((o) => o.valor !== CLAVES_RESPUESTAS[id][item.id]).valor; });
}
CATALOGO.personalidad_trabajo.items.forEach((item, index) => { const adjusted = [4, 3, 4, 2, 5][Math.floor(index / 6)]; answers[item.id] = item.invertido ? 6 - adjusted : adjusted; });
const result = calculateConfiguredBatteryResult(ids, answers);
const meta = { code: "IB-DEMO-LID", candidateName: "Candidatura ficticia de demostración", candidateAge: 32, candidateCompany: "Institución de ejemplo", completedAt: "2026-12-14T18:00:00Z" };
const folioHash = await createEvaluationFolioHash({ ...meta, responses: answers, results: result });
const tests = buildEvaluationPdfTests(result.clinicalResult.resultadosPorPrueba, answers, { liderazgo_coordinacion_v1: 900, personalidad_trabajo: 650, etica_profesionalismo: 700, relacion_terapeutica: 600 });
const pdf = createEvaluationPdf({ ...meta, classification: "Coordinación de sucursal · muestra sintética", folioHash, globalScore: result.globalScore, executiveSummary: result.clinicalResult.resumenEjecutivo, tests });
const target = resolve(process.argv[2] ?? "output/pdf/liderazgo-coordinacion-muestra.pdf");
await mkdir(dirname(target), { recursive: true }); await writeFile(target, pdf);
console.log(JSON.stringify({ file: target, syntheticOnly: true, items: result.total, globalScore: result.globalScore, scores: tests.map((t) => ({ test: t.id, score: t.score })) }, null, 2));
