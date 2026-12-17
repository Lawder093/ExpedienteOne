import {z} from "zod";
export const talentContact=z.object({
 nombre:z.string().trim().max(160),edad:z.number().int().min(14).max(100).nullable(),
 pretension_mensual_neta_mxn:z.number().finite().min(0).max(1_000_000_000).nullable(),
 lugar_origen:z.string().trim().max(300),escolaridad:z.string().max(4000),
 experiencia:z.string().max(8000),referencias_laborales:z.string().max(4000),
 psicometria_observaciones:z.string().max(4000),notas:z.string().max(8000),
}).strict();
export type TalentContact=z.infer<typeof talentContact>;
export const emptyTalentContact:TalentContact={nombre:"",edad:null,pretension_mensual_neta_mxn:null,lugar_origen:"",escolaridad:"",experiencia:"",referencias_laborales:"",psicometria_observaciones:"",notas:""};
export function contactPdfFields(d:TalentContact,status:string){return [
 {label:"Nombre",value:d.nombre},{label:"Edad",value:d.edad===null?"":`${d.edad} años`},
 {label:"Pretensión económica",value:d.pretension_mensual_neta_mxn===null?"":`${new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"}).format(d.pretension_mensual_neta_mxn)} MXN netos mensuales`},
 {label:"Lugar de origen",value:d.lugar_origen},{label:"Escolaridad",value:d.escolaridad},{label:"Experiencia",value:d.experiencia},
 {label:"Referencias laborales",value:d.referencias_laborales},{label:"Estado real de la aplicación",value:status},
 {label:"Psicometría · observaciones",value:d.psicometria_observaciones},{label:"Notas adicionales",value:d.notas},
 ];}
