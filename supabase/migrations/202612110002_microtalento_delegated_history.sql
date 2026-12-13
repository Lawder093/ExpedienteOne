-- Acceso explícito al histórico: conserva la titularidad original y las respuestas.
begin;
create table if not exists public.micro_talent_delegations (
  workspace_id uuid not null references public.micro_workspaces(id),
  owner_id uuid not null references auth.users(id),
  grantee_id uuid not null references auth.users(id),
  is_active boolean not null default true,
  reason text not null check(length(btrim(reason)) between 1 and 500),
  granted_at timestamptz not null default now(),
  primary key(workspace_id,owner_id,grantee_id),
  check(owner_id<>grantee_id)
);
alter table public.micro_talent_delegations enable row level security;
revoke all on public.micro_talent_delegations from public,anon,authenticated;
grant all on public.micro_talent_delegations to service_role;

-- Ser root o administrador institucional no concede por sí mismo lectura de resultados.
create or replace function public.micro_talent_can_read(p_workspace uuid,p_owner uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.micro_can_workspace(p_workspace,'microtalento') and
    (p_owner=auth.uid() or exists(select 1 from public.micro_talent_delegations d
      where d.workspace_id=p_workspace and d.owner_id=p_owner and d.grantee_id=auth.uid() and d.is_active));
$$;
revoke all on function public.micro_talent_can_read(uuid,uuid) from public;
grant execute on function public.micro_talent_can_read(uuid,uuid) to authenticated;

drop policy if exists baterias_select_owner on public.baterias;
create policy baterias_select_owner on public.baterias for select to authenticated
 using(public.micro_talent_can_read(workspace_id,reclutador_id));
drop policy if exists sesiones_owner_read on public.sesiones_evaluacion;
create policy sesiones_owner_read on public.sesiones_evaluacion for select to authenticated
 using(public.micro_talent_can_read(workspace_id,reclutador_id));

create or replace function public.micro_can_read_pdf(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select public.micro_identity_active() and exists(select 1 from public.sesiones_evaluacion s
    where s.pdf_path='evaluaciones-pdf/'||p_name and public.micro_talent_can_read(s.workspace_id,s.reclutador_id));
$$;
revoke all on function public.micro_can_read_pdf(text) from public;
grant execute on function public.micro_can_read_pdf(text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
