-- Laboratorio privado y revisiones inmutables. No importa ni modifica respuestas históricas.
begin;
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
commit;
