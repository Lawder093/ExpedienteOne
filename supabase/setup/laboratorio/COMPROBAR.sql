-- Solo lectura. Ejecutar después de 202612160001_microtalento_laboratory.sql.
select 'RLS de prototipos' as comprobacion, coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.micro_lab_prototypes')),false) as correcto
union all select 'RLS de revisiones',coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.micro_lab_revisions')),false)
union all select 'RLS de muestras',coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.micro_lab_samples')),false)
union all select 'Sin escritura directa authenticated',not has_table_privilege('authenticated','public.micro_lab_revisions','INSERT,UPDATE,DELETE')
union all select 'Sin acceso anónimo a muestras',not has_table_privilege('anon','public.micro_lab_samples','SELECT,INSERT,UPDATE,DELETE')
union all select 'Función de retiro instalada',to_regprocedure('public.micro_talent_discard_unused(uuid,uuid)') is not null
union all select 'Anon no ejecuta el laboratorio',not has_function_privilege('anon','public.micro_lab_save(uuid,integer,jsonb,text,text)','EXECUTE')
union all select 'Política privada de muestras',exists(select 1 from pg_policies where schemaname='public' and tablename='micro_lab_samples' and policyname='laboratory_root' and qual like '%micro_is_root%');
