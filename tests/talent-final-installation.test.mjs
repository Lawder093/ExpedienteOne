import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {database,ids} from "./ecosystem-db.mjs";
const bundle=await readFile(new URL('../supabase/setup/microtalento-final/02_INSTALAR_PENDIENTES.sql',import.meta.url),'utf8');
test("instalador pendiente se aplica dos veces conservando respuestas, propietarios y PDF",async()=>{
 const db=await database("202612140001");
 try{
 await db.query("insert into reclutadores(id,nombre,email)values($1,'Titular QA','professional@example.invalid')",[ids.professional]);
 const org=(await db.query("insert into micro_organizations(name,slug)values('QA','qa-package')returning id")).rows[0];const w=(await db.query("insert into micro_workspaces(organization_id,name)values($1,'QA')returning id",[org.id])).rows[0];
 const b=(await db.query("insert into baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas)values($1,$2,$3,'QA','custom','[]')returning id",[ids.professional,org.id,w.id])).rows[0];
 await db.query("insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id,estado,respuestas,resultados,pdf_path,pdf_hash)values('IB-QA',$1,$2,$3,$4,'completado','{\"pt01\":3}','{\"total\":1}','evaluaciones-pdf/ficticio.pdf',$5)",[b.id,ids.professional,org.id,w.id,'c'.repeat(64)]);
 const before=(await db.query("select * from sesiones_evaluacion")).rows;
 await db.exec(await readFile(new URL('../supabase/setup/microtalento-final/01_REVISAR_ANTES.sql',import.meta.url),'utf8'));
 await db.exec(bundle);await db.exec(bundle);assert.deepEqual((await db.query("select * from sesiones_evaluacion")).rows,before);
 for(const file of ['supabase/setup/laboratorio/COMPROBAR.sql','supabase/setup/laboratorio/COMPROBAR_MESA.sql','supabase/setup/COMPROBAR_CONSERVACION.sql','supabase/setup/microtalento-final/03_COMPROBAR.sql']){
  const result=await db.query(await readFile(new URL('../'+file,import.meta.url),'utf8'));assert.ok(result.rows.length);assert.ok(result.rows.every(r=>r.correcto===true),file);
 }
 const combined=await db.exec(await readFile(new URL('../supabase/setup/microtalento-final/04_COMPROBAR_TODO.sql',import.meta.url),'utf8'));
 assert.equal(combined.flatMap(r=>r.rows).length,33);assert.ok(combined.flatMap(r=>r.rows).every(r=>r.correcto===true));
 }finally{await db.close();}
});
test("un esquema parcial se rechaza y revierte sin eliminar datos ni promover permisos",async()=>{
 const db=await database("202612140001");try{
 await db.exec("create table micro_lab_prototypes(id integer primary key,nota text);insert into micro_lab_prototypes values(1,'Conservar')");
 await assert.rejects(db.exec(bundle),/instalación parcial/);await db.exec("rollback");
 assert.equal((await db.query("select nota from micro_lab_prototypes where id=1")).rows[0].nota,'Conservar');assert.equal((await db.query("select to_regclass('micro_candidate_drafts') as t")).rows[0].t,null);
 }finally{await db.close();}
});
