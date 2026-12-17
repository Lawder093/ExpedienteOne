import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {createTsLoader} from "./load-typescript.mjs";
import {evaluationGateway,QA_PUBLIC_KEY,QA_SERVICE_KEY} from "./ecosystem-gateway.mjs";
import {ids,asUser} from "./ecosystem-db.mjs";
const load=createTsLoader(),{talentContact,emptyTalentContact,contactPdfFields}=load("lib/talent-contact.ts"),{createContactSheetPdf}=load("lib/evaluation-pdf.ts");
const fake={...emptyTalentContact,nombre:"Persona ficticia QA",edad:38,pretension_mensual_neta_mxn:14000,lugar_origen:"Ciudad ficticia",escolaridad:"Licenciatura sintética\nPosgrado en proceso",experiencia:"Ejemplo ficticio para pruebas.",referencias_laborales:"En proceso",psicometria_observaciones:"Pendiente de revisión profesional"};
test("ficha: esquema estricto, campos opcionales y PDF paginado sin omitir notas",()=>{
 assert.equal(talentContact.safeParse(fake).success,true);assert.equal(talentContact.safeParse({...fake,edad:2}).success,false);assert.equal(talentContact.safeParse({...fake,pretension_mensual_neta_mxn:-1}).success,false);assert.equal(talentContact.safeParse({...fake,role:"root"}).success,false);
 const fields=contactPdfFields({...fake,notas:"Texto de prueba ".repeat(400)},"completado"),pdf=Buffer.from(createContactSheetPdf("IB-QA",1,fields)).toString("latin1");
 assert.match(pdf,/^%PDF-/);assert.ok((pdf.match(/\/Type \/Page\b/g)||[]).length>=3);assert.ok(pdf.includes(Buffer.from("Ficha de contacto","latin1").toString("hex")));assert.ok(pdf.includes(Buffer.from("En proceso","latin1").toString("hex")));
});
test("fichas reales de API: aislamiento, historia, concurrencia, PDF y conservación de respuestas",async t=>{
 const gateway=await evaluationGateway(0);Object.assign(process.env,{SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY});
 const loader=createTsLoader(),api=loader("app/api/evaluaciones/contacto/route.ts"),recruiter=loader("app/api/evaluaciones/recruiter/route.ts"),candidate=loader("app/api/evaluaciones/sesion/route.ts");
 const owner=(await gateway.session(ids.professional)).access_token,other=(await gateway.session(ids.other)).access_token,root=(await gateway.session(ids.root)).access_token;
 const command=async(action,data)=>(await asUser(gateway.db,ids.root,tx=>tx.query("select micro_admin_command($1,$2) as result",[action,JSON.stringify(data)]))).rows[0].result;
 const req=(path,body,token=owner,space=org.workspace_id,cookie)=>new Request("http://qa.invalid/api"+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",authorization:`Bearer ${token}`,"x-microhub-workspace":space,...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
 let org,session,snapshot;
 try{
 org=await command("organization.create",{name:"Ficha sintética QA"});
 for(const email of ["professional@example.invalid","other@example.invalid"])await command("membership.set",{organization_id:org.id,workspace_id:org.workspace_id,email,role:"professional"});
 await command("contract.create",{organization_id:org.id,kind:"trial",modules:["microtalento"]});
 const {battery}=await (await recruiter.POST(req("",{action:"create-battery",name:"Ficha sintética",tests:[{prueba_id:"clinical-personalidad_trabajo"}]}))).json();
 session=(await (await recruiter.POST(req("",{action:"create-session",batteryId:battery.id}))).json()).session;
 const started=await candidate.POST(req("",{action:"start",code:session.codigo,accessToken:session.access_token,name:"Identidad ficticia original",age:32}));assert.equal(started.status,200,await started.clone().text());const data=await started.json(),cookie=started.headers.get("set-cookie").split(";")[0];
 assert.equal((await candidate.POST(req("",{action:"complete",code:session.codigo,accessToken:session.access_token,sessionId:session.id,responses:Object.fromEntries(data.items.map(i=>[i.id,3]))},owner,org.workspace_id,cookie))).status,200);
 snapshot=(await gateway.db.query("select * from sesiones_evaluacion where id=$1",[session.id])).rows[0];
 const get=(token=owner,space=org.workspace_id,format="")=>api.GET(req(`?sessionId=${session.id}${format}`,null,token,space));
 const save=(definition,expectedRevision,token=owner)=>api.POST(req("",{sessionId:session.id,definition,expectedRevision,reason:"Revisión sintética de contacto"},token));
 await t.test("identidad original, accesos de terceros y ausencia de acceso público",async()=>{
  const initial=await (await get()).json();assert.equal(initial.definition.nombre,"Identidad ficticia original");assert.equal(initial.revision,0);
  assert.equal((await api.GET(new Request(`http://qa.invalid/api?sessionId=${session.id}`))).status,401);
  assert.notEqual((await get(other)).status,200);assert.notEqual((await get(root)).status,200);assert.notEqual((await save(fake,0,other)).status,200);
 });
 await t.test("guardar conserva el reporte original y registra versión sin datos sensibles en bitácora",async()=>{
  const r=await save(fake,0);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).revision,1);
  const current=await (await get()).json();assert.equal(current.definition.nombre,fake.nombre);assert.equal(current.history.length,1);assert.deepEqual((await gateway.db.query("select * from sesiones_evaluacion where id=$1",[session.id])).rows[0],snapshot);
  const audit=(await gateway.db.query("select details from micro_admin_events where action='talent.contact.revision'")).rows;assert.ok(audit.length);assert.ok(audit.every(r=>!JSON.stringify(r).includes(fake.nombre)));
 });
 await t.test("RLS y validación de base de datos bloquean solicitudes directas",async()=>{
  await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query("update micro_talent_contacts set definition='{}' where session_id=$1",[session.id])));
  assert.equal((await asUser(gateway.db,ids.other,tx=>tx.query("select * from micro_talent_contacts"))).rows.length,0);
  await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query("select micro_talent_contact_save($1,$2,1,$3,'Inválido directo')",[org.workspace_id,session.id,JSON.stringify({...fake,edad:999})])));
  assert.equal((await save({...fake,role:"root"},1)).status,400);
  assert.equal((await save({...fake,pretension_mensual_neta_mxn:-3},1)).status,400);
 });
 await t.test("concurrencia e historial: una edición gana y la otra no sobrescribe",async()=>{
  const results=await Promise.all([save({...fake,notas:"Cambio A sintético"},1),save({...fake,notas:"Cambio B sintético"},1)]);assert.equal(results.filter(r=>r.status===200).length,1);
  const current=await (await get()).json();assert.equal(current.history.length,2);assert.deepEqual(current.history.find(h=>h.revision===1).definition,fake);
  assert.equal((await save(fake,2)).status,200);assert.equal((await (await get()).json()).history.length,3);
 });
 await t.test("PDF de ficha independiente y mismo PDF/respuestas psicométricas",async()=>{
  const r=await get(owner,org.workspace_id,"&format=pdf");assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/private, no-store/);assert.match(r.headers.get("content-disposition"),/ficha-/);assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,5).toString(),"%PDF-");
  assert.deepEqual((await gateway.db.query("select * from sesiones_evaluacion where id=$1",[session.id])).rows[0],snapshot);
  const hash=createHash("sha256").update(gateway.objects.get(snapshot.pdf_path).bytes).digest("hex");assert.equal(hash,snapshot.pdf_hash);
 });
 await t.test("delegación explícita es solo lectura y revocación cierra la ficha",async()=>{
  await gateway.db.query("insert into micro_talent_delegations(workspace_id,owner_id,grantee_id,reason) values($1,$2,$3,'QA ficticio')",[org.workspace_id,ids.professional,ids.other]);
  const response=await get(other);assert.equal(response.status,200);assert.equal((await response.json()).readOnly,true);assert.equal((await save(fake,3,other)).status,403);
  await gateway.db.query("update micro_talent_delegations set is_active=false where grantee_id=$1",[ids.other]);assert.notEqual((await get(other)).status,200);
  await gateway.db.query("update micro_profiles set is_active=false where user_id=$1",[ids.professional]);assert.notEqual((await get()).status,200);
 });
 }finally{await gateway.close();}
});
