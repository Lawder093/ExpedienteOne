import {readFile,writeFile,mkdir} from "node:fs/promises";
const batches=[
 ["202612160001_microtalento_laboratory.sql",["micro_lab_prototypes","micro_lab_revisions","micro_lab_samples"],["micro_lab_save(uuid,integer,jsonb,text,text)","micro_lab_archive(uuid,integer,boolean)","micro_lab_add_sample(uuid,integer,text,text,text,jsonb)","micro_talent_discard_unused(uuid,uuid)"]],
 ["202612160002_laboratory_workbench.sql",["micro_lab_resources","micro_lab_resource_revisions"],["micro_lab_resource_save(uuid,integer,jsonb,text)","micro_lab_resource_archive(uuid,integer,boolean)","micro_lab_usage(text,jsonb)","micro_lab_sample_index(uuid,integer)"]],
 ["202612160003_candidate_preservation.sql",["micro_candidate_drafts"],["micro_candidate_checkpoint(uuid,text,jsonb,integer)","micro_preserve_application()","micro_preserve_assigned_battery()"]],
 ["202612160004_talent_contacts.sql",["micro_talent_contacts","micro_talent_contact_revisions"],["micro_talent_contact_save(uuid,uuid,integer,jsonb,text)","micro_talent_contact_valid(jsonb)"]],
];
let text="-- Microtalento: instalación aditiva de los cuatro cambios pendientes.\n-- Requiere el núcleo MicroID/MicroHub ya instalado. No asigna roles ni toca respuestas.\nbegin;\n";
for(let i=0;i<batches.length;i++){
 const [file,tables,functions]=batches[i];
 const body=(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8')).replace(/^begin;\s*$/im,"").replace(/^commit;\s*$/im,"");
 const tableCount=`(select count(*) from unnest(array[${tables.map(t=>`'public.${t}'`).join(',')}]) t where to_regclass(t) is not null)`;
 const fnCount=`(select count(*) from unnest(array[${functions.map(t=>`'public.${t}'`).join(',')}]) t where to_regprocedure(t) is not null)`;
 text+=`\n-- ${file}\ndo $install_${i}$\ndeclare v_tables integer; v_functions integer;\nbegin\n v_tables:=${tableCount};v_functions:=${fnCount};\n if v_tables=${tables.length} and v_functions=${functions.length} then\n  raise notice '${file}: ya instalado; sin cambios';\n elsif v_tables=0 and v_functions=0 then\n  execute $migration_${i}$${body}$migration_${i}$;\n else\n  raise exception '${file}: instalación parcial. Revisar sin borrar ni reemplazar objetos existentes.';\n end if;\nend $install_${i}$;\n`;
}
text+="\nnotify pgrst,'reload schema';\ncommit;\n";
const dir=new URL('../supabase/setup/microtalento-final/',import.meta.url);await mkdir(dir,{recursive:true});await writeFile(new URL('02_INSTALAR_PENDIENTES.sql',dir),text);
const checks=['supabase/setup/laboratorio/COMPROBAR.sql','supabase/setup/laboratorio/COMPROBAR_MESA.sql','supabase/setup/COMPROBAR_CONSERVACION.sql','supabase/setup/microtalento-final/03_COMPROBAR.sql'];
let verification='-- SOLO LECTURA: cuatro resultados; las 33 filas deben devolver correcto=true.\n';
for(const file of checks)verification+=`\n-- ${file}\n${await readFile(new URL('../'+file,import.meta.url),'utf8')}\n`;
await writeFile(new URL('04_COMPROBAR_TODO.sql',dir),verification.trimEnd()+'\n');
