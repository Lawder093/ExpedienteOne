-- Comprobaciones de la ficha: todas deben devolver correcto = true.
select 'RLS de fichas' as comprobacion,coalesce((select relrowsecurity from pg_class where oid='public.micro_talent_contacts'::regclass),false) as correcto
union all select 'RLS de historial',coalesce((select relrowsecurity from pg_class where oid='public.micro_talent_contact_revisions'::regclass),false)
union all select 'Sin lectura pública de fichas',not has_table_privilege('anon','public.micro_talent_contacts','SELECT')
union all select 'Sin escritura directa de fichas',not has_table_privilege('authenticated','public.micro_talent_contacts','INSERT,UPDATE,DELETE')
union all select 'Historial inmutable',not has_table_privilege('authenticated','public.micro_talent_contact_revisions','INSERT,UPDATE,DELETE')
union all select 'RPC privada para autenticados',has_function_privilege('authenticated','public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text)','EXECUTE') and not has_function_privilege('anon','public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text)','EXECUTE')
union all select 'Validación en base',to_regprocedure('public.micro_talent_contact_valid(jsonb)') is not null;
