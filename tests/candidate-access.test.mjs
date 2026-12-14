import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
const { candidateAccessFromLocation } = createTsLoader()("lib/candidate-access.ts");

test("la petición usa la clave de la liga abierta aunque el contexto conserve otra anterior", () => {
  assert.deepEqual(candidateAccessFromLocation("https://example.invalid/evaluacion/IB-0026?t=clave-actual", "IB-0026", "clave-anterior"), { code: "IB-0026", accessToken: "clave-actual" });
});
test("el respaldo del servidor conserva el acceso durante la hidratación sin inventarlo", () => {
  assert.equal(candidateAccessFromLocation("https://example.invalid/evaluacion/IB-0026", "IB-0026", "clave-servidor").accessToken, "clave-servidor");
  assert.equal(candidateAccessFromLocation("https://example.invalid/evaluacion/IB-0026", "IB-0026").accessToken, "");
  assert.equal(candidateAccessFromLocation("https://example.invalid/evaluacion/IB-0026?t=", "IB-0026", "clave-anterior").accessToken, "");
});
test("no mezcla el código de una aplicación con el acceso de otra", () => {
  assert.throws(() => candidateAccessFromLocation("https://example.invalid/evaluacion/IB-0027?t=clave", "IB-0026"), /no corresponde/);
  assert.throws(() => candidateAccessFromLocation("https://example.invalid/evaluaciones?codigo=IB-0027&t=clave", "IB-0026"), /no corresponde/);
  assert.equal(candidateAccessFromLocation("https://example.invalid/evaluacion/ib-0026/?t=clave", " ib-0026 ").code, "IB-0026");
});
