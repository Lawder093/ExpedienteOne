-- Conservación de aplicaciones: no reescribe datos históricos.
begin;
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
commit;
