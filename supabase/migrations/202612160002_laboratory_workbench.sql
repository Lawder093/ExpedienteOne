-- Amplía únicamente el laboratorio. No modifica instrumentos ni resultados operativos.
begin;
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
commit;
