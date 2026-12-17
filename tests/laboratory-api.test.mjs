import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
import { evaluationGateway, QA_PUBLIC_KEY, QA_SERVICE_KEY } from "./ecosystem-gateway.mjs";
import { ids, asUser } from "./ecosystem-db.mjs";
import { readFile } from "node:fs/promises";

test("laboratorio: permisos, revisiones, recuperación, muestras y retiro seguro de ligas",async t=>{
 const gateway=await evaluationGateway(0);
 Object.assign(process.env,{SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY});
 const load=createTsLoader(), api=load("app/api/admin/laboratorio/route.ts"),recruiter=load("app/api/evaluaciones/recruiter/route.ts");
 const root=(await gateway.session(ids.root)).access_token,professional=(await gateway.session(ids.professional)).access_token,other=(await gateway.session(ids.other)).access_token;
 const request=(path="",body,token=root,workspace)=>new Request("http://qa.invalid/api/admin/laboratorio"+path,{method:body?"POST":"GET",headers:{authorization:`Bearer ${token}`,"content-type":"application/json",...(workspace?{"x-microhub-workspace":workspace}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const post=body=>api.POST(request("",body));
 let id,definition;
 try{
 await t.test("visitas y roles no autorizados no ven reactivos ni claves",async()=>{
  assert.equal((await api.GET(new Request("http://qa.invalid/api/admin/laboratorio"))).status,401);
  assert.equal((await api.GET(request("?source=etica_profesionalismo_v2",null,professional))).status,403);
  assert.equal((await api.POST(request("",{action:"create",sourceId:"etica_profesionalismo_v2"},other))).status,403);
  assert.equal((await asUser(gateway.db,ids.professional,tx=>tx.query("select * from micro_lab_prototypes"))).rows.length,0);
 });
 await t.test("todos los bancos se pueden copiar sin cambiar el catálogo operativo",async()=>{
  const data=await (await api.GET(request())).json();assert.equal(data.catalog.length,13);
  for(const source of data.catalog){const response=await api.GET(request(`?source=${source.id}`));assert.equal(response.status,200,await response.clone().text());assert.equal((await response.json()).definition.items.length,source.items);}
  const response=await post({action:"create",sourceId:"personalidad_trabajo"});assert.equal(response.status,201,await response.clone().text());id=(await response.json()).id;
  const current=await (await api.GET(request(`?prototype=${id}`))).json();definition=current.definition;assert.equal(current.revision,1);
 });
 await t.test("guardar conserva la revisión anterior y rechaza ediciones con una versión vencida",async()=>{
  const edited=structuredClone(definition);edited.items[0].prompt="Enunciado sintético revisado";
  const response=await post({action:"save",id,expectedRevision:1,definition:edited,reason:"Revisión sintética del enunciado"});assert.equal(response.status,200,await response.clone().text());assert.equal((await response.json()).revision,2);
  assert.notEqual((await (await api.GET(request(`?prototype=${id}&revision=1`))).json()).definition.items[0].prompt,edited.items[0].prompt);
  assert.notEqual((await post({action:"save",id,expectedRevision:1,definition:edited,reason:"Otra revisión simultánea"})).status,200);
  assert.equal((await gateway.db.query("select count(*)::int as n from micro_lab_revisions where prototype_id=$1",[id])).rows[0].n,2);
  await assert.rejects(asUser(gateway.db,ids.root,tx=>tx.query("update micro_lab_revisions set reason='alterado' where prototype_id=$1",[id])));
 });
 await t.test("muestras separadas por revisión, consentimiento e integridad del CSV",async()=>{
  const simulated=await post({action:"simulate",id,revision:2});assert.equal(simulated.status,200,await simulated.clone().text());const data=await simulated.json();assert.equal(data.analysis.n,80);assert.equal(data.sample.kind,"synthetic");
  const viewed=await api.GET(request(`?sample=${data.sample.id}`));assert.equal(viewed.status,200);assert.match(viewed.headers.get("cache-control"),/private, no-store/);
  const exportResponse=await api.GET(request(`?sample=${data.sample.id}&format=csv`));assert.equal(exportResponse.status,200);const csv=await exportResponse.text();assert.equal(csv.split("\n")[0],definition.items.map(i=>i.id).join(","));
  assert.equal((await post({action:"analyze",id,revision:2,csv,label:"Pilotaje sintético QA",save:true,authorized:false})).status,400);
  const unauthorizedColumns="nombre,"+csv;assert.equal((await post({action:"analyze",id,revision:2,csv:unauthorizedColumns})).status,400);
  const pilot=await post({action:"analyze",id,revision:2,csv,label:"Pilotaje ficticio QA",save:true,authorized:true,authorization:"Autorización de prueba: únicamente datos sintéticos."});assert.equal(pilot.status,200,await pilot.clone().text());
  assert.equal((await (await api.GET(request(`?prototype=${id}&revision=1`))).json()).samples.length,0);
  assert.equal((await (await api.GET(request(`?prototype=${id}&revision=2`))).json()).samples.length,2);
  assert.equal((await asUser(gateway.db,ids.professional,tx=>tx.query("select * from micro_lab_samples"))).rows.length,0);
 });
 await t.test("archivar conserva el historial y exige reactivar para editar",async()=>{
  assert.equal((await post({action:"archive",id,expectedRevision:2,archived:true})).status,200);
  assert.equal((await post({action:"save",id,expectedRevision:2,definition,reason:"No puede editar archivado"})).status,409);
  assert.equal((await post({action:"archive",id,expectedRevision:2,archived:false})).status,200);
 });
 await t.test("solo el titular puede retirar una liga creada y sin respuestas",async()=>{
  const command=async(action,data)=>(await asUser(gateway.db,ids.root,tx=>tx.query("select micro_admin_command($1,$2) as result",[action,JSON.stringify(data)]))).rows[0].result;
  const org=await command("organization.create",{name:"Institución QA de laboratorio"});
  await command("membership.set",{organization_id:org.id,workspace_id:org.workspace_id,email:"professional@example.invalid",role:"professional"});
  await command("membership.set",{organization_id:org.id,workspace_id:org.workspace_id,email:"other@example.invalid",role:"professional"});
  await command("contract.create",{organization_id:org.id,kind:"trial",modules:["microtalento"]});
  const talent=(body,token=professional)=>recruiter.POST(request("",body,token,org.workspace_id));
  const battery=await (await talent({action:"create-battery",name:"Batería ficticia",tests:[{prueba_id:"clinical-personalidad_trabajo"}]})).json();
  const created=await talent({action:"create-session",batteryId:battery.battery.id});assert.equal(created.status,200,await created.clone().text());const session=(await created.json()).session;
  const original=(await gateway.db.query("select * from sesiones_evaluacion where id=$1",[session.id])).rows[0];
  assert.equal((await talent({action:"discard-unused",sessionId:session.id},other)).status,403);
  assert.equal((await talent({action:"discard-unused",sessionId:session.id})).status,200);
  const withdrawn=(await gateway.db.query("select * from sesiones_evaluacion where id=$1",[session.id])).rows[0];assert.equal(withdrawn.estado,"bloqueado");assert.equal(withdrawn.motivo_bloqueo,"retirada_sin_uso");assert.notEqual(withdrawn.access_token,original.access_token);assert.equal(withdrawn.codigo,original.codigo);
  const second=(await (await talent({action:"create-session",batteryId:battery.battery.id})).json()).session;
  await gateway.db.query("update sesiones_evaluacion set estado='en_progreso',iniciado_en=now() where id=$1",[second.id]);
  assert.notEqual((await talent({action:"discard-unused",sessionId:second.id})).status,200);
  assert.equal((await gateway.db.query("select estado from sesiones_evaluacion where id=$1",[second.id])).rows[0].estado,"en_progreso");
  const usageResponse=await api.GET(request("?usage=personalidad_trabajo"));assert.equal(usageResponse.status,200,await usageResponse.clone().text());
  const usage=(await usageResponse.json()).usage;assert.equal(usage.blocked,1);assert.equal(usage.started,1);assert.equal(usage.completed,0);
  await gateway.db.query("update sesiones_evaluacion set estado='completado',respuestas=$2 where id=$1",[second.id,JSON.stringify({pt01:4})]);
  const received=(await (await api.GET(request("?usage=personalidad_trabajo"))).json()).usage;assert.equal(received.completed,1);assert.equal(received.items.find(i=>i.id==='pt01').received,1);assert.equal(received.items.find(i=>i.id==='pt02').received,0);assert.ok(!JSON.stringify(received).includes('Persona ficticia'));
  const audit=await gateway.db.query("select action,details from micro_admin_events where action in ('talent.unused.withdraw','laboratory.revision','laboratory.sample')");assert.ok(audit.rows.length>=5);assert.ok(audit.rows.every(e=>!JSON.stringify(e.details).includes("Enunciado")));
 });
 await t.test("guardados simultáneos no sobrescriben revisiones y el SQL de comprobación pasa",async()=>{
  const attempts=await Promise.all(["Primera edición concurrente","Segunda edición concurrente"].map(reason=>post({action:"save",id,expectedRevision:2,definition,reason})));
  assert.equal(attempts.filter(r=>r.status===200).length,1);
  assert.equal((await gateway.db.query("select count(*)::int as n from micro_lab_revisions where prototype_id=$1",[id])).rows[0].n,3);
  const query=await readFile(new URL("../supabase/setup/laboratorio/COMPROBAR.sql",import.meta.url),"utf8");
  const checks=await gateway.db.query(query);assert.equal(checks.rows.length,8);assert.ok(checks.rows.every(row=>row.correcto===true));
 });
 await t.test("revocar superadministración cierra API y RLS con una sesión todavía abierta",async()=>{
  await gateway.db.query("update microhub_admins set is_active=false where user_id=$1",[ids.root]);
  assert.equal((await api.GET(request(`?prototype=${id}`))).status,403);
  assert.equal((await asUser(gateway.db,ids.root,tx=>tx.query("select * from micro_lab_revisions"))).rows.length,0);
 });
 }finally{await gateway.close();}
});
