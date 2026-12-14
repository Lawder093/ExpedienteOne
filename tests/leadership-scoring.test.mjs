import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createTsLoader } from "./load-typescript.mjs";
const load = createTsLoader();
const { CATALOGO, calificarPrueba } = load("lib/evaluacion/motor.ts");
const { CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
const { batteryPresets, defaultBattery, getBatteryItems, getClinicalTestIds } = load("lib/psychometric-battery-public.ts");
const { calculateConfiguredBatteryResult } = load("lib/psychometric-battery.ts");
const { buildEvaluationPdfTests } = load("lib/evaluation-pdf-data.ts");
const { createEvaluationPdf } = load("lib/evaluation-pdf.ts");
const { candidateEvaluationLink, candidateEvaluationPath } = load("lib/evaluation-links.ts");
const id = "liderazgo_coordinacion_v1", testId = `clinical-${id}`, bank = CATALOGO[id];
const key = CLAVES_RESPUESTAS[id];
const fixture = JSON.parse(readFileSync(new URL("fixtures/talent-baseline.json", import.meta.url), "utf8"));
const sha = (v) => createHash("sha256").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex");

test("las baterías normales, sus reactivos y sus claves permanecen iguales", () => {
  assert.equal(sha(defaultBattery), fixture.defaultBattery);
  assert.equal(sha(batteryPresets.slice(0, 3)), fixture.originalPresets);
  for (const [oldId, checksum] of Object.entries(fixture.banks)) assert.equal(sha({ prueba: CATALOGO[oldId], clave: CLAVES_RESPUESTAS[oldId] ?? {} }), checksum, oldId);
  assert.equal(defaultBattery.tests.length, 7);
  assert.equal(getBatteryItems(defaultBattery.tests.map((t) => t.testId)).length, 204);
});

test("el banco original tiene 30 casos, seis competencias y claves equilibradas fuera de los reactivos públicos", () => {
  assert.equal(bank.items.length, 30);
  assert.equal(bank.subareas.length, 6);
  assert.equal(new Set(bank.items.map((i) => i.id)).size, 30);
  for (const area of bank.subareas) assert.equal(bank.items.filter((i) => i.subarea === area).length, 5);
  for (const item of bank.items) {
    assert.equal(item.opciones.length, 4);
    assert.ok(item.opciones.some((o) => o.valor === key[item.id]));
    assert.ok(item.opciones.every((o) => Object.keys(o).sort().join() === "etiqueta,valor"));
  }
  assert.deepEqual(["A", "B", "C", "D"].map((letter) => Object.values(key).filter((v) => v === letter).length), [8, 8, 7, 7]);
});

test("la plantilla de sucursal incluye 120 reactivos en el orden configurado", () => {
  const preset = batteryPresets.find((p) => p.id === "liderazgo-coordinacion-sucursal");
  assert.equal(preset.totalMinutes, 75);
  assert.deepEqual(getClinicalTestIds(preset.tests.map((t) => t.testId)), [id, "personalidad_trabajo", "etica_profesionalismo", "relacion_terapeutica"]);
  const items = getBatteryItems(preset.tests.map((t) => t.testId));
  assert.equal(items.length, 120);
  assert.equal(items[0].id, "lc01");
  assert.equal(items[30].id, "pt01");
  assert.deepEqual(getBatteryItems([testId, testId]).map((i) => i.id), bank.items.map((i) => i.id));
  assert.equal(getBatteryItems(["desconocido"]).length, 0);
});

test("la calificación sigue la rúbrica exacta y no genera bandas de aptitud", () => {
  const perfect = calificarPrueba(id, key);
  assert.equal(perfect.aciertos, 30);
  assert.equal(perfect.porcentaje, 100);
  assert.equal(perfect.banda, undefined);
  assert.ok(Object.values(perfect.puntuaciones).every((p) => p === 100));
  const wrong = Object.fromEntries(bank.items.map((i) => [i.id, i.opciones.find((o) => o.valor !== key[i.id]).valor]));
  const none = calificarPrueba(id, wrong);
  assert.equal(none.aciertos, 0);
  assert.equal(none.porcentaje, 0);
  assert.match(none.interpretacion, /organización y prioridades/);
  assert.notEqual(perfect.interpretacion, none.interpretacion);
  const first = { ...key, lc01: "A" };
  assert.equal(calificarPrueba(id, first).puntuaciones.prioridades_agenda, 80);
  assert.equal(calificarPrueba(id, first).porcentaje, 97);
});

test("las omisiones no se convierten en una interpretación negativa de liderazgo", () => {
  const partial = Object.fromEntries(Object.entries(key).slice(0, 5));
  const result = calificarPrueba(id, partial);
  assert.equal(result.porcentaje, undefined);
  assert.deepEqual(result.puntuaciones, { prioridades_agenda: 100 });
  assert.match(result.interpretacion, /incompleto/);
  const empty = calculateConfiguredBatteryResult([testId], {});
  assert.equal(empty.globalScore, null);
  assert.equal(empty.clinicalResult.ajusteGlobal, "no_aplica");
  assert.match(empty.clinicalResult.resumenEjecutivo, /No hay pruebas/);
});

test("el promedio y el PDF separan personalidad de las coincidencias con rúbricas", () => {
  const preset = batteryPresets.find((p) => p.id === "liderazgo-coordinacion-sucursal");
  const answers = { ...key, ...CLAVES_RESPUESTAS.etica_profesionalismo, ...CLAVES_RESPUESTAS.relacion_terapeutica };
  for (const item of CATALOGO.personalidad_trabajo.items) answers[item.id] = item.invertido ? 5 : 1;
  const result = calculateConfiguredBatteryResult(preset.tests.map((t) => t.testId), answers);
  assert.equal(result.total, 120);
  assert.equal(result.answered, 120);
  assert.equal(result.globalScore, 100);
  assert.equal(result.dimensions.find((d) => d.dimension === "personalidad_trabajo").score, 0);
  assert.equal(result.clinicalResult.ajusteGlobal, "no_aplica");
  assert.match(result.clinicalResult.resumenEjecutivo, /100\/100/);
  const pdfTests = buildEvaluationPdfTests(result.clinicalResult.resultadosPorPrueba, answers, { [id]: 600 });
  assert.equal(pdfTests[0].kind, "situational");
  assert.equal(pdfTests[0].band, null);
  assert.equal(pdfTests[0].correct, 30);
  assert.ok(pdfTests[0].subareas.every((s) => s.correct === 5 && s.total === 5));
  const pdf = createEvaluationPdf({ code: "IB-QA-LEAD", candidateName: "Muestra ficticia", candidateAge: 30, candidateCompany: "QA", completedAt: "2026-12-14T12:00:00Z", globalScore: result.globalScore, executiveSummary: result.clinicalResult.resumenEjecutivo, tests: pdfTests });
  const text = Buffer.from(pdf).toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.equal((text.match(/\/Type \/Page\b/g) ?? []).length, 6);
  assert.ok(text.includes(Buffer.from("COINCIDENCIAS POR COMPETENCIA").toString("hex")));
});

test("las ligas usan el mismo código y token y rechazan enlaces incompletos o manipulados", () => {
  const token = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const path = candidateEvaluationPath(" ib-0001 ", token);
  const url = new URL(candidateEvaluationLink("https://microrealidades-4iw3.vercel.app", "IB-0001", token));
  assert.equal(url.pathname, `/evaluacion/IB-0001/acceso/${token}`);
  assert.equal(url.search, "");
  assert.equal(url.pathname + url.search, path);
  assert.equal(candidateEvaluationLink("http://127.0.0.1:4892", "IB-0001", token), "http://127.0.0.1:4892" + path);
  for (const secret of [undefined, null, "", "undefined", "abc"]) assert.throws(() => candidateEvaluationPath("IB-0001", secret));
  for (const code of ["../otro", "IB-1?x=1", "IB-1/otra", ""]) assert.throws(() => candidateEvaluationPath(code, token));
  assert.throws(() => candidateEvaluationLink("javascript:alert(1)", "IB-0001", token));
});

test("el PDF de ocho pruebas incluye la octava en el resumen y las ocho interpretaciones", () => {
  const order = [id, "personalidad_trabajo", "etica_profesionalismo", "relacion_terapeutica", "conocimientos_autismo", "habilidades_conocimientos", "dieciseis_factores", "cleaver_disc"];
  const answers = {};
  for (const test of order) for (const item of CATALOGO[test].items) answers[item.id] = CLAVES_RESPUESTAS[test]?.[item.id] ?? (item.tipo === "forced_choice" ? "C" : 3);
  const result = calculateConfiguredBatteryResult(order.map((test) => "clinical-" + test), answers);
  const pdfTests = buildEvaluationPdfTests(result.clinicalResult.resultadosPorPrueba, answers, Object.fromEntries(order.map((test) => [test, 5])));
  const pdf = Buffer.from(createEvaluationPdf({ code: "IB-QA-8", candidateName: "Muestra ficticia", candidateAge: 32, candidateCompany: "QA", completedAt: "2026-12-14", tests: pdfTests, executiveSummary: result.clinicalResult.resumenEjecutivo, globalScore: result.globalScore })).toString("latin1");
  const summary = pdf.split("stream\n")[1].split("endstream")[0];
  assert.ok(summary.includes(Buffer.from("Cleaver-DISC", "latin1").toString("hex")));
  assert.ok(summary.includes(Buffer.from("24/24 respuestas", "latin1").toString("hex")));
  assert.equal(pdf.split(Buffer.from("INTERPRETACIÓN", "latin1").toString("hex")).length - 1, 8);
  assert.equal((pdf.match(/\/Type \/Page\b/g) ?? []).length, 10);
});
