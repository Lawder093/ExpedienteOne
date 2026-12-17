-- SOLO LECTURA: cuatro resultados; las 33 filas deben devolver correcto=true.

-- supabase/setup/laboratorio/COMPROBAR.sql
-- Solo lectura. Ejecutar después de 202612160001_microtalento_laboratory.sql.
select 'RLS de prototipos' as comprobacion, coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.micro_lab_prototypes')),false) as correcto
union all select 'RLS de revisiones',coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.micro_lab_revisions')),false)
union all select 'RLS de muestras',coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.micro_lab_samples')),false)
union all select 'Sin escritura directa authenticated',not has_table_privilege('authenticated','public.micro_lab_revisions','INSERT,UPDATE,DELETE')
union all select 'Sin acceso anónimo a muestras',not has_table_privilege('anon','public.micro_lab_samples','SELECT,INSERT,UPDATE,DELETE')
union all select 'Función de retiro instalada',to_regprocedure('public.micro_talent_discard_unused(uuid,uuid)') is not null
union all select 'Anon no ejecuta el laboratorio',not has_function_privilege('anon','public.micro_lab_save(uuid,integer,jsonb,text,text)','EXECUTE')
union all select 'Política privada de muestras',exists(select 1 from pg_policies where schemaname='public' and tablename='micro_lab_samples' and policyname='laboratory_root' and qual like '%micro_is_root%');


-- supabase/setup/laboratorio/COMPROBAR_MESA.sql
-- Solo lectura. Cada fila debe devolver correcto = true.
select 'RLS de recursos' as comprobacion,coalesce((select relrowsecurity from pg_class where oid='public.micro_lab_resources'::regclass),false) as correcto
union all select 'RLS de revisiones',coalesce((select relrowsecurity from pg_class where oid='public.micro_lab_resource_revisions'::regclass),false)
union all select 'Sin escritura directa de recursos',not has_table_privilege('authenticated','public.micro_lab_resources','INSERT,UPDATE,DELETE')
union all select 'Revisiones inmutables para clientes',not has_table_privilege('authenticated','public.micro_lab_resource_revisions','INSERT,UPDATE,DELETE')
union all select 'Sin lectura pública',not has_table_privilege('anon','public.micro_lab_resource_revisions','SELECT')
union all select 'RPC de guardado',to_regprocedure('public.micro_lab_resource_save(uuid,integer,jsonb,text)') is not null
union all select 'RPC de conteos',to_regprocedure('public.micro_lab_usage(text,jsonb)') is not null
union all select 'RPC de índice de muestras',to_regprocedure('public.micro_lab_sample_index(uuid,integer)') is not null
union all select 'Sin conteos anónimos',not has_function_privilege('anon','public.micro_lab_usage(text,jsonb)','EXECUTE')
union all select 'Sin guardado anónimo',not has_function_privilege('anon','public.micro_lab_resource_save(uuid,integer,jsonb,text)','EXECUTE');


-- supabase/setup/COMPROBAR_CONSERVACION.sql
-- Solo lectura: ocho comprobaciones deben devolver correcto=true.
select 'RLS de avances' as comprobacion,coalesce((select relrowsecurity from pg_class where oid='public.micro_candidate_drafts'::regclass),false) as correcto
union all select 'Sin lectura directa de avances',not has_table_privilege('authenticated','public.micro_candidate_drafts','SELECT')
union all select 'Sin escritura directa de avances',not has_table_privilege('authenticated','public.micro_candidate_drafts','INSERT,UPDATE,DELETE')
union all select 'Sin RPC de candidato directo',not has_function_privilege('authenticated','public.micro_candidate_checkpoint(uuid,text,jsonb,integer)','EXECUTE')
union all select 'Sin RPC anónimo',not has_function_privilege('anon','public.micro_candidate_checkpoint(uuid,text,jsonb,integer)','EXECUTE')
union all select 'Claves de acceso únicas',exists(select 1 from pg_indexes where schemaname='public' and indexname='micro_candidate_access_unique')
union all select 'Aplicaciones protegidas',exists(select 1 from pg_trigger where tgrelid='public.sesiones_evaluacion'::regclass and tgname='micro_preserve_application' and tgenabled<>'D')
union all select 'Baterías asignadas protegidas',exists(select 1 from pg_trigger where tgrelid='public.baterias'::regclass and tgname='micro_preserve_assigned_battery' and tgenabled<>'D');


-- supabase/setup/microtalento-final/03_COMPROBAR.sql
-- Comprobaciones de la ficha: todas deben devolver correcto = true.
select 'RLS de fichas' as comprobacion,coalesce((select relrowsecurity from pg_class where oid='public.micro_talent_contacts'::regclass),false) as correcto
union all select 'RLS de historial',coalesce((select relrowsecurity from pg_class where oid='public.micro_talent_contact_revisions'::regclass),false)
union all select 'Sin lectura pública de fichas',not has_table_privilege('anon','public.micro_talent_contacts','SELECT')
union all select 'Sin escritura directa de fichas',not has_table_privilege('authenticated','public.micro_talent_contacts','INSERT,UPDATE,DELETE')
union all select 'Historial inmutable',not has_table_privilege('authenticated','public.micro_talent_contact_revisions','INSERT,UPDATE,DELETE')
union all select 'RPC privada para autenticados',has_function_privilege('authenticated','public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text)','EXECUTE') and not has_function_privilege('anon','public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text)','EXECUTE')
union all select 'Validación en base',to_regprocedure('public.micro_talent_contact_valid(jsonb)') is not null;
