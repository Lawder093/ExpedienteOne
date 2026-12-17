"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { labCsv, type LabDefinition } from "@/lib/laboratory";
import type { LabAnalysis } from "@/lib/laboratory-statistics";
import { LaboratoryResources } from "./laboratory-resources";
import { LaboratoryComparison, LaboratoryItemAudit, LaboratoryUsage } from "./laboratory-insights";
import styles from "./laboratory-panel.module.css";

type Prototype={id:string;title:string;source_test_id:string;current_revision:number;archived:boolean};
type Sample={id:string;label:string;kind:string;revision:number};
type Detail={source_test_id:string;allSamples:Array<Sample&{rows:number}>;itemHistory:Record<string,Array<{testRevision:number;itemRevision:number;changed:boolean;item:LabDefinition["items"][number];reason:string;date:string}>>;itemSamples:Record<string,Array<{id:string;label:string;kind:string;rows:number;observed:number}>>;historyTruncated:boolean;samplesTruncated:boolean;id:string;revision:number;current_revision:number;archived:boolean;definition:LabDefinition;history:Array<{revision:number;reason:string;created_at:string}>;samples:Sample[]};
const fmt=(value:number|null|undefined)=>value==null?"No estimable":new Intl.NumberFormat("es-MX",{maximumFractionDigits:3}).format(value);
function download(text:string,name:string,type="text/csv;charset=utf-8") {
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function Distribution({dimension}:{dimension:LabAnalysis["dimensions"][number]}) {
  const [normal,setNormal]=useState(false);
  const d=dimension, points=Array.from({length:101},(_,x)=>({x,y:d.sd&&d.mean!==null?d.n*10/(d.sd*Math.sqrt(2*Math.PI))*Math.exp(-0.5*((x-d.mean)/d.sd)**2):0}));
  const max=Math.max(1,...d.histogram.map(b=>b.count),...(normal?points.map(p=>p.y):[]));
  return <figure className={styles.figure}>
    <figcaption><strong>Distribución observada · {d.name}</strong><span>N = {d.n} · puntuación descriptiva 0–100</span></figcaption>
    <svg viewBox="0 0 600 230" role="img" aria-label={`Histograma de ${d.name}, ${d.n} observaciones. La tabla presenta sus frecuencias.`}>
      <line x1="40" x2="580" y1="190" y2="190" stroke="currentColor" />
      {d.histogram.map((b,i)=><g key={b.from}><rect x={42+i*53} y={190-b.count/max*155} width="48" height={b.count/max*155} fill="var(--blue)" rx="3"/><text x={66+i*53} y={Math.max(22,181-b.count/max*155)} textAnchor="middle">{b.count}</text><text x={42+i*53} y="212">{b.from}</text></g>)}
      <text x="574" y="212">100</text>
      {normal&&d.sd&&d.n>=5?<path d={points.map((p,i)=>`${i?"L":"M"}${40+p.x*5.4},${190-p.y/max*155}`).join(" ")} fill="none" stroke="var(--pink)" strokeWidth="3"/>:null}
    </svg>
    <label className={styles.check}><input type="checkbox" checked={normal} disabled={!d.sd||d.n<5} onChange={e=>setNormal(e.target.checked)}/>Mostrar curva normal de referencia</label>
    <p>La curva usa la media y desviación de esta muestra. No demuestra normalidad, eficacia ni validez del instrumento.</p>
    <details><summary>Frecuencias en texto</summary><ul>{d.histogram.map(b=><li key={b.from}>{b.from}–{b.to}{b.to===100?" inclusive":", extremo superior excluido"}: {b.count}</li>)}</ul></details>
  </figure>;
}

function Analysis({analysis,sample}:{analysis:LabAnalysis;sample:Sample|null}) {
  return <section aria-label="Análisis de la muestra" className={styles.analysis}>
    <p className={styles.notice}>{sample?.kind==="synthetic"?"DATOS SINTÉTICOS · comprueban el software; no son evidencia psicométrica.":"PILOTAJE AUTORIZADO · interpretación exploratoria."} Revisión {sample?.revision} · {sample?.label}</p>
    <h3>Revisar el comportamiento</h3><p>{analysis.n} filas recibidas · {analysis.complete} completas en todos los reactivos. {analysis.repeatedPatterns} patrones repetidos; no demuestran duplicación de participantes ni se excluyen automáticamente.</p>
    {analysis.dimensions.map(d=><section key={d.name} className={styles.dimension}><h4>{d.name}</h4>
      <dl className={styles.metrics}>{[["N completo",d.complete],["Media",d.mean],["Mediana",d.median],["DE muestral",d.sd],["Alfa exploratorio",d.alpha],["Filas con omisión",d.omitted]].map(([label,value])=><div key={label as string}><dt>{label}</dt><dd>{fmt(value as number|null)}</dd></div>)}</dl>
      <p>{d.alphaNote} No se aplican cortes automáticos.</p><Distribution dimension={d}/>
      <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={`Estadísticas por reactivo de ${d.name}`}><table><caption>Reactivos · valores ajustados; frecuencias de respuestas originales</caption><thead><tr><th>Reactivo</th><th>N</th><th>Omisiones</th><th>Media</th><th>DE</th><th>r ítem-resto (N)</th><th>Frecuencias</th></tr></thead><tbody>{d.itemStats.map(item=><tr key={item.id}><th scope="row">{item.id}</th><td>{item.n}</td><td>{item.omitted}</td><td>{fmt(item.mean)}</td><td>{fmt(item.sd)}</td><td>{fmt(item.itemRestCorrelation)} ({item.correlationN})</td><td>{item.frequencies.map(f=>`${f.value}: ${f.count} (${fmt(f.percent)}%)`).join(" · ")}</td></tr>)}</tbody></table></div>
    </section>)}
    <ul>{analysis.warnings.map(w=><li key={w}>{w}</li>)}</ul>
    <p>Fundamentos: <a href="https://www.itl.nist.gov/div898/handbook/eda/section3/eda33e.htm" target="_blank" rel="noreferrer">NIST · histogramas</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/28029643/" target="_blank" rel="noreferrer">Tavakol y Dennick · alfa</a>.</p>
  </section>;
}

export function LaboratoryPanel() {
  const {authFetch}=useMicrohubAuth();
  const [area,setArea]=useState("psychometry"),[resourceDirty,setResourceDirty]=useState(false);
  const [catalog,setCatalog]=useState<Array<{id:string;title:string;items:number;current:boolean}>>([]);
  const [prototypes,setPrototypes]=useState<Prototype[]>([]);
  const [source,setSource]=useState("");const [detail,setDetail]=useState<Detail|null>(null);
  const [definition,setDefinition]=useState<LabDefinition|null>(null);
  const [section,setSection]=useState("items"),[itemIndex,setItemIndex]=useState(0);
  const [reason,setReason]=useState(""),[dirty,setDirty]=useState(false),[showArchived,setShowArchived]=useState(false);
  const [pending,setPending]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [analysis,setAnalysis]=useState<LabAnalysis|null>(null),[sample,setSample]=useState<Sample|null>(null);
  const [csv,setCsv]=useState(""),[label,setLabel]=useState(""),[authorization,setAuthorization]=useState(""),[authorized,setAuthorized]=useState(false);
  const [previewAnswer,setPreviewAnswer]=useState<string|number|undefined>();
  const heading=useRef<HTMLHeadingElement>(null);
  const api=useCallback(async(path="",body?:unknown)=>{
    const response=await authFetch(`/api/admin/laboratorio${path}`,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:undefined);
    const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo abrir el laboratorio.");return data;
  },[authFetch]);
  const refresh=useCallback(async()=>{const data=await api();setCatalog(data.catalog);setPrototypes(data.prototypes);},[api]);
  useEffect(()=>{let active=true;void api().then(data=>{if(active){setCatalog(data.catalog);setPrototypes(data.prototypes);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api]);
  useEffect(()=>{if(!dirty)return;const warn=(event:BeforeUnloadEvent)=>event.preventDefault();window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[dirty]);
  async function run(work:()=>Promise<void>){setPending(true);setError("");setMessage("");try{await work();}catch(e){setError(e instanceof Error?e.message:"No se pudo completar.");}finally{setPending(false);}}
  async function open(id:string,revision?:number){const data=await api(`?prototype=${id}${revision?`&revision=${revision}`:""}`);setDetail(data);setDefinition(data.definition);setDirty(false);setReason("");setItemIndex(0);setAnalysis(null);setSample(null);setPreviewAnswer(undefined);setCsv("");heading.current?.focus();}
  const item=definition?.items[itemIndex];
  function update(changes:Partial<LabDefinition>){setDefinition(value=>value?{...value,...changes}:value);setDirty(true);setAnalysis(null);}
  function updateItem(changes:Partial<LabDefinition["items"][number]>){if(definition)update({items:definition.items.map((v,i)=>i===itemIndex?{...v,...changes}:v)});}
  const locked=pending||detail?.archived;
  return <section className={styles.root} aria-labelledby="laboratory-title">
    <p className="section-label">Microtalento · Laboratorio privado</p><h2 id="laboratory-title" ref={heading} tabIndex={-1}>Revisar, probar y <em>mejorar.</em></h2>
    <p>Versiones de trabajo, reactivos y evidencia por muestra. Los prototipos se guardan aquí; una revisión del laboratorio requiere una integración revisada antes de sustituir un instrumento operativo.</p>
    {error&&<p role="alert" className={styles.error}>{error}</p>}<p role="status">{message}</p>
    <nav className={styles.tabs} aria-label="Secciones del laboratorio">{[["psychometry","Psicometría"],["statistics","Estadísticas"],["profiles","Perfiles"],["tools","Herramientas"]].map(([id,title])=><button key={id} aria-pressed={area===id} disabled={pending||((dirty||resourceDirty)&&area!==id)} onClick={()=>{setArea(id);if(id==="statistics")setSection("statistics");else if(id==="psychometry"&&section==="statistics")setSection("items");}}>{title}</button>)}</nav>
    {(dirty||resourceDirty)&&<p className={styles.notice}>Guarda o descarta los cambios antes de cambiar de sección.</p>}
    {(area==="profiles"||area==="tools")&&<LaboratoryResources key={area} kind={area==="profiles"?"profile":"tool"} api={api} onDirty={setResourceDirty}/>}
    {(area==="psychometry"||area==="statistics")&&<>
    <div className={styles.library}>
      <form onSubmit={e=>{e.preventDefault();void run(async()=>{const result=await api("",{action:"create",sourceId:source||catalog.find(v=>v.current)?.id});await refresh();await open(result.id);setMessage("Prototipo guardado · revisión 1.");});}}>
        <label>Crear prototipo desde un instrumento<select value={source} onChange={e=>setSource(e.target.value)} disabled={pending||dirty}><option value="">Selecciona un instrumento</option>{catalog.map(v=><option key={v.id} value={v.id}>{v.title}{v.current?"":" · Histórico"} · {v.items} reactivos</option>)}</select></label><button disabled={pending||dirty||!source} type="submit">Guardar copia de trabajo</button>
      </form>
      <div><label className={styles.check}><input type="checkbox" checked={showArchived} onChange={e=>setShowArchived(e.target.checked)}/>Incluir prototipos archivados</label><label>Prototipos guardados<select value={detail?.id??""} disabled={pending||dirty} onChange={e=>{if(e.target.value)void run(()=>open(e.target.value));}}><option value="">Abrir un prototipo</option>{prototypes.filter(v=>showArchived||!v.archived).map(v=><option key={v.id} value={v.id}>{v.title} · r{v.current_revision}{v.archived?" · Archivado":""}</option>)}</select></label><small>{prototypes.length} prototipos conservados.</small><button type="button" disabled={pending} onClick={()=>void run(refresh)}>Actualizar biblioteca</button></div>
    </div>
    <LaboratoryUsage sourceId={detail?.source_test_id||source} catalog={catalog} api={api}/>
    {detail&&definition&&<>
      <div className={styles.toolbar}><strong>Revisión {detail.revision} · {detail.archived?"Archivado":dirty?"Cambios por guardar":"Guardado"}</strong><button disabled={pending||dirty} onClick={()=>void run(async()=>{await api("",{action:"archive",id:detail.id,expectedRevision:detail.current_revision,archived:!detail.archived});await refresh();await open(detail.id);})}>{detail.archived?"Reactivar prototipo":"Archivar prototipo"}</button></div>
      <details className={styles.notice}><summary>Cómo funciona y qué contiene esta revisión</summary>
        <p>{definition.items.length} reactivos · {new Set(definition.items.map(v=>v.dimension)).size} dimensiones o subáreas. {definition.items.filter(v=>v.reverse).length} reactivos inversos.</p>
        <ul><li>Likert: escala fija 1–5. Los inversos se recodifican con 6 − respuesta; el promedio por dimensión se transforma a 0–100.</li><li>Escenarios: se compara la alternativa elegida con la rúbrica de esta copia. El porcentaje expresa coincidencias, sin convertirlo en una decisión de contratación.</li><li>Elección con puntuación: cada alternativa utiliza el valor 1–5 definido en el editor. Se describe cada dimensión por separado.</li><li>Una dimensión con omisiones no recibe puntuación completa. Las alternativas y claves de esta copia se pueden revisar en Reactivos y comprobar en Probar.</li></ul>
        {definition.items.some(v=>v.type==="choice")&&<p>Distribución de claves canónicas de escenarios: {["A","B","C","D"].map(key=>`${key}: ${definition.items.filter(v=>v.type==="choice"&&v.key===key).length}`).join(" · ")}. Este balance permite revisar el diseño; no acredita fiabilidad.</p>}
        <ul>{[...new Set(definition.items.map(v=>v.dimension))].map(name=><li key={name}>{name.replaceAll("_"," ")}: {definition.items.filter(v=>v.dimension===name).length} reactivos</li>)}</ul>
      </details>
      {area==="psychometry"&&<nav className={styles.tabs} aria-label="Edición de psicometría">{[["items","Reactivos"],["preview","Probar"],["history","Historial"]].map(([id,title])=><button key={id} aria-pressed={section===id} onClick={()=>{setSection(id);setPreviewAnswer(undefined);}}>{title}</button>)}</nav>}
      {area==="psychometry"&&section==="items"&&<div className={styles.editor}>
        <label>Nombre del prototipo<input value={definition.title} disabled={locked} onChange={e=>update({title:e.target.value})} maxLength={200}/></label>
        <label>Instrucciones<textarea aria-label="Instrucciones" value={definition.instructions} disabled={locked} onChange={e=>update({instructions:e.target.value})}/></label>
        <label>Notas metodológicas<textarea aria-label="Notas metodológicas" value={definition.notes} disabled={locked} onChange={e=>update({notes:e.target.value})}/></label>
        <label>Reactivo<select value={itemIndex} onChange={e=>{setItemIndex(Number(e.target.value));setPreviewAnswer(undefined);}}>{definition.items.map((v,i)=><option value={i} key={v.id}>{i+1}. {v.id} · {v.dimension}</option>)}</select></label>
        {item&&<fieldset disabled={locked}><legend>{item.id} · {item.type==="likert"?"Likert 1–5":item.type==="choice"?"Rúbrica de escenario":"Elección con puntuación"}</legend>
          <label>Enunciado<textarea aria-label="Enunciado" value={item.prompt} onChange={e=>updateItem({prompt:e.target.value})}/></label>
          <label>Dimensión o subárea<input value={item.dimension} maxLength={120} onChange={e=>updateItem({dimension:e.target.value})}/></label>
          {item.type==="likert"?<label className={styles.check}><input type="checkbox" checked={item.reverse} onChange={e=>updateItem({reverse:e.target.checked})}/>Recodificar este reactivo: 6 − respuesta</label>:<>
            {item.options.map((option,i)=><div className={styles.option} key={option.value}><label>Alternativa {option.value}<textarea aria-label={`Alternativa ${option.value}`} value={option.label} onChange={e=>updateItem({options:item.options.map((o,j)=>j===i?{...o,label:e.target.value}:o)})}/></label>{item.type==="scored_choice"&&<label>Puntuación<select value={option.score} onChange={e=>updateItem({options:item.options.map((o,j)=>j===i?{...o,score:Number(e.target.value)}:o)})}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>}</div>)}
            {item.type==="choice"&&<label>Alternativa que coincide con la rúbrica<select value={item.key} onChange={e=>updateItem({key:e.target.value})}>{item.options.map(o=><option key={o.value}>{o.value}</option>)}</select></label>}
          </>}
          <button type="button" disabled={definition.items.length<=2} onClick={()=>{update({items:definition.items.filter((_,i)=>i!==itemIndex)});setItemIndex(0);}}>Quitar reactivo de esta copia</button>
        </fieldset>}
        {item&&<LaboratoryItemAudit id={item.id} detail={detail} api={api}/>}
        <button type="button" disabled={locked||definition.items.length>=100} onClick={()=>{const id=`nuevo_${crypto.randomUUID().slice(0,8)}`;update({items:[...definition.items,{id,prompt:"Nuevo reactivo por revisar",dimension:"Nueva dimensión",type:"likert",reverse:false,options:[]}]});setItemIndex(definition.items.length);}}>Agregar reactivo Likert</button>
        <button type="button" disabled={locked||definition.items.length>=100} onClick={()=>{const id=`caso_${crypto.randomUUID().slice(0,8)}`;update({items:[...definition.items,{id,prompt:"Nuevo escenario por revisar",dimension:"Nueva subárea",type:"choice",reverse:false,key:"A",options:["A","B","C","D"].map(value=>({value,label:`Alternativa ${value} por redactar`}))}]});setItemIndex(definition.items.length);}}>Agregar escenario con alternativas</button>
      </div>}
      {area==="psychometry"&&section==="preview"&&item&&<section className={styles.preview} aria-label="Simulación de un reactivo"><p>Vista de trabajo · {itemIndex+1} de {definition.items.length}</p><h3>{item.prompt}</h3><fieldset><legend>Elige una respuesta para revisar su calificación</legend>{(item.type==="likert"?[{value:1,label:"Totalmente en desacuerdo"},{value:2,label:"En desacuerdo"},{value:3,label:"Ni de acuerdo ni en desacuerdo"},{value:4,label:"De acuerdo"},{value:5,label:"Totalmente de acuerdo"}]:item.options).map(option=><label key={option.value} className={styles.answer}><input type="radio" name="lab-preview" checked={previewAnswer===option.value} onChange={()=>setPreviewAnswer(option.value)}/>{option.label}</label>)}</fieldset>
        {previewAnswer!==undefined&&<p role="status">{item.type==="likert"?`Respuesta original: ${previewAnswer}. Valor ajustado: ${item.reverse?6-Number(previewAnswer):previewAnswer}.`:item.type==="choice"?(previewAnswer===item.key?"Coincide con la rúbrica de esta revisión.":"No coincide con la rúbrica de esta revisión."):`Puntuación de esta alternativa: ${item.options.find(o=>o.value===previewAnswer)?.score}.`} Esta simulación no genera una aplicación de candidato.</p>}
        <div className={styles.toolbar}><button disabled={itemIndex===0} onClick={()=>{setItemIndex(v=>v-1);setPreviewAnswer(undefined);}}>Anterior</button><button disabled={itemIndex>=definition.items.length-1} onClick={()=>{setItemIndex(v=>v+1);setPreviewAnswer(undefined);}}>Siguiente</button></div>
      </section>}
      {area==="statistics"&&<>
        <p>Los análisis se vinculan a la revisión guardada {detail.revision}. {dirty?"Guarda los cambios antes de generar o importar muestras.":"No se incorporan automáticamente respuestas de candidaturas."}</p>
        <div className={styles.toolbar}><button disabled={pending||dirty} onClick={()=>void run(async()=>{const data=await api("",{action:"simulate",id:detail.id,revision:detail.revision});setAnalysis(data.analysis);setSample(data.sample);const result=await api(`?prototype=${detail.id}&revision=${detail.revision}`);setDetail(result);})}>Generar muestra sintética</button><button disabled={dirty} onClick={()=>download(labCsv(definition),`plantilla-r${detail.revision}.csv`)}>Descargar plantilla CSV</button></div>
        <form className={styles.importer} onSubmit={e=>{e.preventDefault();void run(async()=>{const data=await api("",{action:"analyze",id:detail.id,revision:detail.revision,csv,label,authorization,authorized,save:true});setAnalysis(data.analysis);setSample(data.sample);setCsv("");setAuthorized(false);const result=await api(`?prototype=${detail.id}&revision=${detail.revision}`);setDetail(result);setMessage("Muestra guardada con su revisión y procedencia.");});}}>
          <h3>Incorporar un pilotaje autorizado</h3><p>Solo datos desidentificados, con autorización para esta finalidad. No incluyas nombres, correos, códigos de candidato ni información clínica identificable.</p>
          <label>Nombre de la muestra<input required minLength={3} maxLength={160} value={label} onChange={e=>setLabel(e.target.value)}/></label>
          <label>CSV de esta revisión · máximo 1 MB<input type="file" accept=".csv,text/csv" disabled={dirty||pending} onChange={e=>{const file=e.target.files?.[0];setCsv("");if(file){if(file.size>1_000_000)setError("El CSV supera 1 MB.");else void file.text().then(setCsv).catch(()=>setError("No se pudo leer el CSV."));}}}/></label>
          <label>Autorización, finalidad y referencia del protocolo<textarea aria-label="Autorización, finalidad y referencia del protocolo" required minLength={10} maxLength={1000} value={authorization} onChange={e=>setAuthorization(e.target.value)}/></label>
          <label className={styles.check}><input type="checkbox" required checked={authorized} onChange={e=>setAuthorized(e.target.checked)}/>Confirmo que el uso está autorizado y las respuestas están desidentificadas.</label><button disabled={pending||dirty||!csv||!authorized}>Guardar y analizar pilotaje</button>
        </form>
        <label>Muestras guardadas de esta revisión<select value={sample?.id??""} disabled={pending||dirty} onChange={e=>{if(e.target.value)void run(async()=>{const data=await api(`?sample=${e.target.value}`);setAnalysis(data.analysis);setSample(data.sample);});}}><option value="">Seleccionar muestra</option>{detail.samples.map(s=><option key={s.id} value={s.id}>{s.label} · {s.kind==="synthetic"?"Sintética":"Pilotaje"}</option>)}</select></label>
        {sample?.id&&<button disabled={pending} onClick={()=>void run(async()=>{const response=await authFetch(`/api/admin/laboratorio?sample=${sample.id}&format=csv`);if(!response.ok)throw new Error("No se pudo exportar.");download(await response.text(),`muestra-r${sample.revision}.csv`);})}>Exportar respuestas originales</button>}
        <LaboratoryComparison samples={detail.allSamples} api={api}/>
        {analysis&&<><button onClick={()=>download(JSON.stringify({sample,analysis},null,2),`analisis-r${sample?.revision}.json`,"application/json")}>Exportar resumen estadístico</button><Analysis analysis={analysis} sample={sample}/></>}
      </>}
      {area==="psychometry"&&section==="history"&&<section><h3>Historial de revisiones</h3><p>Cada guardado conserva la versión anterior. Abrir una revisión permite restaurarla guardándola como una nueva.</p>{detail.history.map(v=><article className={styles.history} key={v.revision}><div><strong>Revisión {v.revision}</strong><p>{v.reason}</p><small>{new Date(v.created_at).toLocaleString("es-MX")}</small></div><button disabled={pending||dirty} onClick={()=>void run(()=>open(detail.id,v.revision))}>Abrir revisión {v.revision}</button></article>)}</section>}
      {area==="psychometry"&&<div className={styles.save}><label>Motivo de esta revisión<input value={reason} maxLength={1000} onChange={e=>setReason(e.target.value)} placeholder="Qué cambiaste y por qué" disabled={locked}/></label><button disabled={locked||reason.trim().length<3||!item||detail.revision!==detail.current_revision||JSON.stringify({...definition,items:definition.items.map(v=>v.id===item.id?detail.definition.items.find(i=>i.id===item.id)??v:v)})!==JSON.stringify(detail.definition)} onClick={()=>void run(async()=>{const result=await api("",{action:"save-item",id:detail.id,expectedRevision:detail.current_revision,item,reason});await refresh();await open(result.id);setMessage(`Ítem guardado en la revisión ${result.revision}. Los demás reactivos conservan su definición.`);})}>Guardar solo este ítem</button><button disabled={locked||reason.trim().length<3} onClick={()=>void run(async()=>{const result=await api("",{action:"save",id:detail.id,expectedRevision:detail.current_revision,definition,reason});await refresh();await open(result.id);setMessage(`Revisión ${result.revision} guardada. Las aplicaciones operativas conservan su versión.`);})}>{pending?"Guardando…":"Guardar nueva revisión"}</button>{dirty&&<button disabled={pending} onClick={()=>void run(()=>open(detail.id,detail.revision))}>Descartar cambios sin guardar</button>}</div>}
    </>}
    {!detail&&<p className={styles.notice}>Selecciona un instrumento para guardar tu primer prototipo o abre una copia existente. El SQL de Laboratorio debe estar instalado en Supabase para conservar el trabajo.</p>}
    </>}
  </section>;
}
