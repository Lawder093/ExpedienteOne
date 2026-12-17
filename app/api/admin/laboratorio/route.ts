import { CATALOGO_ITEMS } from "@/lib/evaluacion/catalogo-items";
import { randomInt } from "node:crypto";
import { AccessError, identityRest, identityRpc } from "@/lib/micro-id-server";
import { reliabilityAccess } from "@/lib/reliability-server";
import { labCatalog, labRevision, labSource } from "@/lib/laboratory-server";
import { laboratoryDefinition, parseLabCsv, validateLabRows, labCsv, type LabAnswer } from "@/lib/laboratory";
import { laboratoryResource, profileTemplates, toolTemplates } from "@/lib/laboratory-resources";
import { itemTimeline, compareLab, type RevisionEntry } from "@/lib/laboratory-insights";
import { analyzeLab } from "@/lib/laboratory-statistics";

function CATALOG_SOURCE(id:string){const source=CATALOGO_ITEMS[id];if(!source)throw new AccessError("Instrumento no encontrado.",404);return source;}
export const dynamic = "force-dynamic";
const headers = { "Cache-Control":"private, no-store, max-age=0", Vary:"Authorization", "X-Robots-Tag":"noindex, nofollow, noarchive", "X-Content-Type-Options":"nosniff" };
const json = (value: unknown, status=200) => Response.json(value,{status,headers});
function failure(error: unknown) { return json({ error: error instanceof Error ? error.message : "No se pudo procesar el laboratorio." }, error instanceof AccessError ? error.status : 400); }
export async function GET(request: Request) {
  try {
    const { token } = await reliabilityAccess(request);
    const query = new URL(request.url).searchParams;
    if(query.has("resources")) {
      const resources=await identityRest(token,"micro_lab_resources?select=id,kind,title,current_revision,archived,updated_at&order=updated_at.desc&limit=200");
      return json({resources,templates:{profile:profileTemplates,tool:toolTemplates}});
    }
    if(query.has("resource")) {
      const id=query.get("resource")!;if(!/^[a-f0-9-]{36}$/i.test(id))throw new AccessError("Recurso inválido.",400);
      const resources=await identityRest<Array<{id:string;current_revision:number;archived:boolean}>>(token,`micro_lab_resources?id=eq.${id}&select=id,current_revision,archived&limit=1`);
      if(!resources[0])throw new AccessError("Recurso no encontrado.",404);
      const revision=query.has("revision")?Number(query.get("revision")):resources[0].current_revision;
      if(!Number.isInteger(revision)||revision<1)throw new AccessError("Revisión inválida.",400);
      const rows=await identityRest<Array<{definition:unknown}>>(token,`micro_lab_resource_revisions?resource_id=eq.${id}&revision=eq.${revision}&select=definition&limit=1`);
      if(!rows[0])throw new AccessError("Revisión no encontrada.",404);
      const history=await identityRest(token,`micro_lab_resource_revisions?resource_id=eq.${id}&select=revision,reason,created_at&order=revision.desc&limit=200`);
      return json({...resources[0],revision,definition:laboratoryResource.parse(rows[0].definition),history});
    }
    if(query.has("compare")) {
      const ids=query.get("compare")!.split(",");
      if(ids.length!==2||ids.some(id=>!/^[a-f0-9-]{36}$/i.test(id))||ids[0]===ids[1])throw new AccessError("Selecciona dos muestras diferentes.",400);
      const entries=await Promise.all(ids.map(async id=>{
        const rows=await identityRest<Array<{prototype_id:string;revision:number;kind:string;label:string;responses:LabAnswer[][]}>>(token,`micro_lab_samples?id=eq.${id}&select=prototype_id,revision,kind,label,responses&limit=1`);
        if(!rows[0])throw new AccessError("Muestra no encontrada.",404);
        const s=rows[0],version=await labRevision(token,s.prototype_id,s.revision);
        return {...s,definition:version.definition,analysis:analyzeLab(version.definition,s.responses)};
      }));
      if(entries[0].prototype_id!==entries[1].prototype_id)throw new AccessError("Compara muestras del mismo prototipo.",400);
      return json({comparison:compareLab(entries[0],entries[1]),samples:entries.map(s=>({revision:s.revision,label:s.label,kind:s.kind}))});
    }
    if (query.has("source")) return json({ definition: await labSource(query.get("source")!) });
    if (query.has("sample")) {
      const id = query.get("sample")!;
      if (!/^[a-f0-9-]{36}$/i.test(id)) throw new AccessError("Muestra inválida.",400);
      const samples = await identityRest<Array<{prototype_id:string;revision:number;kind:string;label:string;responses:LabAnswer[][]}>>(token,`micro_lab_samples?id=eq.${id}&select=prototype_id,revision,kind,label,responses&limit=1`);
      if (!samples[0]) throw new AccessError("Muestra no encontrada.",404);
      const sample=samples[0], version=await labRevision(token,sample.prototype_id,sample.revision);
      const rows=validateLabRows(version.definition,sample.responses);
      if (query.get("format")==="csv") return new Response(labCsv(version.definition,rows),{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="muestra-${id}-r${sample.revision}.csv"`}});
      return json({ sample:{id,kind:sample.kind,label:sample.label,revision:sample.revision},analysis:analyzeLab(version.definition,rows) });
    }
    if (query.has("prototype")) {
      const id=query.get("prototype")!, revision=query.has("revision")?Number(query.get("revision")):undefined;
      const version=await labRevision(token,id,revision);
      const history=await identityRest(token,`micro_lab_revisions?prototype_id=eq.${id}&select=revision,reason,created_at&order=revision.desc&limit=200`);
      const samples=await identityRest(token,`micro_lab_samples?prototype_id=eq.${id}&revision=eq.${version.revision}&select=id,label,kind,revision,created_at&order=created_at.desc&limit=50`);
      const definitions=await identityRest<RevisionEntry[]>(token,`micro_lab_revisions?prototype_id=eq.${id}&select=revision,definition,reason,created_at&order=revision.desc&limit=1000`);
      // El historial individual se deriva de las instantáneas inmutables; no se guarda una segunda copia mutable.
      const itemHistory=Object.fromEntries(version.definition.items.map(item=>[item.id,itemTimeline(definitions.filter(v=>v.revision<=version.revision),item.id)]));
      const sampleRows=await identityRpc<Array<{id:string;label:string;kind:string;revision:number;created_at:string;rows:number;observed:Array<{id:string;count:number}>}>>(token,"micro_lab_sample_index",{p_prototype:id,p_revision:version.revision});
      const allSamples=sampleRows.map(s=>({id:s.id,label:s.label,kind:s.kind,revision:s.revision,created_at:s.created_at,rows:s.rows}));
      const itemSamples=Object.fromEntries(version.definition.items.map(item=>[item.id,sampleRows.filter(s=>s.revision===version.revision).map(s=>({id:s.id,label:s.label,kind:s.kind,rows:s.rows,observed:s.observed.find(v=>v.id===item.id)?.count??0}))]));
      return json({...version,history,samples,allSamples,itemHistory,itemSamples,samplesTruncated:sampleRows.length===200,historyTruncated:definitions.length===1000});
    }
    if(query.has("usage")) {
      const source=CATALOG_SOURCE(query.get("usage")!);
      const usage=await identityRpc(token,"micro_lab_usage",{p_source:source.id,p_items:source.items.map(i=>i.id)});
      return json({usage});
    }
    const prototypes=await identityRest(token,"micro_lab_prototypes?select=id,title,source_test_id,current_revision,archived,updated_at&order=updated_at.desc&limit=200");
    return json({catalog:labCatalog(),prototypes});
  } catch(error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    const { token }=await reliabilityAccess(request);
    const text=await request.text(); if(text.length>1_100_000) throw new AccessError("Solicitud demasiado grande.",413);
    const body=JSON.parse(text);
    if(body.action==="resource-save") {
      const definition=laboratoryResource.safeParse(body.definition);
      if(!definition.success)throw new AccessError(definition.error.issues.map(i=>i.message).join(" "),400);
      if(body.id!==null&&!/^[a-f0-9-]{36}$/i.test(String(body.id)))throw new AccessError("Recurso inválido.",400);
      return json(await identityRpc(token,"micro_lab_resource_save",{p_id:body.id,p_expected:body.expectedRevision,p_definition:definition.data,p_reason:body.reason}));
    }
    if(body.action==="resource-archive") {
      if(!/^[a-f0-9-]{36}$/i.test(String(body.id))||typeof body.archived!=="boolean")throw new AccessError("Recurso inválido.",400);
      await identityRpc(token,"micro_lab_resource_archive",{p_id:body.id,p_expected:body.expectedRevision,p_archived:body.archived});return json({ok:true});
    }
    if (body.action==="create") {
      if(typeof body.sourceId!=="string") throw new AccessError("Selecciona un instrumento.",400);
      const definition=await labSource(body.sourceId);
      return json(await identityRpc(token,"micro_lab_save",{p_id:null,p_expected:0,p_definition:definition,p_reason:"Copia inicial del banco operativo",p_source:body.sourceId}),201);
    }
    const version=await labRevision(token,String(body.id??""),body.action==="save"||body.action==="save-item"||body.action==="archive"?undefined:Number(body.revision));
    if(body.action==="save-item") {
      if(version.archived)throw new AccessError("Reactiva el prototipo antes de editar.",409);
      if(!body.item||!version.definition.items.some(i=>i.id===body.item.id))throw new AccessError("El ítem no pertenece a esta revisión.",400);
      const definition=laboratoryDefinition.parse({...version.definition,items:version.definition.items.map(i=>i.id===body.item.id?body.item:i)});
      return json(await identityRpc(token,"micro_lab_save",{p_id:version.id,p_expected:body.expectedRevision,p_definition:definition,p_reason:body.reason,p_source:null}));
    }
    if(body.action==="save") {
      if(version.archived) throw new AccessError("Reactiva el prototipo antes de editar.",409);
      const definition=laboratoryDefinition.safeParse(body.definition);
      if(!definition.success) throw new AccessError(definition.error.issues.map(i=>i.message).join(" "),400);
      return json(await identityRpc(token,"micro_lab_save",{p_id:version.id,p_expected:body.expectedRevision,p_definition:definition.data,p_reason:body.reason,p_source:null}));
    }
    if(body.action==="archive" && typeof body.archived==="boolean") {
      await identityRpc(token,"micro_lab_archive",{p_id:version.id,p_expected:body.expectedRevision,p_archived:body.archived});
      return json({ok:true});
    }
    if(body.action==="simulate"||body.action==="analyze") {
      let rows:LabAnswer[][];
      const synthetic=body.action==="simulate";
      if(synthetic) rows=Array.from({length:80},()=>version.definition.items.map(item=>item.type==="likert"?randomInt(1,6):item.options[randomInt(item.options.length)].value));
      else if(typeof body.csv==="string") rows=parseLabCsv(version.definition,body.csv);
      else throw new AccessError("Carga un CSV con respuestas desidentificadas.",400);
      const analysis=analyzeLab(version.definition,rows);
      let sampleId;
      if(synthetic || body.save===true) {
        if(!synthetic && (body.authorized!==true || typeof body.authorization!=="string" || body.authorization.trim().length<10)) throw new AccessError("Confirma la autorización del pilotaje y documenta su alcance.",400);
        sampleId=await identityRpc(token,"micro_lab_add_sample",{p_prototype:version.id,p_revision:version.revision,p_kind:synthetic?"synthetic":"authorized_pilot",p_label:synthetic?"Simulación de software · 80 filas":body.label,p_authorization:synthetic?"Datos sintéticos generados para comprobar el software; no evidencia con personas.":body.authorization,p_responses:rows});
      }
      return json({analysis,sample:{id:sampleId,revision:version.revision,kind:synthetic?"synthetic":"authorized_pilot",label:synthetic?"Datos sintéticos":body.label}});
    }
    throw new AccessError("Operación no disponible.",400);
  } catch(error) { return failure(error); }
}
