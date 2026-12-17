-- Solo lectura: ocho comprobaciones deben devolver correcto=true.
select 'RLS de avances' as comprobacion,coalesce((select relrowsecurity from pg_class where oid='public.micro_candidate_drafts'::regclass),false) as correcto
union all select 'Sin lectura directa de avances',not has_table_privilege('authenticated','public.micro_candidate_drafts','SELECT')
union all select 'Sin escritura directa de avances',not has_table_privilege('authenticated','public.micro_candidate_drafts','INSERT,UPDATE,DELETE')
union all select 'Sin RPC de candidato directo',not has_function_privilege('authenticated','public.micro_candidate_checkpoint(uuid,text,jsonb,integer)','EXECUTE')
union all select 'Sin RPC anónimo',not has_function_privilege('anon','public.micro_candidate_checkpoint(uuid,text,jsonb,integer)','EXECUTE')
union all select 'Claves de acceso únicas',exists(select 1 from pg_indexes where schemaname='public' and indexname='micro_candidate_access_unique')
union all select 'Aplicaciones protegidas',exists(select 1 from pg_trigger where tgrelid='public.sesiones_evaluacion'::regclass and tgname='micro_preserve_application' and tgenabled<>'D')
union all select 'Baterías asignadas protegidas',exists(select 1 from pg_trigger where tgrelid='public.baterias'::regclass and tgname='micro_preserve_assigned_battery' and tgenabled<>'D');
