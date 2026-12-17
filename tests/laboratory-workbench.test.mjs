import {readFile} from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import {createTsLoader} from "./load-typescript.mjs";
import {evaluationGateway,QA_PUBLIC_KEY,QA_SERVICE_KEY} from "./ecosystem-gateway.mjs";
import {ids,asUser} from "./ecosystem-db.mjs";
const load=createTsLoader();
const {itemTimeline,compareLab}=load("lib/laboratory-insights.ts");
const {analyzeLab}=load("lib/laboratory-statistics.ts");
const {profileTemplates,toolTemplates,laboratoryResource,resourceScore}=load("lib/laboratory-resources.ts");
const definition={title:"Sintética QA",instructions:"Solo pruebas",notes:"",items:[{id:"a",prompt:"Uno",dimension:"D",type:"likert",reverse:false,options:[]},{id:"b",prompt:"Dos",dimension:"D",type:"likert",reverse:false,options:[]},{id:"c",prompt:"Tres",dimension:"D",type:"likert",reverse:false,options:[]}]};
test("revisiones individuales conservan identidad, restauraciones y retiradas",()=>{
 const changed=structuredClone(definition);changed.items[0].prompt="Revisado";
 const removed=structuredClone(changed);removed.items=removed.items.slice(1);
 const entries=[definition,changed,changed,removed,definition].map((d,i)=>({revision:i+1,definition:d,reason:"QA sintético",created_at:"2026-12-16"}));
 const timeline=itemTimeline(entries.reverse(),"a");assert.deepEqual(timeline.map(v=>[v.testRevision,v.itemRevision,v.changed]),[[1,1,true],[2,2,true],[3,2,false],[5,3,true]]);
 assert.deepEqual(itemTimeline(entries,"b").map(v=>v.itemRevision),[1,1,1,1,1]);
});
test("comparación preserva N, procedencia y cambios sin declarar eficacia",()=>{
 const a=analyzeLab(definition,[[1,1,1],[2,2,2],[3,3,3],[5,5,5]]);
 const b=analyzeLab(definition,[[3,3,3],[4,4,4],[5,5,5]]);
 const result=compareLab({definition,analysis:a,kind:"synthetic"},{definition,analysis:b,kind:"authorized_pilot"});
 assert.equal(result.compatible,true);assert.equal(result.synthetic,true);assert.equal(result.paired,false);assert.equal(result.dimensions[0].nA,4);assert.equal(result.dimensions[0].nB,3);assert.equal(result.items.length,3);
 assert.ok(Math.abs(a.dimensions[0].itemStats[0].alphaIfDeleted-1)<1e-12);assert.equal(a.dimensions[0].itemStats[0].floorPercent,25);
 const edited=structuredClone(definition);edited.items[0].reverse=true;
 const comparison=compareLab({definition,analysis:a,kind:"authorized_pilot"},{definition:edited,analysis:analyzeLab(edited,[[1,1,1],[2,2,2],[3,3,3]]),kind:"authorized_pilot"});
 assert.equal(comparison.compatible,false);assert.deepEqual(comparison.changedItems,["a"]);assert.ok(comparison.warnings.some(w=>w.includes("equivalencia")));
});
test("plantillas y rúbricas validan límites, pesos y ausencia de una decisión automática",()=>{
 for(const r of [...profileTemplates,...toolTemplates])assert.equal(laboratoryResource.safeParse(r).success,true);
 const p=structuredClone(profileTemplates[0]);p.competencies=p.competencies.slice(0,2);p.competencies[0].weight=3;
 assert.equal(resourceScore(p,{direccion:5}).weightedMean,null);assert.equal(resourceScore(p,{direccion:5,personas:1}).weightedMean,4);
 assert.equal(resourceScore(p,{direccion:0,personas:6}).observed,0);
 const bad=structuredClone(p);bad.competencies.push(bad.competencies[0]);assert.equal(laboratoryResource.safeParse(bad).success,false);
});
test("cuatro áreas: API real, RLS, concurrencia, restauración, índices y conteos sin datos sensibles",async t=>{
 const gateway=await evaluationGateway(0);
 Object.assign(process.env,{SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY});
 const api=createTsLoader()("app/api/admin/laboratorio/route.ts"),root=(await gateway.session(ids.root)).access_token,professional=(await gateway.session(ids.professional)).access_token;
 const req=(path="",body,token=root)=>new Request("http://qa.invalid/api/admin/laboratorio"+path,{method:body?"POST":"GET",headers:{authorization:`Bearer ${token}`,"content-type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
 const post=body=>api.POST(req("",body));let resource,prototype;
 try{
 await t.test("recursos privados y roles sin privilegios",async()=>{
  assert.equal((await api.GET(req("?resources=1",null,professional))).status,403);
  assert.equal((await api.GET(req("?usage=personalidad_trabajo",null,professional))).status,403);
  for(const name of ["micro_lab_resources","micro_lab_resource_revisions"]){assert.equal((await asUser(gateway.db,ids.professional,tx=>tx.query(`select * from ${name}`))).rows.length,0);await assert.rejects(asUser(gateway.db,ids.root,tx=>tx.query(`delete from ${name}`)));}
  await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query("select micro_lab_usage('personalidad_trabajo','[\"pt01\"]'::jsonb)")));
 });
 await t.test("crear, editar, restaurar y archivar perfiles con revisiones inmutables",async()=>{
  const listing=await (await api.GET(req("?resources=1"))).json();assert.equal(listing.templates.profile.length,4);assert.equal(listing.templates.tool.length,4);
  const created=await post({action:"resource-save",id:null,expectedRevision:0,definition:profileTemplates[0],reason:"Plantilla ficticia de QA"});assert.equal(created.status,200,await created.clone().text());resource=(await created.json()).id;
  const edited=structuredClone(profileTemplates[0]);edited.title="Gerencia sintética QA";edited.level="gerencia";
  const attempts=await Promise.all(["Cambio concurrente A","Cambio concurrente B"].map(reason=>post({action:"resource-save",id:resource,expectedRevision:1,definition:edited,reason})));
  assert.equal(attempts.filter(r=>r.status===200).length,1);
  const old=await (await api.GET(req(`?resource=${resource}&revision=1`))).json();assert.equal(old.definition.title,profileTemplates[0].title);
  assert.equal((await post({action:"resource-save",id:resource,expectedRevision:2,definition:old.definition,reason:"Restauración conservando historial"})).status,200);
  assert.equal((await post({action:"resource-archive",id:resource,expectedRevision:3,archived:true})).status,200);
  assert.notEqual((await post({action:"resource-save",id:resource,expectedRevision:3,definition:edited,reason:"No debería guardar archivado"})).status,200);
  assert.equal((await post({action:"resource-archive",id:resource,expectedRevision:3,archived:false})).status,200);
  const bad=structuredClone(edited);bad.competencies[0].weight=0;assert.equal((await post({action:"resource-save",id:resource,expectedRevision:3,definition:bad,reason:"Rúbrica inválida"})).status,400);
  const tool=await post({action:"resource-save",id:null,expectedRevision:0,definition:toolTemplates[0],reason:"Herramienta sintética de QA"});assert.equal(tool.status,200);
 });
 await t.test("guardar un solo ítem conserva todos los demás y su historia",async()=>{
  prototype=(await (await post({action:"create",sourceId:"personalidad_trabajo"})).json()).id;
  const original=await (await api.GET(req(`?prototype=${prototype}`))).json(),item={...original.definition.items[0],prompt:"Ítem modificado por separado en QA"};
  const saved=await post({action:"save-item",id:prototype,expectedRevision:1,item,reason:"Edición individual de un reactivo sintético"});assert.equal(saved.status,200,await saved.clone().text());
  const current=await (await api.GET(req(`?prototype=${prototype}`))).json();assert.equal(current.itemHistory[item.id].at(-1).itemRevision,2);assert.equal(current.itemHistory[original.definition.items[1].id].at(-1).itemRevision,1);assert.deepEqual(current.definition.items.slice(1),original.definition.items.slice(1));
  assert.equal((await post({action:"save-item",id:prototype,expectedRevision:2,item:{...item,id:"ajeno"},reason:"No pertenece"})).status,400);
  assert.notEqual((await post({action:"save-item",id:prototype,expectedRevision:1,item,reason:"Revisión vencida"})).status,200);
 });
 await t.test("comparación entre revisiones e índice sin respuestas originales",async()=>{
  const first=await (await post({action:"simulate",id:prototype,revision:1})).json(),second=await (await post({action:"simulate",id:prototype,revision:2})).json();
  const comparison=await api.GET(req(`?compare=${first.sample.id},${second.sample.id}`));assert.equal(comparison.status,200,await comparison.clone().text());const data=await comparison.json();assert.equal(data.comparison.compatible,false);assert.equal(data.comparison.synthetic,true);assert.equal(data.comparison.items.length,30);
  const detail=await (await api.GET(req(`?prototype=${prototype}`))).json();assert.equal(detail.allSamples.length,2);assert.equal(detail.allSamples[0].rows,80);assert.equal(detail.itemSamples.pt01[0].observed,80);
  const indexed=(await asUser(gateway.db,ids.root,tx=>tx.query("select micro_lab_sample_index($1,2) as data",[prototype]))).rows[0].data;assert.equal(indexed[0].responses,undefined);
  assert.equal((await api.GET(req(`?compare=${first.sample.id},${first.sample.id}`))).status,400);
  const usageResponse=await api.GET(req("?usage=personalidad_trabajo"));assert.equal(usageResponse.status,200,await usageResponse.clone().text());const usage=await usageResponse.json();assert.equal(usage.usage.sourceId,"personalidad_trabajo");assert.equal(usage.usage.items.length,30);assert.ok(!JSON.stringify(usage).includes("candidato"));
 });
 await t.test("SQL de comprobación de la mesa",async()=>{
  const sql=await readFile(new URL("../supabase/setup/laboratorio/COMPROBAR_MESA.sql",import.meta.url),"utf8"),checks=await gateway.db.query(sql);assert.equal(checks.rows.length,10);assert.ok(checks.rows.every(c=>c.correcto===true));
 });
 await t.test("la revocación bloquea todos los nuevos RPC y recursos",async()=>{
  await gateway.db.query("update microhub_admins set is_active=false where user_id=$1",[ids.root]);
  for(const path of ["?resources=1",`?resource=${resource}`,"?usage=personalidad_trabajo"] )assert.equal((await api.GET(req(path))).status,403);
  assert.equal((await asUser(gateway.db,ids.root,tx=>tx.query("select * from micro_lab_resources"))).rows.length,0);
 });
 }finally{await gateway.close();}
});
