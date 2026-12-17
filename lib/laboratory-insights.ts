import type { LabDefinition } from "@/lib/laboratory";
import type { LabAnalysis } from "@/lib/laboratory-statistics";

export type RevisionEntry={revision:number;definition:LabDefinition;reason:string;created_at:string};
/** La revisión de un ítem aumenta solo si cambia su definición o se reincorpora. */
export function itemTimeline(history:RevisionEntry[],id:string){
  let counter=0,previous:string|undefined;
  return [...history].sort((a,b)=>a.revision-b.revision).flatMap(entry=>{
    const item=entry.definition.items.find(i=>i.id===id);
    if(!item){previous=undefined;return [];}
    const fingerprint=JSON.stringify(item),changed=fingerprint!==previous;
    if(changed)counter++;
    previous=fingerprint;
    return [{testRevision:entry.revision,itemRevision:counter,changed,item,reason:entry.reason,date:entry.created_at}];
  });
}
export function compareLab(a:{definition:LabDefinition;analysis:LabAnalysis;kind:string},b:{definition:LabDefinition;analysis:LabAnalysis;kind:string}){
  const compatible=JSON.stringify(a.definition.items)===JSON.stringify(b.definition.items);
  return {compatible,synthetic:a.kind==="synthetic"||b.kind==="synthetic",paired:false,
    dimensions:a.analysis.dimensions.flatMap(left=>{
      const right=b.analysis.dimensions.find(d=>d.name===left.name);if(!right)return [];
      const delta=(x:number|null,y:number|null)=>x===null||y===null?null:y-x;
      return [{name:left.name,nA:left.n,nB:right.n,meanA:left.mean,meanB:right.mean,deltaMean:delta(left.mean,right.mean),alphaA:left.alpha,alphaB:right.alpha,deltaAlpha:delta(left.alpha,right.alpha),omittedA:left.omitted,omittedB:right.omitted}];
    }),
    items:a.analysis.dimensions.flatMap(d=>d.itemStats).flatMap(left=>{
      const right=b.analysis.dimensions.flatMap(d=>d.itemStats).find(i=>i.id===left.id);if(!right)return [];
      return [{id:left.id,nA:left.n,nB:right.n,meanA:left.mean,meanB:right.mean,restA:left.itemRestCorrelation,restB:right.itemRestCorrelation,omittedA:left.omitted,omittedB:right.omitted}];
    }),
    changedItems:[...new Set([...a.definition.items,...b.definition.items].map(i=>i.id))].filter(id=>JSON.stringify(a.definition.items.find(i=>i.id===id))!==JSON.stringify(b.definition.items.find(i=>i.id===id))),
    warnings:["Comparación descriptiva de muestras independientes o de emparejamiento desconocido; no estima causalidad ni mejora demostrada.","Una mayor media o un mayor alfa no acreditan mejor calidad, validez o eficacia. Revisar constructo, muestra y evidencia externa.",...(!compatible?["Cambió el contenido o la puntuación: las revisiones no tienen equivalencia demostrada."]:[]),...(a.kind!==b.kind?["Las muestras tienen distinta procedencia; no interpretar sus diferencias como evidencia empírica de mejora."]:[])],
  };
}
