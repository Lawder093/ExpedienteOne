// Carga los módulos reales sin arrancar un servidor ni sustituir reglas de negocio.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { configureScoringFixture } from "./scoring-fixture.mjs";
const require = createRequire(import.meta.url);
const ts = require("typescript");
export function createTsLoader(root = fileURLToPath(new URL("..", import.meta.url)), { scoringFixture = true } = {}) {
  if (scoringFixture) configureScoringFixture(root);
  const cache = new Map();
  function load(relative) {
    const file = path.resolve(root, relative);
    if (cache.has(file)) return cache.get(file).exports;
    const loaded = { exports: {} };
    cache.set(file, loaded);
    if (file.endsWith(".json")) return loaded.exports = JSON.parse(readFileSync(file, "utf8"));
    const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const resolve = (name) => {
      if (!name.startsWith(".") && !name.startsWith("@/")) return require(name);
      const target = name.startsWith("@/") ? path.resolve(root, name.slice(2)) : path.resolve(path.dirname(file), name);
      return load(target + (path.extname(target) ? "" : ".ts"));
    };
    new Function("require", "module", "exports", compiled)(resolve, loaded, loaded.exports);
    return loaded.exports;
  }
  return load;
}
