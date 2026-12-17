import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
const load=createTsLoader(),{microtalentoSection,microtalentoPath}=load("lib/microtalento-navigation.ts");
test("las áreas tienen URL propia sin duplicar motores ni convertir la navegación en permisos",()=>{
 for(const [id,slug] of [["results","resultados"],["sessions","aplicaciones"],["batteries","ligas"],["laboratory","laboratorio"],["reliability","fiabilidad"],["team","administracion"]]){
  assert.equal(microtalentoSection(slug),id);assert.equal(microtalentoPath(id),`/microtalento?seccion=${slug}`);
 }
 assert.equal(microtalentoPath("https://outside.invalid"),"/microtalento");
 assert.equal(microtalentoSection(null),"configure");
});
test("la ruta anterior de evaluaciones redirige al mismo espacio y conserva la sección",async()=>{
 const legacy=load("app/microhub/evaluaciones/page.tsx").default;
 await assert.rejects(legacy({searchParams:Promise.resolve({vista:"resultados"})}),error=>error.digest?.includes("/microtalento?seccion=resultados"));
 await assert.rejects(legacy({searchParams:Promise.resolve({})}),error=>error.digest?.includes("/microtalento;"));
});
