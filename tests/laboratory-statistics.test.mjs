import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
const load=createTsLoader();
const {laboratoryDefinition,parseLabCsv,labCsv,validateLabRows}=load("lib/laboratory.ts");
const {describe,alpha,analyzeLab}=load("lib/laboratory-statistics.ts");
const definition=laboratoryDefinition.parse({title:"Escala sintética",instructions:"Prueba",notes:"",items:[
 {id:"q1",prompt:"Directo",dimension:"D",type:"likert",reverse:false,options:[]},
 {id:"q2",prompt:"Inverso",dimension:"D",type:"likert",reverse:true,options:[]},
]});
test("estadísticos de referencia, varianza muestral y alfa sin umbrales inventados",()=>{
 const d=describe([1,2,3,4]);assert.equal(d.mean,2.5);assert.equal(d.median,2.5);assert.ok(Math.abs(d.sd-Math.sqrt(5/3))<1e-12);
 assert.equal(describe([]).mean,null);assert.equal(describe([3]).sd,null);
 assert.ok(Math.abs(alpha([[1,2],[2,3],[3,4],[4,5]])-1)<1e-12);
 assert.equal(alpha([[1,1],[1,1],[1,1]]),null);assert.equal(alpha([[1,2]]),null);
 assert.ok(alpha([[1,5],[2,4],[3,3],[4,4]])<0);
});
test("inversión, omisiones, correlación corregida y extremos del histograma",()=>{
 const rows=[[1,5],[2,4],[3,3],[5,1],[null,2]],copy=JSON.stringify(rows);
 const a=analyzeLab(definition,rows),d=a.dimensions[0];
 assert.equal(JSON.stringify(rows),copy);assert.equal(a.complete,4);assert.equal(d.n,4);assert.equal(d.omitted,1);
 assert.ok(Math.abs(d.alpha-1)<1e-12);assert.equal(d.itemStats[0].omitted,1);assert.ok(Math.abs(d.itemStats[0].itemRestCorrelation-1)<1e-12);
 assert.equal(d.histogram.reduce((n,b)=>n+b.count,0),4);assert.equal(d.histogram[0].count,1);assert.equal(d.histogram[9].count,1);
 assert.equal(d.itemStats[1].frequencies.find(f=>f.value===2).count,1);
});
test("CSV conserva omisiones y rechaza identificadores y valores inválidos",()=>{
 const rows=[[1,5],[null,3]];assert.deepEqual(parseLabCsv(definition,labCsv(definition,rows)),rows);
 assert.deepEqual(parseLabCsv(definition,'q1,q2\n"1","5"\n'),[[1,5]]);
 assert.throws(()=>parseLabCsv(definition,"nombre,q1,q2\nPersona,1,5\n"),/datos personales/);
 assert.throws(()=>validateLabRows(definition,[[0,5]]),/fuera/);
 assert.throws(()=>validateLabRows(definition,[[true,3]]),/fuera/);
 assert.throws(()=>parseLabCsv(definition,'q1,q2\n"1,5'),/sin cerrar/);
 const bad=structuredClone(definition);bad.items[1].id="q1";assert.equal(laboratoryDefinition.safeParse(bad).success,false);
});
