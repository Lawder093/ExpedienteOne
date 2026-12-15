import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";

process.env.EVALUATION_PRESENTATION_SECRET = "qa-presentation-key-not-real-keep-stable";
const load = createTsLoader();
const { CATALOGO, calificarPrueba } = load("lib/evaluacion/motor.ts");
const { CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
const { evaluationPresentation } = load("lib/evaluation-presentation.ts");
const { getBatteryItems, currentBatteryTestCatalog, currentBatteryPresets } = load("lib/psychometric-battery-public.ts");
const { buildEvaluationPdfTests } = load("lib/evaluation-pdf-data.ts");
const { createEvaluationPdf } = load("lib/evaluation-pdf.ts");
const ids = Object.keys(CATALOGO).filter(id => id.endsWith("_v2"));

test("cinco revisiones independientes, sin claves públicas ni soluciones copiadas del enunciado", () => {
  assert.equal(ids.length, 5);
  assert.equal(currentBatteryTestCatalog.length, 8);
  for (const preset of currentBatteryPresets) for (const item of preset.tests) assert.ok(currentBatteryTestCatalog.some(test => test.id === item.testId));
  for (const id of ids) {
    const bank = CATALOGO[id], key = CLAVES_RESPUESTAS[id];
    assert.equal(bank.items.length, 30);
    assert.equal(new Set(bank.items.map(item => item.id)).size, 30);
    assert.deepEqual(Object.values(key).sort(), [...Array(8).fill("A"), ...Array(7).fill("B"), ...Array(8).fill("C"), ...Array(7).fill("D")]);
    for (const item of bank.items) {
      assert.equal(new Set(item.opciones.map(option => option.etiqueta)).size, 4);
      assert.ok(item.opciones.every(option => Object.keys(option).sort().join() === "etiqueta,valor"));
      assert.ok(item.opciones.every(option => option.etiqueta !== item.enunciado));
    }
    assert.equal(calificarPrueba(id, key).porcentaje, 100);
    for (const direction of [1, -1]) {
      const answers = Object.fromEntries(bank.items.map(item => [item.id, [...item.opciones].sort((a, b) => direction * (a.etiqueta.length - b.etiqueta.length))[0].valor]));
      assert.ok(calificarPrueba(id, answers).porcentaje <= 50, `${id}: estrategia por longitud`);
    }
    for (const letter of "ABCD") assert.ok(calificarPrueba(id, Object.fromEntries(bank.items.map(item => [item.id, letter]))).porcentaje <= 27);
  }
});

test("v1 conserva su orden y sus respuestas sin activar la nueva presentación", async () => {
  const tests = ["clinical-habilidades_conocimientos", "clinical-liderazgo_coordinacion_v1"];
  const presentation = await evaluationPresentation(tests, "legacy-session");
  assert.equal(presentation.version, 1);
  assert.deepEqual(presentation.items, getBatteryItems(tests));
  assert.deepEqual(presentation.decode({ hc01: "B", lc01: "B" }), { hc01: "B", lc01: "B" });
});

test("40 aplicaciones distintas: permutación estable, valores opacos y calificación invariante", async () => {
  const tests = ids.map(id => `clinical-${id}`);
  tests.splice(1, 0, "clinical-personalidad_trabajo");
  const signatures = new Set(), positions = [0, 0, 0, 0];
  let first;
  for (let session = 0; session < 40; session++) {
    const presentation = await evaluationPresentation(tests, `qa-${session}`);
    first ??= presentation.items;
    assert.equal(presentation.version, 2);
    assert.equal(presentation.items.length, 180);
    assert.equal(new Set(presentation.items.map(item => item.id)).size, 180);
    const answers = {};
    for (const item of presentation.items) {
      if (item.type === "likert") { answers[item.id] = 3; assert.equal(item.options, undefined); continue; }
      const bank = CATALOGO[item.sourceTestId];
      const source = bank.items.find(candidate => candidate.id === item.id);
      const correct = source.opciones.find(option => option.valor === CLAVES_RESPUESTAS[bank.id][item.id]).etiqueta;
      const position = item.options.findIndex(option => option.label === correct);
      positions[position]++;
      answers[item.id] = item.options[position].value;
      assert.ok(item.options.every(option => /^[a-f0-9]{32}$/.test(option.value)));
      assert.ok(item.options.every(option => Object.keys(option).sort().join() === "label,value"));
    }
    const decoded = presentation.decode(answers);
    for (const id of ids) assert.equal(calificarPrueba(id, decoded).porcentaje, 100);
    assert.equal(calificarPrueba("personalidad_trabajo", decoded).porcentaje, 50);
    signatures.add(JSON.stringify(presentation.items));
  }
  assert.equal(signatures.size, 40);
  assert.deepEqual((await evaluationPresentation(tests, "qa-0")).items, first);
  assert.ok(positions.every(count => count > 1200 && count < 1800), positions.join());
  const another = await evaluationPresentation(tests, "other-session");
  const previous = first.find(item => item.options);
  assert.throws(() => another.decode({ [previous.id]: previous.options[0].value }));
});

test("el informe v2 identifica su versión y revisa posición presentada, sin confundirla con letra canónica", async () => {
  const id = "habilidades_conocimientos_v2";
  const presentation = await evaluationPresentation([`clinical-${id}`], "qa-first-position");
  const answers = Object.fromEntries(presentation.items.map(item => [item.id,item.options[0].value]));
  const canonical = presentation.decode(answers);
  const patterns = presentation.patterns(answers);
  assert.deepEqual(patterns[id],[30,0,0,0]);
  const tests = buildEvaluationPdfTests([calificarPrueba(id,canonical)],canonical,{},patterns);
  assert.ok(tests[0].validityAlerts.some(text=>text.includes("misma posición presentada")));
  const pdf = Buffer.from(createEvaluationPdf({code:"IB-QA-V2",tests})).toString("latin1");
  assert.ok(pdf.includes(Buffer.from("Rúbrica editorial v2", "latin1").toString("hex")));
  assert.ok(!pdf.includes(Buffer.from("Rúbrica original v1.0", "latin1").toString("hex")));
});
