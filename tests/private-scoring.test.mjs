import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { createTsLoader } from "./load-typescript.mjs";

test("producción ignora rúbricas ficticias y falla sin calificar si Storage no está disponible", async () => {
  delete process.env.MICROTALENTO_SCORING_KEYS_JSON;
  process.env.NODE_ENV = "production";
  process.env.MICROTALENTO_TEST_KEYS_JSON = "{}";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://qa.invalid";
  process.env.SUPABASE_SECRET_KEY = "synthetic-server-key";
  const load = createTsLoader(undefined, { scoringFixture: false });
  const { cargarClavesRevisadas, CLAVES_REVISION_V2 } = load("lib/evaluacion/claves-privadas.ts");
  const { calificarPrueba } = load("lib/evaluacion/motor.ts");
  assert.deepEqual(CLAVES_REVISION_V2, {});
  assert.throws(() => calificarPrueba("habilidades_conocimientos_v2", {}), /No se calificó/);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("", { status: 404 });
    await assert.rejects(cargarClavesRevisadas(), /Storage respondió 404/);
    globalThis.fetch = async () => new Response("{}", { status: 200 });
    await assert.rejects(cargarClavesRevisadas(), /rúbrica privada cambió/);
    assert.deepEqual(CLAVES_REVISION_V2, {});
  } finally { globalThis.fetch = original; }
});

const fixture = new URL("../.private-scoring/scoring-v2.json", import.meta.url);
test("la rúbrica privada verificada se carga una sola vez y habilita la calificación", { skip: !existsSync(fixture) }, async () => {
  delete process.env.MICROTALENTO_SCORING_KEYS_JSON;
  delete process.env.MICROTALENTO_TEST_KEYS_JSON;
  process.env.NODE_ENV = "production";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://qa.invalid";
  process.env.SUPABASE_SECRET_KEY = "synthetic-server-key";
  const load = createTsLoader(undefined, { scoringFixture: false });
  const { prepararClavesRevisadas, CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
  const { calificarPrueba } = load("lib/evaluacion/motor.ts");
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://qa.invalid/storage/v1/object/microtalento-fiabilidad/scoring-v2.json");
      assert.equal(options.headers.Authorization, "Bearer synthetic-server-key");
      assert.equal(options.cache, "no-store");
      return new Response(readFileSync(fixture), { status: 200 });
    };
    await Promise.all([prepararClavesRevisadas(), prepararClavesRevisadas()]);
    await prepararClavesRevisadas();
    assert.equal(calls, 1);
    for (const [id, key] of Object.entries(CLAVES_RESPUESTAS).filter(([id]) => id.endsWith("_v2"))) {
      assert.equal(calificarPrueba(id, key).porcentaje, 100);
    }
  } finally { globalThis.fetch = original; }
});
