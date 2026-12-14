import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
const { candidateAccessFromLocation, candidatePrivatePathFromInput, candidateAccessCookieName } = createTsLoader()("lib/candidate-access.ts");

test("la petición usa la clave de la liga abierta aunque el contexto conserve otra anterior", () => {
  assert.deepEqual(candidateAccessFromLocation("https://example.invalid/evaluacion/IB-0026?t=clave-actual", "IB-0026", "clave-anterior"), { code: "IB-0026", accessToken: "clave-actual" });
});
test("la ruta privada conserva su clave sin query y no permite que otra query la sustituya", () => {
  const href = "https://example.invalid/evaluacion/IB-0026/acceso/clave-privada-de-ruta";
  assert.equal(candidateAccessFromLocation(href, "IB-0026", "anterior").accessToken, "clave-privada-de-ruta");
  assert.equal(candidateAccessFromLocation(href + "?t=otra", "IB-0026").accessToken, "clave-privada-de-ruta");
  assert.throws(() => candidateAccessFromLocation(href, "IB-0027"), /no corresponde/);
  assert.equal(candidateAccessCookieName("ib-0026"), "mt_access_IB-0026");
});
test("recuperar la liga transforma el formato anterior sin cambiar código, sitio o credencial", () => {
  const origin = "https://example.invalid", token = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const path = `/evaluacion/IB-0026/acceso/${token}`;
  assert.equal(candidatePrivatePathFromInput(`${origin}/evaluacion/IB-0026?t=${token}`, origin, "IB-0026"), path);
  assert.equal(candidatePrivatePathFromInput(origin + path, origin, "IB-0026"), path);
  for (const bad of [`https://evil.invalid${path}`, `${origin}/evaluacion/IB-0027?t=${token}`, `${origin}/evaluacion/IB-0026`, "javascript:alert(1)", "IB-0026"]) assert.throws(() => candidatePrivatePathFromInput(bad, origin, "IB-0026"));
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
