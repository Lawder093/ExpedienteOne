"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {useMicrohubAuth} from "@/components/microhub-auth-provider";
import {type TalentContact} from "@/lib/talent-contact";
import styles from "./talent-contact-sheet.module.css";
type Detail={code:string;status:string;revision:number;definition:TalentContact;readOnly:boolean;history:Array<{revision:number;definition:TalentContact;reason:string;saved_at:string}>};
export function TalentContactSheet({sessionId,code,onClose}:{sessionId:string;code:string;onClose:()=>void}){
 const {authFetch}=useMicrohubAuth(),dialog=useRef<HTMLDialogElement>(null);
 const [detail,setDetail]=useState<Detail|null>(null),[draft,setDraft]=useState<TalentContact|null>(null),[reason,setReason]=useState("");
 const [pending,setPending]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const load=useCallback(async()=>{const r=await authFetch(`/api/evaluaciones/contacto?sessionId=${sessionId}`),data=await r.json();if(!r.ok)throw new Error(data.error||"No se pudo abrir la ficha.");return data as Detail;},[authFetch,sessionId]);
 useEffect(()=>{const d=dialog.current;d?.showModal();return()=>d?.close();},[]);
 useEffect(()=>{let active=true;void load().then(data=>{if(active){setDetail(data);setDraft(data.definition);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[load]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[dirty]);
 function close(){if(!dirty||window.confirm("Hay cambios sin guardar. ¿Descartarlos y cerrar la ficha?"))onClose();}
 function update<K extends keyof TalentContact>(key:K,value:TalentContact[K]){setDraft(d=>d?{...d,[key]:value}:d);setDirty(true);setMessage("");}
 async function pdf(){setPending(true);setError("");try{const r=await authFetch(`/api/evaluaciones/contacto?sessionId=${sessionId}&format=pdf`);if(!r.ok)throw new Error("No se pudo descargar la ficha.");const url=URL.createObjectURL(await r.blob()),a=document.createElement("a");a.href=url;a.download=`ficha-${code}-r${detail?.revision}.pdf`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setError(e instanceof Error?e.message:"No se pudo descargar.");}finally{setPending(false);}}
 return <dialog ref={dialog} className={styles.dialog} aria-labelledby="talent-contact-title" onCancel={e=>{e.preventDefault();close();}}>
 <header className={styles.header}><div><p>Microtalento · Candidatura {code}</p><h2 id="talent-contact-title">Ficha de contacto</h2></div><button type="button" onClick={close} autoFocus>Cerrar ficha</button></header>
 {error&&<p role="alert" className={styles.error}>{error}</p>}<p role="status">{message}</p>
 {!draft&&!error&&<p>Cargando ficha…</p>}
 {detail&&draft&&<><p>Aplicación: <strong>{detail.status}</strong> · Ficha {detail.revision?`r${detail.revision}`:"sin guardar"}{detail.readOnly?" · Solo lectura":""}</p>
 <p>Estas notas de reclutamiento se guardan por separado. No cambian el nombre, las respuestas ni el PDF original de la evaluación.</p>
 <form onSubmit={async e=>{e.preventDefault();setPending(true);setError("");try{const r=await authFetch("/api/evaluaciones/contacto",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId,expectedRevision:detail.revision,definition:draft,reason})});const result=await r.json();if(!r.ok)throw new Error(result.error||"No se pudo guardar.");const data=await load();setDetail(data);setDraft(data.definition);setDirty(false);setReason("");setMessage(`Ficha guardada · revisión ${result.revision}.`);}catch(e){setError(e instanceof Error?e.message:"No se pudo guardar.");}finally{setPending(false);}}}>
 <fieldset disabled={pending||detail.readOnly} className={styles.fields}><legend>Información de contacto y seguimiento</legend><div className={styles.fieldGrid}>
 <label>Nombre de contacto<input maxLength={160} value={draft.nombre} onChange={e=>update("nombre",e.target.value)}/></label>
 <label>Edad de contacto<input type="number" min={14} max={100} value={draft.edad??""} onChange={e=>update("edad",e.target.value?Number(e.target.value):null)}/></label>
 <label>Pretensión económica · MXN netos mensuales<input type="number" min={0} max={1000000000} step="0.01" value={draft.pretension_mensual_neta_mxn??""} onChange={e=>update("pretension_mensual_neta_mxn",e.target.value?Number(e.target.value):null)}/></label>
 <label>Lugar de origen<input maxLength={300} value={draft.lugar_origen} onChange={e=>update("lugar_origen",e.target.value)}/></label>
 {([["escolaridad","Escolaridad",4000],["experiencia","Experiencia y situación laboral",8000],["referencias_laborales","Referencias laborales",4000],["psicometria_observaciones","Psicometría · observaciones de seguimiento",4000],["notas","Notas adicionales",8000]] as const).map(([key,label,max])=><label className={styles.wide} key={key}>{label}<textarea maxLength={max} value={draft[key]} onChange={e=>update(key,e.target.value)}/></label>)}
 </div></fieldset>
 {!detail.readOnly&&<div className={styles.save}><label>Motivo de actualización de la ficha<input minLength={3} maxLength={1000} required value={reason} onChange={e=>setReason(e.target.value)}/></label><button disabled={pending||!dirty||reason.trim().length<3}>Guardar ficha</button>{dirty&&<button type="button" disabled={pending} onClick={()=>{setDraft(detail.definition);setDirty(false);setReason("");}}>Descartar cambios de ficha</button>}</div>}
 </form>
 <div className={styles.actions}><button disabled={pending||dirty||!detail.revision} onClick={()=>void pdf()}>Descargar ficha PDF</button><button disabled={pending||dirty} onClick={async()=>{try{const data=await load();setDetail(data);setDraft(data.definition);setError("");}catch(e){setError(e instanceof Error?e.message:"No se pudo actualizar.");}}}>Actualizar ficha</button></div>
 <details><summary>Historial de la ficha</summary><p>Hasta 100 revisiones. Restaurar conserva la versión anterior y requiere guardar una nueva revisión.</p>{detail.history.map(h=><article className={styles.history} key={h.revision}><div><strong>Ficha r{h.revision}</strong><p>{h.reason}</p><small>{new Date(h.saved_at).toLocaleString("es-MX")}</small></div>{!detail.readOnly&&<button disabled={pending||dirty} onClick={()=>{setDraft(h.definition);setDirty(true);setReason(`Restaurar ficha r${h.revision}`);}}>Restaurar ficha r{h.revision}</button>}</article>)}</details>
 </>}
 </dialog>;
}
