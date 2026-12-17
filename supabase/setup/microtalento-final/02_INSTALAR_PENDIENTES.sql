-- Microtalento: instalación aditiva de los cuatro cambios pendientes.
-- Requiere el núcleo MicroID/MicroHub ya instalado. No asigna roles ni toca respuestas.
begin;

-- 202612160001_microtalento_laboratory.sql
do $install_0$
declare v_tables integer; v_functions integer;
begin
 v_tables:=(select count(*) from unnest(array['public.micro_lab_prototypes','public.micro_lab_revisions','public.micro_lab_samples']) t where to_regclass(t) is not null);v_functions:=(select count(*) from unnest(array['public.micro_lab_save(uuid,integer,jsonb,text,text)','public.micro_lab_archive(uuid,integer,boolean)','public.micro_lab_add_sample(uuid,integer,text,text,text,jsonb)','public.micro_talent_discard_unused(uuid,uuid)']) t where to_regprocedure(t) is not null);
 if v_tables=3 and v_functions=4 then
  raise notice '202612160001_microtalento_laboratory.sql: ya instalado; sin cambios';
 elsif v_tables=0 and v_functions=0 then
  execute $migration_0$-- Laboratorio privado y revisiones inmutables. No importa ni modifica respuestas históricas.

create table public.micro_lab_prototypes (
 id uuid primary key default gen_random_uuid(), source_test_id text not null,
 title text not null check(length(title) between 3 and 200),
 current_revision integer not null check(current_revision>0),
 archived boolean not null default false,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.micro_lab_revisions (
 prototype_id uuid not null references public.micro_lab_prototypes(id),
 revision integer not null check(revision>0), definition jsonb not null,
 reason text not null check(length(btrim(reason)) between 3 and 1000),
 saved_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 primary key(prototype_id,revision),
 check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=1000000),
 check(jsonb_typeof(definition->'items')='array' and jsonb_array_length(definition->'items') between 2 and 100)
);
create table public.micro_lab_samples (
 id uuid primary key default gen_random_uuid(), prototype_id uuid not null, revision integer not null,
 kind text not null check(kind in ('synthetic','authorized_pilot')),
 label text not null check(length(btrim(label)) between 3 and 160),
 authorization_note text not null check(length(btrim(authorization_note)) between 10 and 1000),
 responses jsonb not null check(jsonb_typeof(responses)='array' and jsonb_array_length(responses) between 1 and 1000),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 foreign key(prototype_id,revision) references public.micro_lab_revisions(prototype_id,revision),
 check(octet_length(responses::text)<=1000000)
);
create index on public.micro_lab_samples(prototype_id,revision,created_at desc);
alter table public.micro_lab_prototypes enable row level security;
alter table public.micro_lab_revisions enable row level security;
alter table public.micro_lab_samples enable row level security;
revoke all on public.micro_lab_prototypes,public.micro_lab_revisions,public.micro_lab_samples from public,anon,authenticated;
grant select on public.micro_lab_prototypes,public.micro_lab_revisions,public.micro_lab_samples to authenticated;
grant all on public.micro_lab_prototypes,public.micro_lab_revisions,public.micro_lab_samples to service_role;
create policy laboratory_root on public.micro_lab_prototypes for select to authenticated using(public.micro_is_root());
create policy laboratory_root on public.micro_lab_revisions for select to authenticated using(public.micro_is_root());
create policy laboratory_root on public.micro_lab_samples for select to authenticated using(public.micro_is_root());

create function public.micro_lab_save(p_id uuid,p_expected integer,p_definition jsonb,p_reason text,p_source text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_revision integer; v_title text;
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 3 and 1000 then raise exception 'Documenta el motivo de revisión'; end if;
 v_title:=p_definition->>'title';
 if p_definition is null or jsonb_typeof(p_definition)<>'object' or v_title is null or length(v_title) not between 3 and 200 or jsonb_typeof(p_definition->'items') is distinct from 'array' then raise exception 'Prototipo inválido'; end if;
 if p_id is null then
   if p_expected<>0 or p_source is null or length(p_source)>100 then raise exception 'Origen inválido'; end if;
   insert into public.micro_lab_prototypes(source_test_id,title,current_revision,created_by)
     values(p_source,v_title,1,auth.uid()) returning id into v_id;
   v_revision:=1;
 else
   select id,current_revision into v_id,v_revision from public.micro_lab_prototypes where id=p_id and not archived for update;
   if not found then raise exception 'Prototipo no disponible'; end if;
   if p_expected is distinct from v_revision then raise exception 'Otra revisión se guardó primero. Recarga antes de guardar.' using errcode='40001'; end if;
   v_revision:=v_revision+1;
   update public.micro_lab_prototypes set title=v_title,current_revision=v_revision,updated_at=now() where id=v_id;
 end if;
 insert into public.micro_lab_revisions(prototype_id,revision,definition,reason,saved_by) values(v_id,v_revision,p_definition,btrim(p_reason),auth.uid());
 perform public.micro_audit('laboratory.revision',null,v_id::text,jsonb_build_object('revision',v_revision));
 return jsonb_build_object('id',v_id,'revision',v_revision);
end $$;

create function public.micro_lab_archive(p_id uuid,p_expected integer,p_archived boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 perform id from public.micro_lab_prototypes where id=p_id and current_revision=p_expected for update;
 if not found then raise exception 'Recarga el prototipo antes de continuar'; end if;
 update public.micro_lab_prototypes set archived=p_archived,updated_at=now() where id=p_id;
 perform public.micro_audit('laboratory.archive',null,p_id::text,jsonb_build_object('archived',p_archived));
end $$;

create function public.micro_lab_add_sample(p_prototype uuid,p_revision integer,p_kind text,p_label text,p_authorization text,p_responses jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_count integer;
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 select jsonb_array_length(definition->'items') into v_count from public.micro_lab_revisions where prototype_id=p_prototype and revision=p_revision;
 if v_count is null or p_responses is null or jsonb_typeof(p_responses)<>'array' then raise exception 'Muestra inválida'; end if;
 if exists(select 1 from jsonb_array_elements(p_responses) r where jsonb_typeof(r)<>'array' or jsonb_array_length(r)<>v_count) then raise exception 'La muestra no corresponde a esta revisión'; end if;
 insert into public.micro_lab_samples(prototype_id,revision,kind,label,authorization_note,responses,created_by)
 values(p_prototype,p_revision,p_kind,p_label,p_authorization,p_responses,auth.uid()) returning id into v_id;
 perform public.micro_audit('laboratory.sample',null,v_id::text,jsonb_build_object('prototype',p_prototype,'revision',p_revision,'kind',p_kind,'rows',jsonb_array_length(p_responses)));
 return v_id;
end $$;

-- Retiro lógico y atómico: se invalida la liga, se conserva el folio y su auditoría.
create function public.micro_talent_discard_unused(p_workspace uuid,p_session uuid)
returns void language plpgsql security definer set search_path='' as $$
declare s public.sesiones_evaluacion;
begin
 if not public.micro_can_workspace(p_workspace,'microtalento') then raise exception 'Módulo no habilitado' using errcode='42501'; end if;
 select * into s from public.sesiones_evaluacion where id=p_session and workspace_id=p_workspace and reclutador_id=auth.uid() for update;
 if not found then raise exception 'Aplicación no disponible' using errcode='42501'; end if;
 if s.estado<>'creado' or s.iniciado_en is not null or s.finalizado_en is not null or s.respuestas is not null or s.resultados is not null or s.pdf_path is not null or s.candidato_nombre is not null then
   raise exception 'Solo se pueden retirar aplicaciones sin iniciar ni respuestas' using errcode='23514';
 end if;
 update public.sesiones_evaluacion set estado='bloqueado',motivo_bloqueo='retirada_sin_uso',access_token=gen_random_uuid() where id=s.id;
 perform public.micro_audit('talent.unused.withdraw',s.organization_id,s.id::text,jsonb_build_object('code',s.codigo));
end $$;
revoke all on function public.micro_lab_save(uuid,integer,jsonb,text,text),public.micro_lab_archive(uuid,integer,boolean),public.micro_lab_add_sample(uuid,integer,text,text,text,jsonb),public.micro_talent_discard_unused(uuid,uuid) from public,anon;
grant execute on function public.micro_lab_save(uuid,integer,jsonb,text,text),public.micro_lab_archive(uuid,integer,boolean),public.micro_lab_add_sample(uuid,integer,text,text,text,jsonb),public.micro_talent_discard_unused(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
$migration_0$;
 else
  raise exception '202612160001_microtalento_laboratory.sql: instalación parcial. Revisar sin borrar ni reemplazar objetos existentes.';
 end if;
end $install_0$;

-- 202612160002_laboratory_workbench.sql
do $install_1$
declare v_tables integer; v_functions integer;
begin
 v_tables:=(select count(*) from unnest(array['public.micro_lab_resources','public.micro_lab_resource_revisions']) t where to_regclass(t) is not null);v_functions:=(select count(*) from unnest(array['public.micro_lab_resource_save(uuid,integer,jsonb,text)','public.micro_lab_resource_archive(uuid,integer,boolean)','public.micro_lab_usage(text,jsonb)','public.micro_lab_sample_index(uuid,integer)']) t where to_regprocedure(t) is not null);
 if v_tables=2 and v_functions=4 then
  raise notice '202612160002_laboratory_workbench.sql: ya instalado; sin cambios';
 elsif v_tables=0 and v_functions=0 then
  execute $migration_1$-- Amplía únicamente el laboratorio. No modifica instrumentos ni resultados operativos.

create table public.micro_lab_resources (
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('profile','tool')),
 title text not null check(length(title) between 3 and 200), current_revision integer not null check(current_revision>0),
 archived boolean not null default false, created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.micro_lab_resource_revisions (
 resource_id uuid not null references public.micro_lab_resources(id), revision integer not null check(revision>0),
 definition jsonb not null check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=150000),
 reason text not null check(length(btrim(reason)) between 3 and 1000), saved_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), primary key(resource_id,revision),
 check(jsonb_typeof(definition->'competencies')='array' and jsonb_array_length(definition->'competencies') between 1 and 30),
 check(jsonb_typeof(definition->'steps')='array' and jsonb_array_length(definition->'steps')<=40)
);
alter table public.micro_lab_resources enable row level security;
alter table public.micro_lab_resource_revisions enable row level security;
revoke all on public.micro_lab_resources,public.micro_lab_resource_revisions from public,anon,authenticated;
grant select on public.micro_lab_resources,public.micro_lab_resource_revisions to authenticated;
grant all on public.micro_lab_resources,public.micro_lab_resource_revisions to service_role;
create policy laboratory_root on public.micro_lab_resources for select to authenticated using(public.micro_is_root());
create policy laboratory_root on public.micro_lab_resource_revisions for select to authenticated using(public.micro_is_root());
create function public.micro_lab_resource_save(p_id uuid,p_expected integer,p_definition jsonb,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_revision integer; v_kind text;
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 3 and 1000 or p_definition->>'kind' not in ('profile','tool') then raise exception 'Recurso inválido o motivo pendiente'; end if;
 if p_id is null then
  if p_expected is distinct from 0 then raise exception 'Revisión inicial inválida'; end if;
  insert into public.micro_lab_resources(kind,title,current_revision,created_by) values(p_definition->>'kind',p_definition->>'title',1,auth.uid()) returning id into v_id;
  v_revision:=1;
 else
  select id,current_revision,kind into v_id,v_revision,v_kind from public.micro_lab_resources where id=p_id and not archived for update;
  if not found then raise exception 'Recurso no disponible'; end if;
  if p_expected is distinct from v_revision then raise exception 'Otra revisión se guardó primero. Recarga antes de guardar.' using errcode='40001'; end if;
  if p_definition->>'kind' is distinct from v_kind then raise exception 'No se puede cambiar el tipo del recurso'; end if;
  v_revision:=v_revision+1;
  update public.micro_lab_resources set title=p_definition->>'title',current_revision=v_revision,updated_at=now() where id=v_id;
 end if;
 insert into public.micro_lab_resource_revisions(resource_id,revision,definition,reason,saved_by) values(v_id,v_revision,p_definition,btrim(p_reason),auth.uid());
 perform public.micro_audit('laboratory.resource.revision',null,v_id::text,jsonb_build_object('revision',v_revision,'kind',p_definition->>'kind'));
 return jsonb_build_object('id',v_id,'revision',v_revision);
end $$;
create function public.micro_lab_resource_archive(p_id uuid,p_expected integer,p_archived boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 perform id from public.micro_lab_resources where id=p_id and current_revision=p_expected for update;
 if not found or p_archived is null then raise exception 'Recarga el recurso antes de continuar'; end if;
 update public.micro_lab_resources set archived=p_archived,updated_at=now() where id=p_id;
 perform public.micro_audit('laboratory.resource.archive',null,p_id::text,jsonb_build_object('archived',p_archived));
end $$;
-- Solo metadatos agregados. No devuelve nombres, organizaciones, valores de respuestas ni puntuaciones.
-- La asignación procede de la batería persistida; las respuestas recibidas se cuentan por presencia de clave.
create function public.micro_lab_usage(p_source text,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result jsonb;
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 if p_source is null or length(p_source)>100 or p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>100 then raise exception 'Instrumento inválido'; end if;
 with assigned as (
  select s.estado,s.respuestas from public.sesiones_evaluacion s join public.baterias b on b.id=s.bateria_id
  where exists(select 1 from jsonb_array_elements(b.pruebas) a where coalesce(a->>'testId',a->>'prueba_id')='clinical-'||p_source)
 ) select jsonb_build_object(
  'sourceId',p_source,'created',count(*) filter(where estado='creado'),
  'started',count(*) filter(where estado='en_progreso'),'completed',count(*) filter(where estado='completado'),
  'blocked',count(*) filter(where estado='bloqueado'),
  'items',coalesce((select jsonb_agg(jsonb_build_object('id',item,'received',(select count(*) from assigned s where s.estado='completado' and s.respuestas ? item))) from jsonb_array_elements_text(p_items) item),'[]'::jsonb)
 ) into v_result from assigned;
 return v_result;
end $$;
revoke all on function public.micro_lab_resource_save(uuid,integer,jsonb,text),public.micro_lab_resource_archive(uuid,integer,boolean),public.micro_lab_usage(text,jsonb) from public,anon;
grant execute on function public.micro_lab_resource_save(uuid,integer,jsonb,text),public.micro_lab_resource_archive(uuid,integer,boolean),public.micro_lab_usage(text,jsonb) to authenticated;
-- Índice de muestras: calcula conteos en PostgreSQL para no transportar matrices a la biblioteca.
create function public.micro_lab_sample_index(p_prototype uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_definition jsonb; v_result jsonb;
begin
 if not public.micro_is_root() then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 select definition into v_definition from public.micro_lab_revisions where prototype_id=p_prototype and revision=p_revision;
 if not found then raise exception 'Revisión no disponible'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'label',s.label,'kind',s.kind,'revision',s.revision,'created_at',s.created_at,'rows',jsonb_array_length(s.responses),
 'observed',case when s.revision=p_revision then (select jsonb_agg(jsonb_build_object('id',i.value->>'id','count',(select count(*) from jsonb_array_elements(s.responses) r where r->(i.ordinality::int-1) is not null and r->(i.ordinality::int-1)<>'null'::jsonb and r->>(i.ordinality::int-1)<>''))) from jsonb_array_elements(v_definition->'items') with ordinality i) else '[]'::jsonb end
 ) order by s.created_at desc),'[]'::jsonb) into v_result
 from (select * from public.micro_lab_samples where prototype_id=p_prototype order by created_at desc limit 200) s;
 return v_result;
end $$;
revoke all on function public.micro_lab_sample_index(uuid,integer) from public,anon;
grant execute on function public.micro_lab_sample_index(uuid,integer) to authenticated;
notify pgrst,'reload schema';
$migration_1$;
 else
  raise exception '202612160002_laboratory_workbench.sql: instalación parcial. Revisar sin borrar ni reemplazar objetos existentes.';
 end if;
end $install_1$;

-- 202612160003_candidate_preservation.sql
do $install_2$
declare v_tables integer; v_functions integer;
begin
 v_tables:=(select count(*) from unnest(array['public.micro_candidate_drafts']) t where to_regclass(t) is not null);v_functions:=(select count(*) from unnest(array['public.micro_candidate_checkpoint(uuid,text,jsonb,integer)','public.micro_preserve_application()','public.micro_preserve_assigned_battery()']) t where to_regprocedure(t) is not null);
 if v_tables=1 and v_functions=3 then
  raise notice '202612160003_candidate_preservation.sql: ya instalado; sin cambios';
 elsif v_tables=0 and v_functions=0 then
  execute $migration_2$-- Conservación de aplicaciones: no reescribe datos históricos.

create unique index if not exists micro_candidate_access_unique on public.sesiones_evaluacion(access_token) where access_token is not null;
create table public.micro_candidate_drafts (
 session_id uuid primary key references public.sesiones_evaluacion(id),
 revision integer not null check(revision>0), responses jsonb not null check(jsonb_typeof(responses)='object' and octet_length(responses::text)<100000),
 updated_at timestamptz not null default now()
);
alter table public.micro_candidate_drafts enable row level security;
revoke all on public.micro_candidate_drafts from public,anon,authenticated;
grant all on public.micro_candidate_drafts to service_role;
create function public.micro_candidate_checkpoint(p_session uuid,p_resume text,p_responses jsonb,p_expected integer)
returns integer language plpgsql security definer set search_path='' as $$
declare s public.sesiones_evaluacion; v_revision integer;
begin
 select * into s from public.sesiones_evaluacion where id=p_session for update;
 if not found or s.estado<>'en_progreso' or p_resume is null or s.reanudacion_token is distinct from p_resume then raise exception 'Sesión no disponible' using errcode='42501'; end if;
 if p_responses is null or jsonb_typeof(p_responses)<>'object' or (select count(*) from jsonb_object_keys(p_responses))>500 then raise exception 'Avance inválido'; end if;
 select revision into v_revision from public.micro_candidate_drafts where session_id=p_session;
 v_revision:=coalesce(v_revision,0);
 if p_expected is not null and p_expected is distinct from v_revision then raise exception 'Avance más reciente disponible' using errcode='40001'; end if;
 insert into public.micro_candidate_drafts(session_id,revision,responses) values(p_session,v_revision+1,p_responses)
 on conflict(session_id) do update set revision=excluded.revision,responses=excluded.responses,updated_at=now();
 return v_revision+1;
end $$;
revoke all on function public.micro_candidate_checkpoint(uuid,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.micro_candidate_checkpoint(uuid,text,jsonb,integer) to service_role;
create function public.micro_preserve_application() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then
  if old.estado<>'creado' or old.iniciado_en is not null or old.respuestas is not null or old.resultados is not null or old.pdf_path is not null then raise exception 'No se puede borrar una aplicación iniciada o con evidencia'; end if;
  return old;
 end if;
 if old.estado='completado' and new is distinct from old then raise exception 'Una aplicación completada es inmutable'; end if;
 if old.iniciado_en is not null and (new.codigo is distinct from old.codigo or new.bateria_id is distinct from old.bateria_id or new.reclutador_id is distinct from old.reclutador_id or new.workspace_id is distinct from old.workspace_id or new.organization_id is distinct from old.organization_id or new.candidato_nombre is distinct from old.candidato_nombre or new.candidato_edad is distinct from old.candidato_edad or new.candidato_empresa is distinct from old.candidato_empresa or new.access_token is distinct from old.access_token or new.reanudacion_token is distinct from old.reanudacion_token or new.iniciado_en is distinct from old.iniciado_en or new.estado='creado') then raise exception 'Una liga iniciada no puede reasignarse ni reiniciarse'; end if;
 return new;
end $$;
create trigger micro_preserve_application before update or delete on public.sesiones_evaluacion for each row execute function public.micro_preserve_application();
create function public.micro_preserve_assigned_battery() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.pruebas is distinct from old.pruebas or new.tiempo_total_min is distinct from old.tiempo_total_min or new.clasificacion_puesto is distinct from old.clasificacion_puesto) and exists(select 1 from public.sesiones_evaluacion where bateria_id=old.id) then raise exception 'Duplica la batería para cambiar un instrumento ya asignado'; end if;
 return new;
end $$;
create trigger micro_preserve_assigned_battery before update on public.baterias for each row execute function public.micro_preserve_assigned_battery();
notify pgrst,'reload schema';
$migration_2$;
 else
  raise exception '202612160003_candidate_preservation.sql: instalación parcial. Revisar sin borrar ni reemplazar objetos existentes.';
 end if;
end $install_2$;

-- 202612160004_talent_contacts.sql
do $install_3$
declare v_tables integer; v_functions integer;
begin
 v_tables:=(select count(*) from unnest(array['public.micro_talent_contacts','public.micro_talent_contact_revisions']) t where to_regclass(t) is not null);v_functions:=(select count(*) from unnest(array['public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text)','public.micro_talent_contact_valid(jsonb)']) t where to_regprocedure(t) is not null);
 if v_tables=2 and v_functions=2 then
  raise notice '202612160004_talent_contacts.sql: ya instalado; sin cambios';
 elsif v_tables=0 and v_functions=0 then
  execute $migration_3$-- Ficha de contacto separada de las respuestas y del reporte psicométrico original.

create function public.micro_talent_contact_valid(d jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v_max integer; n numeric;
begin
 if d is null or jsonb_typeof(d)<>'object' or (select count(*) from jsonb_object_keys(d))<>9 then return false; end if;
 for k,v_max in select * from (values ('nombre',160),('lugar_origen',300),('escolaridad',4000),('experiencia',8000),('referencias_laborales',4000),('psicometria_observaciones',4000),('notas',8000)) fields(key,max_length) loop
  if jsonb_typeof(d->k) is distinct from 'string' or length(d->>k)>v_max then return false; end if;
 end loop;
 if jsonb_typeof(d->'edad') is distinct from 'null' then
  if jsonb_typeof(d->'edad') is distinct from 'number' then return false; end if;
  n:=(d->>'edad')::numeric;if n<>trunc(n) or n<14 or n>100 then return false; end if;
 end if;
 if jsonb_typeof(d->'pretension_mensual_neta_mxn') is distinct from 'null' then
  if jsonb_typeof(d->'pretension_mensual_neta_mxn') is distinct from 'number' then return false; end if;
  n:=(d->>'pretension_mensual_neta_mxn')::numeric;if n<0 or n>1000000000 then return false; end if;
 end if;
 return true;
end $$;
create table public.micro_talent_contacts (
 session_id uuid primary key references public.sesiones_evaluacion(id),
 revision integer not null check(revision>0), definition jsonb not null,
 updated_at timestamptz not null default now(), updated_by uuid not null references auth.users(id),
 check(public.micro_talent_contact_valid(definition) and octet_length(definition::text)<=100000)
);
create table public.micro_talent_contact_revisions (
 session_id uuid not null references public.micro_talent_contacts(session_id),revision integer not null check(revision>0),
 definition jsonb not null check(public.micro_talent_contact_valid(definition) and octet_length(definition::text)<=100000),
 reason text not null check(length(btrim(reason)) between 3 and 1000),
 saved_at timestamptz not null default now(),saved_by uuid not null references auth.users(id),primary key(session_id,revision)
);
alter table public.micro_talent_contacts enable row level security;
alter table public.micro_talent_contact_revisions enable row level security;
revoke all on public.micro_talent_contacts,public.micro_talent_contact_revisions from public,anon,authenticated;
grant select on public.micro_talent_contacts,public.micro_talent_contact_revisions to authenticated;
grant all on public.micro_talent_contacts,public.micro_talent_contact_revisions to service_role;
create policy contact_scoped_read on public.micro_talent_contacts for select to authenticated using(exists(select 1 from public.sesiones_evaluacion s where s.id=session_id and public.micro_talent_can_read(s.workspace_id,s.reclutador_id)));
create policy contact_history_scoped_read on public.micro_talent_contact_revisions for select to authenticated using(exists(select 1 from public.sesiones_evaluacion s where s.id=session_id and public.micro_talent_can_read(s.workspace_id,s.reclutador_id)));
create function public.micro_talent_contact_save(p_workspace uuid,p_session uuid,p_expected integer,p_definition jsonb,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare s public.sesiones_evaluacion; v_revision integer;
begin
 if not public.micro_can_workspace(p_workspace,'microtalento') then raise exception 'Módulo no disponible' using errcode='42501'; end if;
 -- El bloqueo del padre serializa también dos primeras creaciones de la ficha.
 select * into s from public.sesiones_evaluacion where id=p_session and workspace_id=p_workspace and reclutador_id=auth.uid() for update;
 if not found then raise exception 'Solo el titular puede editar esta ficha' using errcode='42501'; end if;
 if p_definition is null or jsonb_typeof(p_definition)<>'object' or p_reason is null or length(btrim(p_reason)) not between 3 and 1000 then raise exception 'Ficha o motivo inválidos'; end if;
 select revision into v_revision from public.micro_talent_contacts where session_id=p_session;
 v_revision:=coalesce(v_revision,0);
 if p_expected is distinct from v_revision then raise exception 'Otra edición se guardó primero. Recarga la ficha antes de guardar.' using errcode='40001'; end if;
 insert into public.micro_talent_contacts(session_id,revision,definition,updated_by) values(p_session,v_revision+1,p_definition,auth.uid())
 on conflict(session_id) do update set revision=excluded.revision,definition=excluded.definition,updated_by=excluded.updated_by,updated_at=now();
 insert into public.micro_talent_contact_revisions(session_id,revision,definition,reason,saved_by) values(p_session,v_revision+1,p_definition,btrim(p_reason),auth.uid());
 perform public.micro_audit('talent.contact.revision',s.organization_id,p_session::text,jsonb_build_object('revision',v_revision+1));
 return v_revision+1;
end $$;
revoke all on function public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text) from public,anon;
grant execute on function public.micro_talent_contact_save(uuid,uuid,integer,jsonb,text) to authenticated;
notify pgrst,'reload schema';
$migration_3$;
 else
  raise exception '202612160004_talent_contacts.sql: instalación parcial. Revisar sin borrar ni reemplazar objetos existentes.';
 end if;
end $install_3$;

notify pgrst,'reload schema';
commit;
