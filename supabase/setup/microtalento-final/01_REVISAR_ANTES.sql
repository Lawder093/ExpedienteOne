-- SOLO LECTURA. Ejecutar primero en una copia de prueba del proyecto correcto.
-- No modifica candidaturas, roles, respuestas ni archivos.
-- Revisar que el Dashboard corresponda a zgkzvtdlxqtegvvuvvxq.
select nombre as objeto, to_regclass('public.' || nombre) is not null as instalado
from unnest(array['micro_profiles','micro_organizations','micro_workspaces',
 'baterias','sesiones_evaluacion','micro_lab_prototypes','micro_lab_resources',
 'micro_candidate_drafts','micro_talent_contacts']) nombre;

-- Debe devolver 0 en ambas filas. Una duplicidad requiere revisión, no borrado.
select 'Folios duplicados' as comprobacion, count(*) as incidencias
from (select codigo from public.sesiones_evaluacion group by codigo having count(*)>1) d
union all
select 'Accesos duplicados', count(*)
from (select access_token from public.sesiones_evaluacion where access_token is not null
      group by access_token having count(*)>1) d;

-- Guardar este resumen antes y después: los valores deben conservarse.
-- La prueba debe realizarse sin aplicaciones activas, para que no cambien legítimamente.
select estado,count(*) as aplicaciones,
 count(*) filter(where respuestas is not null) as con_respuestas,
 count(*) filter(where resultados is not null) as con_resultados,
 count(*) filter(where pdf_path is not null) as con_pdf
from public.sesiones_evaluacion group by estado order by estado;

-- Cero filas: ninguna tabla pública con acceso de clientes debe carecer de RLS.
select c.relname as tabla_sin_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' and not c.relrowsecurity
and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'));
