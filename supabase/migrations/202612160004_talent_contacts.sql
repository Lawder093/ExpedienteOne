-- Ficha de contacto separada de las respuestas y del reporte psicométrico original.
begin;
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
commit;
