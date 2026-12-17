import {workspaceAccess} from "@/lib/ecosystem-server";
import {AccessError,accessFailure,identityRest,identityRpc} from "@/lib/micro-id-server";
import {createContactSheetPdf} from "@/lib/evaluation-pdf";
import {emptyTalentContact,contactPdfFields,talentContact,type TalentContact} from "@/lib/talent-contact";
const headers={"Cache-Control":"private, no-store",Vary:"Authorization, x-microhub-workspace","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const json=(data:unknown)=>Response.json(data,{headers});
function id(value:unknown){if(typeof value!=="string"||!/^[a-f0-9-]{36}$/i.test(value))throw new AccessError("Aplicación inválida.",400);return value;}
async function session(token:string,workspace:string,sessionId:string){
 const rows=await identityRest<Array<{id:string;reclutador_id:string;codigo:string;estado:string;candidato_nombre:string|null;candidato_edad:number|null}>>(token,`sesiones_evaluacion?workspace_id=eq.${workspace}&id=eq.${sessionId}&select=id,reclutador_id,codigo,estado,candidato_nombre,candidato_edad&limit=1`);
 if(!rows[0])throw new AccessError("Candidatura no encontrada en este espacio.",404);return rows[0];
}
export async function GET(request:Request){try{
 const {token,user,workspace}=await workspaceAccess(request),sessionId=id(new URL(request.url).searchParams.get("sessionId")),s=await session(token,workspace.id,sessionId);
 const rows=await identityRest<Array<{revision:number;definition:TalentContact;updated_at:string}>>(token,`micro_talent_contacts?session_id=eq.${sessionId}&select=revision,definition,updated_at&limit=1`);
 if(new URL(request.url).searchParams.get("format")==="pdf"){
  if(!rows[0])throw new AccessError("Guarda la ficha antes de descargarla.",409);
  const pdf=createContactSheetPdf(s.codigo,rows[0].revision,contactPdfFields(talentContact.parse(rows[0].definition),s.estado));
  return new Response(pdf,{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="ficha-${s.codigo}-r${rows[0].revision}.pdf"`}});
 }
 const history=await identityRest(token,`micro_talent_contact_revisions?session_id=eq.${sessionId}&select=revision,definition,reason,saved_at&order=revision.desc&limit=100`);
 return json({code:s.codigo,status:s.estado,revision:rows[0]?.revision??0,definition:rows[0]?talentContact.parse(rows[0].definition):{...emptyTalentContact,nombre:s.candidato_nombre??"",edad:s.candidato_edad},readOnly:s.reclutador_id!==user.id,history});
 }catch(error){const r=accessFailure(error);Object.entries(headers).forEach(([k,v])=>r.headers.set(k,v));return r;}}
export async function POST(request:Request){try{
 const {token,user,workspace}=await workspaceAccess(request),text=await request.text();if(text.length>65000)throw new AccessError("Ficha demasiado extensa.",413);
 const body=JSON.parse(text);if(!body||typeof body!=="object"||Array.isArray(body))throw new AccessError("Solicitud inválida.",400);const sessionId=id(body.sessionId),s=await session(token,workspace.id,sessionId);
 if(s.reclutador_id!==user.id)throw new AccessError("El histórico compartido es de solo lectura.",403);
 const parsed=talentContact.safeParse(body.definition);if(!parsed.success)throw new AccessError("Revisa los campos, edades e importes de la ficha.",400);
 if(!Number.isInteger(body.expectedRevision)||body.expectedRevision<0||typeof body.reason!=="string"||body.reason.trim().length<3||body.reason.length>1000)throw new AccessError("Indica el motivo y la revisión vigente.",400);
 const revision=await identityRpc(token,"micro_talent_contact_save",{p_workspace:workspace.id,p_session:sessionId,p_expected:body.expectedRevision,p_definition:parsed.data,p_reason:body.reason});return json({ok:true,revision});
 }catch(error){const r=accessFailure(error);Object.entries(headers).forEach(([k,v])=>r.headers.set(k,v));return r;}}
