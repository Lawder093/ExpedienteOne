"use client";
import { useCallback, useEffect, useState } from "react";
import { resourceScore, type LabResource } from "@/lib/laboratory-resources";
import styles from "./laboratory-panel.module.css";
export type LabApi=(path?:string,body?:unknown)=>Promise<unknown>;
type ResourceRow={id:string;kind:string;title:string;current_revision:number;archived:boolean};
type Detail={id:string;revision:number;current_revision:number;archived:boolean;definition:LabResource;history:Array<{revision:number;reason:string;created_at:string}>};
const levels={alta_direccion:"Alta dirección",gerencia:"Gerencia",mando_medio:"Mando medio",coordinacion:"Coordinación",especialista:"Especialista"};
export function labDownload(content:string,name:string,type="application/json"){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csvCell(text:string){return '"'+(/^[=+@\-\t\r]/.test(text)?"'":"")+text.replaceAll('"','""')+'"';}
export function LaboratoryResources({kind,api,onDirty}:{kind:"profile"|"tool";api:LabApi;onDirty:(v:boolean)=>void}){
 const [rows,setRows]=useState<ResourceRow[]>([]),[templates,setTemplates]=useState<LabResource[]>([]),[template,setTemplate]=useState(0);
 const [detail,setDetail]=useState<Detail|null>(null),[draft,setDraft]=useState<LabResource|null>(null),[dirty,setDirty]=useState(false),[archived,setArchived]=useState(false);
 const [pending,setPending]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[reason,setReason]=useState(""),[competency,setCompetency]=useState(0);
 const [ratings,setRatings]=useState<Record<string,number|undefined>>({}),[checked,setChecked]=useState<Record<string,boolean>>({});
 const refresh=useCallback(async()=>{const data=await api("?resources=1") as {resources:ResourceRow[];templates:Record<string,LabResource[]>};setRows(data.resources.filter(r=>r.kind===kind));setTemplates(data.templates[kind]);},[api,kind]);
 useEffect(()=>{let active=true;void api("?resources=1").then(value=>{if(!active)return;const data=value as {resources:ResourceRow[];templates:Record<string,LabResource[]>};setRows(data.resources.filter(r=>r.kind===kind));setTemplates(data.templates[kind]);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api,kind]);
 useEffect(()=>{onDirty(dirty);return()=>onDirty(false);},[dirty,onDirty]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[dirty]);
 async function run(work:()=>Promise<void>){setPending(true);setError("");setMessage("");try{await work();}catch(e){setError(e instanceof Error?e.message:"No se pudo guardar.");}finally{setPending(false);}}
 async function open(id:string,revision?:number){const data=await api(`?resource=${id}${revision?`&revision=${revision}`:""}`) as Detail;setDetail(data);setDraft(data.definition);setDirty(false);setReason("");setCompetency(0);setRatings({});setChecked({});}
 function update(change:Partial<LabResource>){setDraft(v=>v?{...v,...change}:v);setDirty(true);setRatings({});setChecked({});}
 const c=draft?.competencies[competency],locked=pending||Boolean(detail?.archived);
 const score=draft?resourceScore(draft,ratings):null;
 return <section aria-label={kind==="profile"?"Perfiles de puesto":"Herramientas de adquisición de talento"}>
  <h3>{kind==="profile"?"Definir el puesto y sus evidencias":"Preparar el proceso de adquisición de talento"}</h3>
  <p>{kind==="profile"?"Plantillas editables para alta dirección, gerencia, mando medio y coordinación. Cada guardado conserva una revisión independiente.":"Guías de entrevista, matriz de evidencias, referencias e incorporación. Guarda tus propias preguntas, rúbricas y pasos."}</p>
  <p className={styles.notice}>Material de trabajo interno sujeto a revisión profesional. Las rúbricas son originales y no están validadas psicométricamente. No introduzcas nombres ni información de candidatos.</p>
  {error&&<p role="alert" className={styles.error}>{error}</p>}<p role="status">{message}</p>
  <div className={styles.library}><div>
   <label>Plantilla de {kind==="profile"?"perfil":"herramienta"}<select aria-label={`Plantilla de ${kind==="profile"?"perfil":"herramienta"}`} value={template} disabled={pending||dirty} onChange={e=>setTemplate(Number(e.target.value))}>{templates.map((t,i)=><option key={t.title} value={i}>{t.title}</option>)}</select></label>
   <button disabled={pending||dirty||!templates.length} onClick={()=>void run(async()=>{const result=await api("",{action:"resource-save",id:null,expectedRevision:0,definition:templates[template],reason:"Copia inicial de una plantilla original por revisar"}) as {id:string};await refresh();await open(result.id);setMessage("Copia guardada · revisión 1.");})}>Guardar plantilla de {kind==="profile"?"perfil":"herramienta"}</button>
  </div><div><label className={styles.check}><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/>Incluir recursos archivados</label>
   <label>{kind==="profile"?"Perfiles guardados":"Herramientas guardadas"}<select aria-label={kind==="profile"?"Perfiles guardados":"Herramientas guardadas"} value={detail?.id??""} disabled={pending||dirty} onChange={e=>{if(e.target.value)void run(()=>open(e.target.value));}}><option value="">Seleccionar</option>{rows.filter(r=>archived||!r.archived).map(r=><option key={r.id} value={r.id}>{r.title} · r{r.current_revision}{r.archived?" · Archivado":""}</option>)}</select></label>
   <p>{rows.length} recursos conservados.</p><button disabled={pending||dirty} onClick={()=>void run(refresh)}>Actualizar recursos</button>
  </div></div>
  {draft&&detail&&<>
   <div className={styles.toolbar}><strong>Revisión {detail.revision} · {detail.archived?"Archivado":dirty?"Cambios por guardar":"Guardado"}</strong><button disabled={pending||dirty} onClick={()=>void run(async()=>{await api("",{action:"resource-archive",id:detail.id,expectedRevision:detail.current_revision,archived:!detail.archived});await refresh();await open(detail.id);})}>{detail.archived?"Reactivar recurso":"Archivar recurso"}</button><button disabled={dirty} onClick={()=>labDownload(JSON.stringify({revision:detail.revision,definition:draft},null,2),`${kind}-r${detail.revision}.json`)}>Exportar definición JSON</button></div>
   <div className={styles.editor}>
    <label>Nombre del {kind==="profile"?"perfil":"recurso"}<input maxLength={200} disabled={locked} value={draft.title} onChange={e=>update({title:e.target.value})}/></label>
    <label>Nivel de responsabilidad<select value={draft.level} disabled={locked} onChange={e=>update({level:e.target.value as LabResource["level"]})}>{Object.entries(levels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <label>Propósito<textarea maxLength={5000} disabled={locked} value={draft.purpose} onChange={e=>update({purpose:e.target.value})}/></label>
    <label>Responsabilidades y alcance<textarea maxLength={10000} disabled={locked} value={draft.responsibilities} onChange={e=>update({responsibilities:e.target.value})}/></label>
    <label>Competencia a editar<select value={competency} onChange={e=>setCompetency(Number(e.target.value))}>{draft.competencies.map((v,i)=><option key={v.id} value={i}>{i+1}. {v.name}</option>)}</select></label>
    {c&&<fieldset disabled={locked}><legend>Competencia · {c.id}</legend>
     <label>Nombre de la competencia<input maxLength={160} value={c.name} onChange={e=>update({competencies:draft.competencies.map((v,i)=>i===competency?{...v,name:e.target.value}:v)})}/></label>
     <label>Definición observable<textarea maxLength={2000} value={c.description} onChange={e=>update({competencies:draft.competencies.map((v,i)=>i===competency?{...v,description:e.target.value}:v)})}/></label>
     <label>Peso relativo · 1 a 100<input type="number" min={1} max={100} step={1} value={c.weight} onChange={e=>update({competencies:draft.competencies.map((v,i)=>i===competency?{...v,weight:Number(e.target.value)}:v)})}/></label>
     <label>Pregunta de entrevista<textarea maxLength={2000} value={c.question} onChange={e=>update({competencies:draft.competencies.map((v,i)=>i===competency?{...v,question:e.target.value}:v)})}/></label>
     <label>Anclajes de la rúbrica · niveles 1 a 5<textarea maxLength={3000} value={c.anchors} onChange={e=>update({competencies:draft.competencies.map((v,i)=>i===competency?{...v,anchors:e.target.value}:v)})}/></label>
     <button disabled={draft.competencies.length<=1} onClick={()=>{update({competencies:draft.competencies.filter((_,i)=>i!==competency)});setCompetency(0);}}>Quitar competencia</button>
    </fieldset>}
    <button disabled={locked||draft.competencies.length>=30} onClick={()=>{update({competencies:[...draft.competencies,{id:`c_${crypto.randomUUID().slice(0,8)}`,name:"Nueva competencia",description:"",weight:1,question:"",anchors:""}]});setCompetency(draft.competencies.length);}}>Agregar competencia</button>
    <h4>Pasos del proceso</h4>{draft.steps.map((step,index)=><fieldset key={step.id} disabled={locked}><legend>Paso {index+1}</legend><label>Nombre del paso<input maxLength={200} value={step.label} onChange={e=>update({steps:draft.steps.map((v,i)=>i===index?{...v,label:e.target.value}:v)})}/></label><label>Instrucciones del paso<textarea maxLength={3000} value={step.guidance} onChange={e=>update({steps:draft.steps.map((v,i)=>i===index?{...v,guidance:e.target.value}:v)})}/></label><button onClick={()=>update({steps:draft.steps.filter((_,i)=>i!==index)})}>Quitar paso</button></fieldset>)}
    <button disabled={locked||draft.steps.length>=40} onClick={()=>update({steps:[...draft.steps,{id:`p_${crypto.randomUUID().slice(0,8)}`,label:"Nuevo paso",guidance:""}]})}>Agregar paso</button>
   </div>
   <div className={styles.save}><label>Motivo de revisión del recurso<input maxLength={1000} value={reason} disabled={locked} onChange={e=>setReason(e.target.value)}/></label><button disabled={locked||reason.trim().length<3} onClick={()=>void run(async()=>{const result=await api("",{action:"resource-save",id:detail.id,expectedRevision:detail.current_revision,definition:draft,reason}) as {id:string;revision:number};await refresh();await open(result.id);setMessage(`Recurso guardado · revisión ${result.revision}.`);})}>Guardar revisión del recurso</button>{dirty&&<button disabled={pending} onClick={()=>void run(()=>open(detail.id,detail.revision))}>Descartar cambios del recurso</button>}</div>
   <details><summary>Historial del {kind==="profile"?"perfil":"recurso"}</summary>{detail.history.map(h=><article className={styles.history} key={h.revision}><div><strong>Revisión {h.revision}</strong><p>{h.reason}</p><time>{new Date(h.created_at).toLocaleString("es-MX")}</time></div><button disabled={pending||dirty} onClick={()=>void run(()=>open(detail.id,h.revision))}>Abrir recurso r{h.revision}</button></article>)}</details>
   <section className={styles.notice} aria-label="Ensayo de la rúbrica"><h3>Ensayar la rúbrica y el seguimiento</h3><p>Ejercicio en memoria con datos ficticios. No se conserva, no genera resultados psicométricos ni decide contrataciones. El total se calcula únicamente cuando todas las competencias tienen valoración.</p>
    {draft.competencies.map(v=><label key={v.id}>{v.name} · peso {v.weight}<select value={ratings[v.id]??""} onChange={e=>setRatings(r=>({...r,[v.id]:e.target.value?Number(e.target.value):undefined}))}><option value="">Sin valorar</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} · consultar los anclajes de esta competencia</option>)}</select></label>)}
    <p role="status">{score?.observed} de {score?.total} competencias valoradas. Media ponderada: {score?.weightedMean?.toFixed(2)??"pendiente"} / 5. Sin punto de corte.</p>
    {draft.steps.map(v=><label className={styles.check} key={v.id}><input type="checkbox" checked={Boolean(checked[v.id])} onChange={e=>setChecked(c=>({...c,[v.id]:e.target.checked}))}/>{v.label}</label>)}
    <button onClick={()=>{setRatings({});setChecked({});}}>Reiniciar ensayo</button>
    <button disabled={dirty} onClick={()=>{const lines=[["Recurso","Revisión","Competencia","Peso","Pregunta","Anclajes"],...draft.competencies.map(v=>[draft.title,String(detail.revision),v.name,String(v.weight),v.question,v.anchors])];labDownload(lines.map(row=>row.map(csvCell).join(",")).join("\n"),`${kind}-rubrica-r${detail.revision}.csv`,"text/csv;charset=utf-8");}}>Descargar rúbrica CSV sin valoraciones</button>
   </section>
  </>}
 </section>;
}
