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
