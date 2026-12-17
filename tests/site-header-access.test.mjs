import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync(new URL("../components/site-header.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

function MockLink(props) {
  const attributes = { ...props };
  delete attributes.prefetch;
  return React.createElement("a", attributes);
}

function headerMarkup(auth, pathname="/") {
  const compiledModule = { exports: {} };
  const load = (name) => {
    if (name === "next/link") return MockLink;
    if (name === "next/navigation") return { usePathname: () => pathname };
    if (name === "@/components/microhub-auth-provider") return { useMicrohubAuth: () => auth };
    return require(name);
  };
  new Function("require", "module", "exports", compiled)(load, compiledModule, compiledModule.exports);
  return renderToStaticMarkup(React.createElement(compiledModule.exports.SiteHeader));
}

for (const [state, auth] of [
  ["visitante", { session: null, loading: false }],
  ["sesión abierta", { session: { user: { id: "qa-user" } }, loading: false }],
  ["restaurando sesión", { session: null, loading: true }],
]) {
  test(`el navbar conserva un único acceso Ingresar: ${state}`, () => {
    const html = headerMarkup(auth);
    assert.equal((html.match(/href="\/ingresar"/g) ?? []).length, 1);
    assert.match(html, /<a[^>]*href="\/ingresar"[^>]*class="access-entry-button"[^>]*>Ingresar<\/a>/);
    assert.match(html, /aria-label="Navegación principal"/);
    assert.match(html, /aria-controls="site-navigation"/);
    assert.match(html, /href="\/microhub"[^>]*>MicroHub<\/a><a[^>]*href="\/microtalento"[^>]*>Microtalento<\/a>/);
  });
}
test("Microtalento y las ligas de candidatos resaltan su entrada en el navbar",()=>{
  for(const path of ["/microtalento","/evaluaciones","/evaluacion/IB-QA/acceso/token"]){
    const html=headerMarkup({loading:false,session:null},path);
    assert.match(html,/<a[^>]*href="\/microtalento"[^>]*aria-current="page"[^>]*>/);
    assert.doesNotMatch(html,/<a[^>]*href="\/microhub"[^>]*aria-current="page"[^>]*>/);
  }
});
