import { z } from "zod";

export const laboratoryResource = z.object({
  kind: z.enum(["profile", "tool"]), title: z.string().trim().min(3).max(200),
  level: z.enum(["alta_direccion", "gerencia", "mando_medio", "coordinacion", "especialista"]),
  purpose: z.string().trim().min(10).max(5000), responsibilities: z.string().max(10000),
  competencies: z.array(z.object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/), name: z.string().trim().min(2).max(160),
    description: z.string().max(2000), weight: z.number().int().min(1).max(100),
    question: z.string().max(2000), anchors: z.string().max(3000),
  }).strict()).min(1).max(30),
  steps: z.array(z.object({id:z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),label:z.string().trim().min(2).max(200),guidance:z.string().max(3000)}).strict()).max(40),
}).strict().superRefine((v,ctx)=>{
  if(new Set(v.competencies.map(c=>c.id)).size!==v.competencies.length || new Set(v.steps.map(s=>s.id)).size!==v.steps.length)
    ctx.addIssue({code:"custom",message:"Los identificadores deben ser únicos dentro de cada lista."});
});
export type LabResource=z.infer<typeof laboratoryResource>;
const competency=(id:string,name:string,description:string,question:string)=>({id,name,description,question,weight:1,anchors:"1: no se obtiene evidencia concreta. 2: evidencia parcial con apoyo. 3: ejemplo específico y actuación explicada. 4: actuación fundamentada y seguimiento. 5: evidencia consistente, reflexión sobre límites y aprendizaje. Adaptar y revisar antes de utilizar."});
const leadership=[
  competency("direccion","Dirección y criterio","Definir prioridades, justificar decisiones y revisar sus consecuencias.","Describe una decisión difícil: ¿qué alternativas consideraste y cómo revisaste sus resultados?"),
  competency("personas","Desarrollo de personas","Delegar, acompañar y dar retroalimentación respetuosa.","Cuéntame una situación en la que acompañaste a una persona con dificultades. ¿Qué hiciste y qué aprendiste?"),
  competency("operacion","Coordinación y seguimiento","Organizar recursos, acuerdos y seguimiento verificable.","Explica cómo coordinaste prioridades en conflicto con recursos limitados."),
  competency("etica","Responsabilidad y límites","Proteger la confidencialidad y reconocer conflictos de interés.","Describe un dilema profesional y cómo buscaste orientación y documentaste tu decisión."),
];
const steps=[{id:"analisis",label:"Definir el puesto",guidance:"Describir tareas reales, condiciones, ajustes de accesibilidad y evidencias pertinentes al puesto."},{id:"criterios",label:"Acordar criterios antes de entrevistar",guidance:"Revisar preguntas, anclajes y pesos. Aplicar un procedimiento consistente y documentar sus límites."},{id:"revision",label:"Revisión profesional",guidance:"Contrastar fuentes, revisar sesgos y registrar el fundamento de la decisión fuera de este laboratorio. Ningún puntaje decide una contratación."}];
export const profileTemplates: LabResource[]=[
  {kind:"profile",title:"Alta dirección · Estrategia y gobernanza",level:"alta_direccion",purpose:"Definir orientación institucional, gobernanza y sostenibilidad con responsabilidad hacia las personas.",responsibilities:"Estrategia institucional\nGestión de riesgos y rendición de cuentas\nDesarrollo del equipo directivo",competencies:leadership,steps},
  {kind:"profile",title:"Gerencia · Gestión de una unidad",level:"gerencia",purpose:"Traducir la estrategia en prioridades operativas y desarrollar un equipo con seguimiento transparente.",responsibilities:"Planear recursos y objetivos\nCoordinar equipos y procesos\nRevisar calidad y riesgos",competencies:leadership,steps},
  {kind:"profile",title:"Mando medio · Supervisión de equipos",level:"mando_medio",purpose:"Acompañar la ejecución cotidiana, resolver obstáculos y articular al equipo con la dirección.",responsibilities:"Supervisión y retroalimentación\nSeguimiento de acuerdos\nEscalamiento oportuno de riesgos",competencies:leadership.slice(1),steps},
  {kind:"profile",title:"Coordinación · Sucursal y servicios",level:"coordinacion",purpose:"Organizar el funcionamiento de una sucursal, acompañar al equipo y mantener comunicación responsable con las familias.",responsibilities:"Coordinar agenda y recursos\nSupervisar acuerdos de calidad\nComunicar límites y necesidades a la institución",competencies:leadership,steps},
];
export const toolTemplates: LabResource[]=[
  {kind:"tool",title:"Entrevista estructurada",level:"especialista",purpose:"Preparar preguntas conductuales y una rúbrica común para revisar evidencias relacionadas con el puesto.",responsibilities:"Aplicar las mismas preguntas esenciales. Solicitar situación, acción, resultado y reflexión. No registrar datos de candidatos en el laboratorio.",competencies:leadership,steps},
  {kind:"tool",title:"Matriz de evidencias de selección",level:"especialista",purpose:"Contrastar las competencias requeridas con evidencias de entrevista y muestras de trabajo, sin automatizar la decisión.",responsibilities:"Acordar los pesos antes del proceso. Revisar la calidad y pertinencia de cada evidencia. Documentar incertidumbres.",competencies:leadership,steps},
  {kind:"tool",title:"Guía de referencias profesionales",level:"especialista",purpose:"Preparar una consulta de referencias limitada a información laboral pertinente y autorizada.",responsibilities:"Obtener autorización y acordar alcance. Evitar datos sensibles y opiniones ajenas a las tareas del puesto.",competencies:leadership.slice(1),steps:[{id:"permiso",label:"Confirmar autorización",guidance:"Verificar la autorización del candidato y la identidad profesional de la referencia."},{id:"ejemplos",label:"Pedir ejemplos verificables",guidance:"Distinguir hechos observados de opiniones. Contrastar contexto y limitaciones."},...steps.slice(2)]},
  {kind:"tool",title:"Plan de incorporación y seguimiento",level:"especialista",purpose:"Organizar objetivos de incorporación, apoyos, ajustes y revisiones durante los primeros meses.",responsibilities:"Acordar expectativas y responsables de apoyo. Revisar aprendizajes y barreras sin convertirlo en una clasificación automática.",competencies:leadership.slice(1),steps:[{id:"inicio",label:"Inicio · Contexto y apoyos",guidance:"Presentar funciones, equipo, recursos y acuerdos de accesibilidad."},{id:"mes",label:"Primer mes · Aprendizaje",guidance:"Revisar tareas acompañadas, necesidades de formación y retroalimentación."},{id:"trimestre",label:"Primer trimestre · Seguimiento",guidance:"Revisar objetivos acordados y ajustar los apoyos con la persona."}]},
];
/** Ejercicio de rúbrica, no instrumento validado ni regla de contratación. */
export function resourceScore(resource:LabResource,ratings:Record<string,number|undefined>){
  const observed=resource.competencies.filter(c=>Number.isInteger(ratings[c.id])&&ratings[c.id]!>=1&&ratings[c.id]!<=5);
  const complete=observed.length===resource.competencies.length;
  return {observed:observed.length,total:resource.competencies.length,weightedMean:complete?observed.reduce((s,c)=>s+ratings[c.id]!*c.weight,0)/observed.reduce((s,c)=>s+c.weight,0):null};
}
