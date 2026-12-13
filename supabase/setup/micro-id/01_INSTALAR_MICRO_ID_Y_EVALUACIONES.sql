-- MICROREALIDADES · Micro ID y evaluaciones · paquete 2026-12-11.2 (histórico con permisos explícitos)
-- Pegar TODO el contenido en SQL Editor del proyecto correcto.
-- Base vacía o instalación histórica completa. No incluye MicroLab ni contenido editorial ajeno.
-- No crea usuarios Auth, no asigna root y no activa servicios de cuentas nuevas.
-- Conservar un respaldo de base + objetos Storage antes de ejecutar.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';
do $preflight$
declare n integer;
begin
 if to_regclass('auth.users') is null or to_regclass('auth.sessions') is null or to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
  raise exception 'Se requiere un proyecto Supabase con Auth y Storage. No ejecutar en otra base.';
 end if;
 select count(*) into n from (values ('reclutadores'),('baterias'),('sesiones_evaluacion'),('eventos_seguridad')) t(nombre)
 where to_regclass('public.'||t.nombre) is not null;
 if n not in (0,4) then
  raise exception 'Esquema histórico parcial: revisar 00_DIAGNOSTICO antes de instalar. No se realizaron cambios.';
 end if;
end; $preflight$;

-- ORIGEN: 202610270001_create_psychometric_batteries.sql
create table if not exists public.reclutadores (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  email text not null unique,
  empresa text,
  created_at timestamptz default now()
);

create table if not exists public.baterias (
  id uuid primary key default gen_random_uuid(),
  reclutador_id uuid not null references public.reclutadores(id) on delete cascade,
  nombre text not null,
  clasificacion_puesto text not null,
  pruebas jsonb not null default '[]'::jsonb,
  tiempo_total_min int not null default 30 check (tiempo_total_min between 1 and 240),
  activa boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.sesiones_evaluacion (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  bateria_id uuid not null references public.baterias(id) on delete cascade,
  reclutador_id uuid not null references public.reclutadores(id) on delete cascade,
  candidato_nombre text,
  candidato_edad int check (candidato_edad is null or candidato_edad between 14 and 100),
  candidato_empresa text,
  estado text not null default 'creado' check (estado in ('creado', 'en_progreso', 'completado', 'bloqueado')),
  motivo_bloqueo text,
  ip_inicio inet,
  ip_fin inet,
  user_agent text,
  iniciado_en timestamptz,
  finalizado_en timestamptz,
  respuestas jsonb,
  resultados jsonb,
  pdf_path text,
  pdf_hash text,
  created_at timestamptz default now()
);

create table if not exists public.eventos_seguridad (
  id uuid primary key default gen_random_uuid(),
  sesion_id uuid not null references public.sesiones_evaluacion(id) on delete cascade,
  tipo text not null check (tipo in ('refresh', 'tab_change', 'copy', 'paste', 'blur', 'right_click')),
  detalle jsonb,
  ip inet,
  created_at timestamptz default now()
);

insert into storage.buckets (id, name, public)
values ('evaluation-reports', 'evaluation-reports', false)
on conflict (id) do nothing;

alter table public.reclutadores enable row level security;
alter table public.baterias enable row level security;
alter table public.sesiones_evaluacion enable row level security;
alter table public.eventos_seguridad enable row level security;

drop policy if exists "reclu_self" on public.reclutadores;
create policy "reclu_self" on public.reclutadores for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "baterias_owner" on public.baterias;
create policy "baterias_owner" on public.baterias for all using (auth.uid() = reclutador_id) with check (auth.uid() = reclutador_id);
drop policy if exists "sesiones_owner_read" on public.sesiones_evaluacion;
create policy "sesiones_owner_read" on public.sesiones_evaluacion for select using (auth.uid() = reclutador_id);
drop policy if exists "sesiones_owner_insert" on public.sesiones_evaluacion;
create policy "sesiones_owner_insert" on public.sesiones_evaluacion for insert with check (auth.uid() = reclutador_id);
drop policy if exists "eventos_owner_read" on public.eventos_seguridad;
create policy "eventos_owner_read" on public.eventos_seguridad for select using (
  exists (select 1 from public.sesiones_evaluacion s where s.id = sesion_id and s.reclutador_id = auth.uid())
);

-- Candidate access intentionally stays behind server-side service-role actions.


-- ORIGEN: 202610280001_create_evaluaciones_pdf_bucket.sql
insert into storage.buckets (id, name, public)
values ('evaluaciones-pdf', 'evaluaciones-pdf', false)
on conflict (id) do nothing;


-- ORIGEN: 202610280002_explicit_evaluation_rls.sql
drop policy if exists "baterias_owner" on public.baterias;
drop policy if exists "baterias_select_owner" on public.baterias;
create policy "baterias_select_owner" on public.baterias
  for select using (auth.uid() = reclutador_id);
drop policy if exists "baterias_insert_owner" on public.baterias;
create policy "baterias_insert_owner" on public.baterias
  for insert with check (auth.uid() = reclutador_id);
drop policy if exists "baterias_update_owner" on public.baterias;
create policy "baterias_update_owner" on public.baterias
  for update using (auth.uid() = reclutador_id) with check (auth.uid() = reclutador_id);
drop policy if exists "baterias_delete_owner" on public.baterias;
create policy "baterias_delete_owner" on public.baterias
  for delete using (auth.uid() = reclutador_id);

drop policy if exists "sesiones_owner_insert" on public.sesiones_evaluacion;
drop policy if exists "sesiones_owner_insert" on public.sesiones_evaluacion;
create policy "sesiones_owner_insert" on public.sesiones_evaluacion
  for insert with check (auth.uid() = reclutador_id);


-- ORIGEN: 202610290001_session_resumption_and_security_indexes.sql
-- Permite reanudar una sesión desde el mismo navegador sin exponer respuestas
-- ni convertir un refresh accidental en un bloqueo permanente.
alter table public.sesiones_evaluacion
  add column if not exists reanudacion_token text;

create unique index if not exists sesiones_evaluacion_reanudacion_token_idx
  on public.sesiones_evaluacion (reanudacion_token)
  where reanudacion_token is not null;

create index if not exists sesiones_evaluacion_reclutador_estado_idx
  on public.sesiones_evaluacion (reclutador_id, estado, created_at desc);

create index if not exists eventos_seguridad_sesion_created_idx
  on public.eventos_seguridad (sesion_id, created_at desc);


-- ORIGEN: 202610290002_idempotent_evaluation_rls.sql
-- Reaplica las políticas con nombres estables. Es seguro ejecutarla después
-- de las migraciones anteriores y evita errores por políticas duplicadas.
drop policy if exists "reclu_self" on public.reclutadores;
drop policy if exists "baterias_owner" on public.baterias;
drop policy if exists "baterias_select_owner" on public.baterias;
drop policy if exists "baterias_insert_owner" on public.baterias;
drop policy if exists "baterias_update_owner" on public.baterias;
drop policy if exists "baterias_delete_owner" on public.baterias;
drop policy if exists "sesiones_owner_read" on public.sesiones_evaluacion;
drop policy if exists "sesiones_owner_insert" on public.sesiones_evaluacion;
drop policy if exists "eventos_owner_read" on public.eventos_seguridad;

create policy "reclu_self" on public.reclutadores
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "baterias_select_owner" on public.baterias
  for select using (auth.uid() = reclutador_id);
create policy "baterias_insert_owner" on public.baterias
  for insert with check (auth.uid() = reclutador_id);
create policy "baterias_update_owner" on public.baterias
  for update using (auth.uid() = reclutador_id) with check (auth.uid() = reclutador_id);
create policy "baterias_delete_owner" on public.baterias
  for delete using (auth.uid() = reclutador_id);

create policy "sesiones_owner_read" on public.sesiones_evaluacion
  for select using (auth.uid() = reclutador_id);
create policy "sesiones_owner_insert" on public.sesiones_evaluacion
  for insert with check (auth.uid() = reclutador_id);

create policy "eventos_owner_read" on public.eventos_seguridad
  for select using (
    exists (
      select 1
      from public.sesiones_evaluacion s
      where s.id = sesion_id and s.reclutador_id = auth.uid()
    )
  );


-- ORIGEN: 202611040001_super_root_and_editorial_blog.sql
-- PEGAR TODO EL CONTENIDO EN SQL EDITOR. No pegar la ruta del archivo.
-- Instalación aditiva e idempotente. No modifica evaluaciones, pacientes ni usuarios existentes.

create table if not exists public.microhub_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_super_root boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists microhub_one_active_super_root
  on public.microhub_admins (is_super_root) where is_super_root and is_active;

alter table public.microhub_admins enable row level security;
revoke all on public.microhub_admins from anon, authenticated;
grant select on public.microhub_admins to authenticated;
grant all on public.microhub_admins to service_role;
drop policy if exists microhub_admin_read_self on public.microhub_admins;
create policy microhub_admin_read_self on public.microhub_admins for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_microhub_super_root()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.microhub_admins where user_id = (select auth.uid()) and is_super_root and is_active);
$$;
revoke all on function public.is_microhub_super_root() from public;
grant execute on function public.is_microhub_super_root() to anon, authenticated, service_role;

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(slug) between 1 and 180 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(btrim(title)) between 1 and 180),
  excerpt text not null check (length(btrim(excerpt)) between 1 and 320),
  body text not null check (length(btrim(body)) between 1 and 50000),
  category text not null check (length(btrim(category)) between 1 and 80),
  author_name text not null check (length(btrim(author_name)) between 1 and 120),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  source_url text check (source_url is null or (length(source_url) <= 600 and source_url ~* '^https?://')),
  cover_image_path text check (cover_image_path is null or cover_image_path ~ '^covers/[a-f0-9-]+\.(jpg|png|webp)$'),
  color text not null default 'pink' check (color in ('pink','blue','yellow')),
  is_published boolean not null default false,
  published_at timestamptz,
  is_archived boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint microhub_blog_publication_state check (not is_published or (published_at is not null and not is_archived))
);
create index if not exists microhub_blog_publication_date on public.blog_posts (published_at desc, id desc)
  where is_published and not is_archived;

create or replace function public.microhub_touch_blog()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = clock_timestamp(); return new; end;
$$;
drop trigger if exists microhub_blog_updated_at on public.blog_posts;
create trigger microhub_blog_updated_at before update on public.blog_posts for each row execute function public.microhub_touch_blog();

alter table public.blog_posts enable row level security;
revoke all on public.blog_posts from anon, authenticated;
grant select (id,slug,title,excerpt,body,category,author_name,tags,source_url,cover_image_path,color,is_published,published_at,is_archived,created_at,updated_at)
  on public.blog_posts to anon, authenticated;
grant insert, update on public.blog_posts to authenticated;
grant all on public.blog_posts to service_role;
drop policy if exists microhub_blog_read_published on public.blog_posts;
drop policy if exists microhub_blog_root_read on public.blog_posts;
drop policy if exists microhub_blog_root_insert on public.blog_posts;
drop policy if exists microhub_blog_root_update on public.blog_posts;
create policy microhub_blog_read_published on public.blog_posts for select to anon, authenticated
  using (is_published and not is_archived and published_at <= now());
create policy microhub_blog_root_read on public.blog_posts for select to authenticated
  using ((select public.is_microhub_super_root()));
create policy microhub_blog_root_insert on public.blog_posts for insert to authenticated
  with check ((select public.is_microhub_super_root()));
create policy microhub_blog_root_update on public.blog_posts for update to authenticated
  using ((select public.is_microhub_super_root())) with check ((select public.is_microhub_super_root()));

-- Bucket privado: las portadas se sirven por la API solo cuando la entrada está publicada.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('microrealidades-editorial','microrealidades-editorial',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists microhub_editorial_root_read on storage.objects;
drop policy if exists microhub_editorial_root_insert on storage.objects;
drop policy if exists microhub_editorial_root_update on storage.objects;
drop policy if exists microhub_editorial_root_delete on storage.objects;
create policy microhub_editorial_root_read on storage.objects for select to authenticated
  using (bucket_id = 'microrealidades-editorial' and (select public.is_microhub_super_root()));
create policy microhub_editorial_root_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'microrealidades-editorial' and (select public.is_microhub_super_root()));
create policy microhub_editorial_root_update on storage.objects for update to authenticated
  using (bucket_id = 'microrealidades-editorial' and (select public.is_microhub_super_root()))
  with check (bucket_id = 'microrealidades-editorial' and (select public.is_microhub_super_root()));
create policy microhub_editorial_root_delete on storage.objects for delete to authenticated
  using (bucket_id = 'microrealidades-editorial' and (select public.is_microhub_super_root()));

-- Evitar que una policy global de otro módulo abra este bucket por accidente.
drop policy if exists microhub_editorial_bucket_guard on storage.objects;
create policy microhub_editorial_bucket_guard on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'microrealidades-editorial' or (select public.is_microhub_super_root()))
  with check (bucket_id <> 'microrealidades-editorial' or (select public.is_microhub_super_root()));

notify pgrst, 'reload schema';


-- ORIGEN: 202611250001_micro_id.sql

create table if not exists public.micro_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check(length(display_name)<=120),
  bio text not null default '' check(length(bio)<=1500),
  is_active boolean not null default true,
  sessions_valid_after timestamptz,
  created_at timestamptz not null default now()
);
alter table public.micro_profiles add column if not exists sessions_valid_after timestamptz;
create table if not exists public.micro_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  device_label text not null default 'Navegador' check(length(device_label)<=160),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
create or replace function public.micro_create_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.micro_profiles(user_id,display_name)
  values(new.id,left(coalesce(new.raw_user_meta_data->>'display_name',''),120)) on conflict do nothing;
  return new;
end; $$;
drop trigger if exists micro_profile_on_signup on auth.users;
create trigger micro_profile_on_signup after insert on auth.users for each row execute function public.micro_create_profile();
insert into public.micro_profiles(user_id,display_name)
select id,left(coalesce(raw_user_meta_data->>'display_name',''),120) from auth.users on conflict do nothing;

create or replace function public.micro_identity_active() returns boolean
language sql stable security definer set search_path='' as $$
  -- Auth conserva la fecha precisa de creación de la sesión: evita depender de iat (segundos).
  select exists(select 1 from public.micro_profiles p join auth.sessions s on s.user_id=p.user_id
    where p.user_id=auth.uid() and p.is_active and s.id=nullif(auth.jwt()->>'session_id','')::uuid
      and (p.sessions_valid_after is null or s.created_at>p.sessions_valid_after))
    and not exists(select 1 from public.micro_sessions where id=nullif(auth.jwt()->>'session_id','')::uuid and user_id=auth.uid() and revoked_at is not null);
$$;
create or replace function public.micro_profile_update(p_name text,p_bio text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.micro_identity_active() then raise exception 'Sesión no disponible' using errcode='42501'; end if;
  if length(btrim(p_name)) not between 1 and 120 or length(p_bio)>1500 then raise exception 'Perfil inválido'; end if;
  update public.micro_profiles set display_name=btrim(p_name),bio=p_bio where user_id=auth.uid();
end; $$;
create or replace function public.micro_session_touch(p_device text default 'Navegador') returns jsonb
language plpgsql security definer set search_path='' as $$
declare sid uuid := nullif(auth.jwt()->>'session_id','')::uuid;
begin
  if not public.micro_identity_active() then raise exception 'Sesión revocada o cuenta suspendida' using errcode='42501'; end if;
  if sid is not null then
    insert into public.micro_sessions(id,user_id,device_label) values(sid,auth.uid(),left(p_device,160))
    on conflict(id) do update set last_seen_at=now(),
      device_label=case when excluded.device_label='Navegador' then micro_sessions.device_label else excluded.device_label end
      where micro_sessions.user_id=auth.uid();
    if not found then raise exception 'La sesión pertenece a otra identidad' using errcode='42501'; end if;
  end if;
  return jsonb_build_object('profile',(select to_jsonb(p) from public.micro_profiles p where user_id=auth.uid()),
    'sessions',coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('is_current',s.id=sid)) from public.micro_sessions s where user_id=auth.uid()),'[]'::jsonb));
end; $$;
create or replace function public.micro_session_revoke(p_session uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.micro_identity_active() then raise exception 'Sesión no disponible' using errcode='42501'; end if;
  update public.micro_sessions set revoked_at=now() where id=p_session and user_id=auth.uid();
  if not found then raise exception 'Sesión no encontrada'; end if;
end; $$;

create or replace function public.micro_sessions_revoke_all() returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.micro_identity_active() then raise exception 'Sesión no disponible' using errcode='42501'; end if;
  update public.micro_sessions set revoked_at=now() where user_id=auth.uid();
  update public.micro_profiles set sessions_valid_after=now() where user_id=auth.uid();
end; $$;
revoke all on function public.micro_sessions_revoke_all() from public;
grant execute on function public.micro_sessions_revoke_all() to authenticated;

create or replace function public.micro_session_revoke_current() returns void
language plpgsql security definer set search_path='' as $$
declare sid uuid := nullif(auth.jwt()->>'session_id','')::uuid;
begin
  if not public.micro_identity_active() then raise exception 'Sesión no disponible' using errcode='42501'; end if;
  if sid is null then raise exception 'Identificador de sesión requerido'; end if;
  insert into public.micro_sessions(id,user_id,revoked_at) values(sid,auth.uid(),now())
  on conflict(id) do update set revoked_at=now() where micro_sessions.user_id=auth.uid();
end; $$;
revoke all on function public.micro_session_revoke_current() from public;
grant execute on function public.micro_session_revoke_current() to authenticated;

alter table public.micro_profiles enable row level security;
alter table public.micro_sessions enable row level security;
revoke all on public.micro_profiles,public.micro_sessions from anon,authenticated;
grant select on public.micro_profiles,public.micro_sessions to authenticated;
grant all on public.micro_profiles,public.micro_sessions to service_role;
drop policy if exists micro_profile_self on public.micro_profiles;
create policy micro_profile_self on public.micro_profiles for select to authenticated using(user_id=auth.uid());
drop policy if exists micro_session_self on public.micro_sessions;
create policy micro_session_self on public.micro_sessions for select to authenticated using(user_id=auth.uid());
revoke all on function public.micro_create_profile(),public.micro_identity_active(),public.micro_profile_update(text,text),public.micro_session_touch(text),public.micro_session_revoke(uuid) from public;
grant execute on function public.micro_identity_active(),public.micro_profile_update(text,text),public.micro_session_touch(text),public.micro_session_revoke(uuid) to authenticated;
notify pgrst,'reload schema';


-- ORIGEN: 202611250002_ecosystem_organizations.sql

create table if not exists public.micro_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 1 and 160),
  slug text not null unique,
  status text not null default 'active' check(status in ('active','suspended')),
  legacy_owner_id uuid unique references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.micro_workspaces (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.micro_organizations(id),
  name text not null check(length(btrim(name)) between 1 and 160),
  is_active boolean not null default true,
  unique(id,organization_id)
);
create table if not exists public.micro_memberships (
  organization_id uuid not null references public.micro_organizations(id),
  user_id uuid not null references auth.users(id),
  role text not null check(role in ('member','professional','institution_admin')),
  is_active boolean not null default true,
  primary key(organization_id,user_id)
);
create table if not exists public.micro_workspace_memberships (
  workspace_id uuid not null references public.micro_workspaces(id),
  user_id uuid not null references auth.users(id),
  primary key(workspace_id,user_id)
);
create table if not exists public.micro_global_roles (
  user_id uuid not null references auth.users(id),
  role text not null check(role in ('author','editor')),
  is_active boolean not null default true,
  primary key(user_id,role)
);
create table if not exists public.micro_modules (
  id text primary key check(id ~ '^[a-z][a-z0-9_-]+$'),
  name text not null,
  description text not null,
  status text not null check(status in ('active','coming_soon','disabled')),
  route text not null unique check(route like '/microhub/%'),
  permission text not null unique,
  configuration jsonb not null default '{}'
);
insert into public.micro_modules(id,name,description,status,route,permission) values
  ('microtalento','Microtalento','Evaluaciones, baterías, aplicaciones y reportes.','active','/microhub/evaluaciones','microtalento.use'),
  ('psychometrics','Psicometría avanzada','Herramientas de evaluación para profesionales de la psicología.','coming_soon','/microhub/modulos/psychometrics','psychometrics.use'),
  ('swap','SWAP','Gestión y seguimiento de registros terapéuticos.','coming_soon','/microhub/modulos/swap','swap.use')
on conflict(id) do nothing;
create table if not exists public.micro_packages (
  id uuid primary key default gen_random_uuid(), name text not null, is_active boolean not null default true
);
create table if not exists public.micro_package_modules (
  package_id uuid not null references public.micro_packages(id),
  module_id text not null references public.micro_modules(id),
  configuration jsonb not null default '{}', primary key(package_id,module_id)
);
create table if not exists public.micro_payments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.micro_organizations(id),
  amount numeric(14,2) not null check(amount>0), currency text not null default 'MXN' check(length(currency)=3),
  reference text not null check(length(btrim(reference)) between 1 and 200),
  recorded_by uuid not null references auth.users(id), paid_at timestamptz not null default now(),
  unique(organization_id,reference), unique(id,organization_id)
);
create table if not exists public.micro_contracts (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.micro_organizations(id),
  package_id uuid references public.micro_packages(id), payment_id uuid,
  kind text not null default 'paid' check(kind in ('paid','trial','legacy')),
  status text not null default 'active' check(status in ('active','suspended')),
  starts_at timestamptz not null default now(), ends_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key(payment_id,organization_id) references public.micro_payments(id,organization_id),
  check(ends_at is null or ends_at>starts_at), check(kind<>'paid' or payment_id is not null)
);
create table if not exists public.micro_contract_modules (
  contract_id uuid not null references public.micro_contracts(id), module_id text not null references public.micro_modules(id),
  configuration jsonb not null default '{}', primary key(contract_id,module_id)
);
create table if not exists public.micro_invitations (
  id uuid primary key default gen_random_uuid(), email text not null,
  organization_id uuid references public.micro_organizations(id), workspace_id uuid,
  role text not null check(role in ('member','professional','institution_admin','author','editor')),
  token_hash text not null unique check(length(token_hash)=64),
  expires_at timestamptz not null, created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(), accepted_at timestamptz, accepted_by uuid references auth.users(id), revoked_at timestamptz,
  foreign key(workspace_id,organization_id) references public.micro_workspaces(id,organization_id),
  check((organization_id is null and role in ('author','editor') and workspace_id is null) or (organization_id is not null and role in ('member','professional','institution_admin')))
);
create table if not exists public.micro_admin_events (
  id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id),
  organization_id uuid references public.micro_organizations(id), action text not null,
  entity_id text, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create index if not exists micro_membership_user on public.micro_memberships(user_id);
create index if not exists micro_contract_access on public.micro_contracts(organization_id,status,starts_at,ends_at);
create index if not exists micro_audit_organization on public.micro_admin_events(organization_id,created_at desc);

create or replace function public.micro_is_root() returns boolean
language sql stable security definer set search_path='' as $$
  select public.micro_identity_active() and public.is_microhub_super_root();
$$;
create or replace function public.micro_is_org_admin(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.micro_identity_active() and exists(select 1 from public.micro_memberships m join public.micro_organizations o on o.id=m.organization_id
    where m.organization_id=p_org and m.user_id=auth.uid() and m.is_active and m.role='institution_admin' and o.status='active');
$$;
create or replace function public.micro_has_editorial(p_permission text) returns boolean
language sql stable security definer set search_path='' as $$
  select p_permission in ('write','publish') and public.micro_identity_active() and (public.micro_is_root() or exists(select 1 from public.micro_global_roles
    where user_id=auth.uid() and is_active and (role='editor' or (p_permission='write' and role='author'))));
$$;
create or replace function public.micro_has_module(p_org uuid,p_module text) returns boolean
language sql stable security definer set search_path='' as $$
  select public.micro_identity_active()
    and exists(select 1 from public.micro_organizations where id=p_org and status='active')
    and exists(select 1 from public.micro_memberships where organization_id=p_org and user_id=auth.uid() and is_active and role in ('professional','institution_admin'))
    and exists(select 1 from public.micro_modules where id=p_module and status='active')
    and exists(select 1 from public.micro_contracts c join public.micro_contract_modules cm on cm.contract_id=c.id
      where c.organization_id=p_org and cm.module_id=p_module and c.status='active' and c.starts_at<=now() and (c.ends_at is null or c.ends_at>now()));
$$;
create or replace function public.micro_can_workspace(p_workspace uuid,p_module text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.micro_workspaces w where w.id=p_workspace and w.is_active and public.micro_has_module(w.organization_id,p_module)
    and (public.micro_is_org_admin(w.organization_id) or exists(select 1 from public.micro_workspace_memberships where workspace_id=w.id and user_id=auth.uid())));
$$;
create or replace function public.micro_audit(p_action text,p_org uuid,p_entity text,p_details jsonb default '{}') returns void
language sql security definer set search_path='' as $$
  insert into public.micro_admin_events(actor_id,organization_id,action,entity_id,details) values(auth.uid(),p_org,p_action,p_entity,p_details);
$$;
create or replace function public.micro_context() returns jsonb
language plpgsql security definer set search_path='' as $$
declare identity_data jsonb;
begin
  identity_data := public.micro_session_touch();
  return identity_data || jsonb_build_object(
    'permissions',jsonb_build_object('superadmin',public.micro_is_root(),'author',public.micro_has_editorial('write'),'editor',public.micro_has_editorial('publish')),
    'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'status',o.status,'role',m.role))
      from public.micro_organizations o join public.micro_memberships m on m.organization_id=o.id where m.user_id=auth.uid() and m.is_active),'[]'),
    'workspaces',coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'name',w.name,'organization_id',w.organization_id,'is_active',w.is_active))
      from public.micro_workspaces w join public.micro_memberships m on m.organization_id=w.organization_id
      where m.user_id=auth.uid() and m.is_active and (m.role='institution_admin' or exists(select 1 from public.micro_workspace_memberships where workspace_id=w.id and user_id=auth.uid()))),'[]'),
    'modules',coalesce((select jsonb_agg(to_jsonb(md)) from public.micro_modules md),'[]'),
    'access',coalesce((select jsonb_agg(jsonb_build_object('workspace_id',w.id,'module_id',md.id,'allowed',public.micro_can_workspace(w.id,md.id)))
      from public.micro_workspaces w join public.micro_memberships m on m.organization_id=w.organization_id cross join public.micro_modules md
      where m.user_id=auth.uid() and m.is_active),'[]'));
end; $$;

-- Tablas de control: las escrituras solo se realizan mediante comandos autorizados.
do $$ declare name text; begin
  foreach name in array array['micro_organizations','micro_workspaces','micro_memberships','micro_workspace_memberships','micro_global_roles','micro_modules','micro_packages','micro_package_modules','micro_payments','micro_contracts','micro_contract_modules','micro_invitations','micro_admin_events'] loop
    execute format('alter table public.%I enable row level security',name);
    execute format('revoke all on public.%I from anon,authenticated',name);
    execute format('grant all on public.%I to service_role',name);
  end loop;
end; $$;
grant select on public.micro_organizations,public.micro_workspaces,public.micro_memberships,public.micro_modules to authenticated;
drop policy if exists micro_org_read on public.micro_organizations;
create policy micro_org_read on public.micro_organizations for select to authenticated using(public.micro_identity_active() and (public.micro_is_root() or exists(select 1 from public.micro_memberships where organization_id=id and user_id=auth.uid() and is_active)));

drop policy if exists micro_membership_read on public.micro_memberships;
create policy micro_membership_read on public.micro_memberships for select to authenticated using(public.micro_identity_active() and (user_id=auth.uid() or public.micro_is_root() or public.micro_is_org_admin(organization_id)));
drop policy if exists micro_workspace_read on public.micro_workspaces;
create policy micro_workspace_read on public.micro_workspaces for select to authenticated using(public.micro_identity_active() and (public.micro_is_root() or public.micro_is_org_admin(organization_id) or (exists(select 1 from public.micro_memberships where organization_id=micro_workspaces.organization_id and user_id=auth.uid() and is_active) and exists(select 1 from public.micro_workspace_memberships where workspace_id=id and user_id=auth.uid()))));
drop policy if exists micro_module_read on public.micro_modules;
create policy micro_module_read on public.micro_modules for select to authenticated using(public.micro_identity_active());

revoke all on function public.micro_is_root(),public.micro_is_org_admin(uuid),public.micro_has_editorial(text),public.micro_has_module(uuid,text),public.micro_can_workspace(uuid,text),public.micro_audit(text,uuid,text,jsonb),public.micro_context() from public;
grant execute on function public.micro_is_root(),public.micro_is_org_admin(uuid),public.micro_has_editorial(text),public.micro_has_module(uuid,text),public.micro_can_workspace(uuid,text),public.micro_context() to authenticated;
notify pgrst,'reload schema';


-- ORIGEN: 202611250003_micro_admin.sql

create unique index if not exists micro_contract_payment_once on public.micro_contracts(payment_id) where payment_id is not null;

create or replace function public.micro_admin_snapshot(p_org uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare root_access boolean := public.micro_is_root();
begin
  if not root_access and not public.micro_is_org_admin(p_org) then raise exception 'Administración no autorizada' using errcode='42501'; end if;
  return jsonb_build_object(
    'is_root',root_access,
    'organizations',coalesce((select jsonb_agg(to_jsonb(o)) from public.micro_organizations o where root_access or id=p_org),'[]'),
    'workspaces',coalesce((select jsonb_agg(to_jsonb(w)) from public.micro_workspaces w where root_access or organization_id=p_org),'[]'),
    'memberships',coalesce((select jsonb_agg(to_jsonb(m)) from public.micro_memberships m where root_access or organization_id=p_org),'[]'),
    'users',coalesce((select jsonb_agg(to_jsonb(u)) from (select p.user_id,p.display_name,p.is_active,a.email,
      coalesce((select jsonb_agg(r.role) from public.micro_global_roles r where r.user_id=p.user_id and r.is_active),'[]') as roles
      from public.micro_profiles p join auth.users a on a.id=p.user_id
      where root_access or exists(select 1 from public.micro_memberships m where m.user_id=p.user_id and m.organization_id=p_org)
      order by p.created_at desc limit 500)u),'[]'),
    'modules',coalesce((select jsonb_agg(to_jsonb(m)) from public.micro_modules m),'[]'),
    'packages',case when root_access then coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('modules',(select jsonb_agg(pm.module_id) from public.micro_package_modules pm where pm.package_id=p.id))) from public.micro_packages p),'[]') else '[]'::jsonb end,
    'contracts',case when root_access then coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object('modules',(select jsonb_agg(cm.module_id) from public.micro_contract_modules cm where cm.contract_id=c.id))) from public.micro_contracts c),'[]') else '[]'::jsonb end,
    'payments',case when root_access then coalesce((select jsonb_agg(to_jsonb(p)) from public.micro_payments p),'[]') else '[]'::jsonb end,
    'invitations',coalesce((select jsonb_agg(to_jsonb(i)-'token_hash') from public.micro_invitations i where root_access or organization_id=p_org),'[]'),
    'events',coalesce((select jsonb_agg(to_jsonb(e)) from(select * from public.micro_admin_events where root_access or organization_id=p_org order by created_at desc limit 100)e),'[]'));
end; $$;

create or replace function public.micro_admin_command(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  root_access boolean := public.micro_is_root();
  org uuid := nullif(p_data->>'organization_id','')::uuid;
  target uuid; entity uuid; workspace uuid;
  selected_role text := p_data->>'role';
  selected_email text := lower(btrim(p_data->>'email'));
  modules jsonb; selected_package uuid; payment uuid; contract uuid;
  current_role text; enabled boolean := coalesce((p_data->>'enabled')::boolean,true);
begin
  if not public.micro_identity_active() then raise exception 'Sesión no disponible' using errcode='42501'; end if;
  if p_action in ('organization.create','organization.update','package.save','contract.create','contract.update','contract.module','module.save','role.set','user.status') and not root_access then
    raise exception 'Requiere superadministración' using errcode='42501';
  end if;

  case p_action
  when 'organization.create' then
    insert into public.micro_organizations(name,slug) values(btrim(p_data->>'name'),'org-'||gen_random_uuid()) returning id into org;
    insert into public.micro_workspaces(organization_id,name) values(org,'Principal') returning id into workspace;
    entity := org;
  when 'organization.update' then
    update public.micro_organizations set status=p_data->>'status' where id=org returning id into entity;
  when 'workspace.create' then
    if not root_access and not public.micro_is_org_admin(org) then raise exception 'Institución no autorizada' using errcode='42501'; end if;
    insert into public.micro_workspaces(organization_id,name) values(org,btrim(p_data->>'name')) returning id into entity;
  when 'workspace.update' then
    select organization_id into org from public.micro_workspaces where id=(p_data->>'id')::uuid;
    if not root_access and not public.micro_is_org_admin(org) then raise exception 'Espacio no autorizado' using errcode='42501'; end if;
    update public.micro_workspaces set is_active=enabled where id=(p_data->>'id')::uuid returning id into entity;
  when 'membership.set' then
    if not root_access and not public.micro_is_org_admin(org) then raise exception 'Institución no autorizada' using errcode='42501'; end if;
    select id into target from auth.users where lower(email)=selected_email;
    if target is null then raise exception 'El usuario debe registrarse o recibir una invitación'; end if;
    if target=auth.uid() then raise exception 'Los permisos propios requieren otro administrador' using errcode='42501'; end if;
    select role into current_role from public.micro_memberships where organization_id=org and user_id=target;
    if selected_role not in ('member','professional','institution_admin') then raise exception 'Rol institucional inválido'; end if;
    if not root_access and (selected_role='institution_admin' or current_role='institution_admin') then raise exception 'Solo el propietario gestiona administradores institucionales' using errcode='42501'; end if;
    workspace := nullif(p_data->>'workspace_id','')::uuid;
    if workspace is not null and not exists(select 1 from public.micro_workspaces where id=workspace and organization_id=org) then raise exception 'Espacio de otra institución' using errcode='42501'; end if;
    if selected_role<>'institution_admin' and workspace is null then raise exception 'Selecciona un espacio de trabajo'; end if;
    insert into public.micro_memberships(organization_id,user_id,role,is_active) values(org,target,selected_role,enabled)
    on conflict(organization_id,user_id) do update set role=excluded.role,is_active=excluded.is_active;
    if workspace is not null then insert into public.micro_workspace_memberships values(workspace,target) on conflict do nothing; end if;
    if not enabled then update public.micro_invitations set revoked_at=now() where organization_id=org and email=selected_email and accepted_at is null; end if;
    entity := target;
  when 'role.set' then
    select id into target from auth.users where lower(email)=selected_email;
    if target is null or selected_role not in ('author','editor') then raise exception 'Usuario o rol editorial inválido'; end if;
    if target=auth.uid() then raise exception 'Los permisos propios requieren otro administrador' using errcode='42501'; end if;
    insert into public.micro_global_roles(user_id,role,is_active) values(target,selected_role,enabled)
    on conflict(user_id,role) do update set is_active=excluded.is_active;
    if not enabled then update public.micro_invitations set revoked_at=now() where organization_id is null and email=selected_email and role=selected_role and accepted_at is null; end if;
    entity := target;
  when 'user.status' then
    target := (p_data->>'user_id')::uuid;
    if target=auth.uid() then raise exception 'No puedes cambiar tu propia habilitación' using errcode='42501'; end if;
    update public.micro_profiles set is_active=enabled where user_id=target returning user_id into entity;
  when 'package.save' then
    modules := p_data->'modules';
    if jsonb_typeof(modules)<>'array' or jsonb_array_length(modules) not between 1 and 20 then raise exception 'Selecciona módulos válidos'; end if;
    if (select count(distinct m.id) from jsonb_array_elements_text(modules) x join public.micro_modules m on m.id=x.value) <> jsonb_array_length(modules) then raise exception 'Catálogo inválido o repetido'; end if;
    entity := coalesce(nullif(p_data->>'id','')::uuid,gen_random_uuid());
    insert into public.micro_packages(id,name,is_active) values(entity,btrim(p_data->>'name'),enabled)
    on conflict(id) do update set name=excluded.name,is_active=excluded.is_active;
    delete from public.micro_package_modules where package_id=entity;
    insert into public.micro_package_modules(package_id,module_id) select entity,value from jsonb_array_elements_text(modules);
  when 'contract.create' then
    if p_data->>'kind' not in ('paid','trial') then raise exception 'Tipo de servicio inválido'; end if;
    selected_package := nullif(p_data->>'package_id','')::uuid;
    if selected_package is not null then
      if not exists(select 1 from public.micro_packages where id=selected_package and is_active) then raise exception 'Paquete no disponible'; end if;
      select jsonb_agg(module_id) into modules from public.micro_package_modules where package_id=selected_package;
    else modules := p_data->'modules'; end if;
    if modules is null or jsonb_typeof(modules)<>'array' or jsonb_array_length(modules) not between 1 and 20 then raise exception 'El servicio necesita módulos'; end if;
    if (select count(distinct m.id) from jsonb_array_elements_text(modules)x join public.micro_modules m on m.id=x.value)<>jsonb_array_length(modules) then raise exception 'Módulos desconocidos o repetidos'; end if;
    if p_data->>'kind'='paid' then
      insert into public.micro_payments(organization_id,amount,currency,reference,recorded_by)
      values(org,(p_data->>'amount')::numeric,coalesce(p_data->>'currency','MXN'),p_data->>'reference',auth.uid())
      on conflict(organization_id,reference) do nothing returning id into payment;
      if payment is null then
        select id into payment from public.micro_payments where organization_id=org and reference=p_data->>'reference'
          and amount=(p_data->>'amount')::numeric and currency=coalesce(p_data->>'currency','MXN');
        if payment is null then raise exception 'La referencia ya corresponde a otro pago'; end if;
        select id into contract from public.micro_contracts where payment_id=payment;
        if contract is not null then return jsonb_build_object('id',contract,'already_recorded',true); end if;
      end if;
    end if;
    insert into public.micro_contracts(organization_id,package_id,payment_id,kind,starts_at,ends_at)
    values(org,selected_package,payment,p_data->>'kind',coalesce(nullif(p_data->>'starts_at','')::timestamptz,now()),nullif(p_data->>'ends_at','')::timestamptz)
    returning id into entity;
    insert into public.micro_contract_modules(contract_id,module_id,configuration)
    select entity,x.value,coalesce(pm.configuration,'{}') from jsonb_array_elements_text(modules)x
      left join public.micro_package_modules pm on pm.package_id=selected_package and pm.module_id=x.value;
  when 'contract.update' then
    update public.micro_contracts set status=p_data->>'status',ends_at=case when p_data ? 'ends_at' then nullif(p_data->>'ends_at','')::timestamptz else ends_at end
      where id=(p_data->>'id')::uuid returning id,organization_id into entity,org;
  when 'contract.module' then
    select organization_id into org from public.micro_contracts where id=(p_data->>'id')::uuid;
    if org is null then raise exception 'Servicio no encontrado'; end if;
    if enabled then
      insert into public.micro_contract_modules(contract_id,module_id,configuration) values((p_data->>'id')::uuid,p_data->>'module_id',coalesce(p_data->'configuration','{}'))
      on conflict(contract_id,module_id) do update set configuration=excluded.configuration;
    else delete from public.micro_contract_modules where contract_id=(p_data->>'id')::uuid and module_id=p_data->>'module_id'; end if;
    entity := (p_data->>'id')::uuid;
  when 'module.save' then
    insert into public.micro_modules(id,name,description,status,route,permission,configuration)
    values(p_data->>'id',p_data->>'name',p_data->>'description',p_data->>'status','/microhub/modulos/'||(p_data->>'id'),(p_data->>'id')||'.use',coalesce(p_data->'configuration','{}'))
    on conflict(id) do update set name=excluded.name,description=excluded.description,status=excluded.status,configuration=excluded.configuration;
  when 'invitation.create' then
    if org is null then
      if not root_access or selected_role not in ('author','editor') then raise exception 'Invitación editorial no autorizada' using errcode='42501'; end if;
    else
      if not root_access and not public.micro_is_org_admin(org) then raise exception 'Institución no autorizada' using errcode='42501'; end if;
      if selected_role not in ('member','professional','institution_admin') or (not root_access and selected_role='institution_admin') then raise exception 'Rol de invitación no autorizado' using errcode='42501'; end if;
    end if;
    if selected_email !~ '^[^ @]+@[^ @]+\.[^ @]+$' or selected_email=(select lower(email) from auth.users where id=auth.uid()) then raise exception 'Correo de invitación inválido'; end if;
    if p_data->>'token_hash' !~ '^[a-f0-9]{64}$' or (p_data->>'expires_at')::timestamptz<=now() or (p_data->>'expires_at')::timestamptz>now()+interval '14 days' then raise exception 'Enlace de invitación inválido'; end if;
    workspace := nullif(p_data->>'workspace_id','')::uuid;
    if org is not null and selected_role<>'institution_admin' and workspace is null then raise exception 'Selecciona un espacio para la invitación'; end if;
    insert into public.micro_invitations(email,organization_id,workspace_id,role,token_hash,expires_at,created_by)
    values(selected_email,org,workspace,selected_role,p_data->>'token_hash',(p_data->>'expires_at')::timestamptz,auth.uid()) returning id into entity;
  when 'invitation.revoke' then
    select organization_id into org from public.micro_invitations where id=(p_data->>'id')::uuid;
    if not root_access and not public.micro_is_org_admin(org) then raise exception 'Invitación no autorizada' using errcode='42501'; end if;
    update public.micro_invitations set revoked_at=now() where id=(p_data->>'id')::uuid and accepted_at is null returning id into entity;
  else raise exception 'Acción administrativa desconocida';
  end case;
  if p_action<>'module.save' and entity is null then raise exception 'Registro no encontrado'; end if;
  perform public.micro_audit(p_action,org,coalesce(entity::text,p_data->>'id'),p_data-'token_hash');
  return jsonb_build_object('id',entity,'organization_id',org,'workspace_id',workspace);
end; $$;

create or replace function public.micro_accept_invitation(p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare invitation public.micro_invitations; accepted_email text;
begin
  if not public.micro_identity_active() then raise exception 'Inicia sesión' using errcode='42501'; end if;
  select lower(email) into accepted_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
  select * into invitation from public.micro_invitations where token_hash=p_hash for update;
  if invitation.id is null or invitation.email is distinct from accepted_email or invitation.revoked_at is not null or invitation.accepted_at is not null or invitation.expires_at<=now() then
    raise exception 'Invitación no disponible para esta cuenta' using errcode='42501';
  end if;
  if not exists(select 1 from public.micro_profiles where user_id=invitation.created_by and is_active) then raise exception 'La invitación requiere renovación'; end if;
  if invitation.organization_id is not null then
    if not exists(select 1 from public.micro_organizations where id=invitation.organization_id and status='active') then raise exception 'La institución está suspendida'; end if;
    if not exists(select 1 from public.microhub_admins where user_id=invitation.created_by and is_active and is_super_root)
       and not exists(select 1 from public.micro_memberships where organization_id=invitation.organization_id and user_id=invitation.created_by and is_active and role='institution_admin') then raise exception 'La invitación requiere renovación'; end if;
    insert into public.micro_memberships(organization_id,user_id,role) values(invitation.organization_id,auth.uid(),invitation.role)
    on conflict(organization_id,user_id) do update set role=case when micro_memberships.role='institution_admin' then micro_memberships.role else excluded.role end,is_active=true;
    if invitation.workspace_id is not null then insert into public.micro_workspace_memberships values(invitation.workspace_id,auth.uid()) on conflict do nothing; end if;
  else
    if not exists(select 1 from public.microhub_admins where user_id=invitation.created_by and is_active and is_super_root) then raise exception 'La invitación requiere renovación'; end if;
    insert into public.micro_global_roles(user_id,role) values(auth.uid(),invitation.role)
    on conflict(user_id,role) do update set is_active=true;
  end if;
  update public.micro_invitations set accepted_at=now(),accepted_by=auth.uid() where id=invitation.id;
  perform public.micro_audit('invitation.accepted',invitation.organization_id,invitation.id::text);
  return jsonb_build_object('organization_id',invitation.organization_id,'role',invitation.role);
end; $$;

revoke all on function public.micro_admin_snapshot(uuid),public.micro_admin_command(text,jsonb),public.micro_accept_invitation(text) from public;
grant execute on function public.micro_admin_snapshot(uuid),public.micro_admin_command(text,jsonb),public.micro_accept_invitation(text) to authenticated;
grant select on public.micro_workspace_memberships to authenticated;
drop policy if exists micro_workspace_member_read on public.micro_workspace_memberships;
create policy micro_workspace_member_read on public.micro_workspace_memberships for select to authenticated using(user_id=auth.uid() and public.micro_identity_active());
notify pgrst,'reload schema';


-- ORIGEN: 202611250004_microtalento_institutions.sql

alter table public.baterias add column if not exists organization_id uuid references public.micro_organizations(id);
alter table public.baterias add column if not exists workspace_id uuid references public.micro_workspaces(id);
alter table public.sesiones_evaluacion add column if not exists organization_id uuid references public.micro_organizations(id);
alter table public.sesiones_evaluacion add column if not exists workspace_id uuid references public.micro_workspaces(id);
-- Conservar enlaces antiguos. Solo las aplicaciones nuevas reciben un secreto adicional.
alter table public.sesiones_evaluacion add column if not exists access_token uuid;
alter table public.sesiones_evaluacion alter column access_token set default gen_random_uuid();

create table if not exists public.micro_migration_markers(id text primary key,completed_at timestamptz not null default now());
revoke all on public.micro_migration_markers from anon,authenticated;
grant all on public.micro_migration_markers to service_role;
create sequence if not exists public.micro_evaluation_code_sequence;
revoke all on sequence public.micro_evaluation_code_sequence from public,anon,authenticated;

do $$
declare recruiter record; org uuid; space uuid; contract uuid; highest bigint;
begin
  if exists(select 1 from public.sesiones_evaluacion s join public.baterias b on b.id=s.bateria_id where s.reclutador_id<>b.reclutador_id) then
    raise exception 'Revisar aplicaciones históricas cuyo propietario difiere del de su batería antes de migrar';
  end if;
  if not exists(select 1 from public.micro_migration_markers where id='microtalento-personal-continuity') then
    for recruiter in select r.* from public.reclutadores r where exists(select 1 from public.baterias b where b.reclutador_id=r.id) loop
      insert into public.micro_organizations(name,slug,legacy_owner_id) values('Espacio personal · '||left(recruiter.nombre,110),'legacy-'||recruiter.id,recruiter.id) returning id into org;
      insert into public.micro_workspaces(organization_id,name) values(org,'Microtalento histórico') returning id into space;
      insert into public.micro_memberships(organization_id,user_id,role) values(org,recruiter.id,'professional');
      insert into public.micro_workspace_memberships values(space,recruiter.id);
      insert into public.micro_contracts(organization_id,kind) values(org,'legacy') returning id into contract;
      insert into public.micro_contract_modules(contract_id,module_id) values(contract,'microtalento');
      update public.baterias set organization_id=org,workspace_id=space where reclutador_id=recruiter.id;
      insert into public.micro_admin_events(organization_id,action,entity_id,details) values(org,'migration.legacy_continuity',recruiter.id::text,'{"source":"existing_microtalento_data"}');
    end loop;
    update public.sesiones_evaluacion s set organization_id=b.organization_id,workspace_id=b.workspace_id from public.baterias b where b.id=s.bateria_id;
    select greatest(coalesce(max(substring(codigo from '^IB-([0-9]+)$')::bigint),0),0) into highest from public.sesiones_evaluacion;
    select greatest(highest,coalesce(max(substring(coalesce(x->>'asignacion_id',x->>'assignmentId') from '^IB-([0-9]+)$')::bigint),0)) into highest
      from public.baterias b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.pruebas)='array' then b.pruebas else '[]'::jsonb end)x;
    perform setval('public.micro_evaluation_code_sequence',highest+1,false);
    insert into public.micro_migration_markers(id) values('microtalento-personal-continuity');
  end if;
end; $$;
alter table public.baterias alter column organization_id set not null;
alter table public.baterias alter column workspace_id set not null;
alter table public.sesiones_evaluacion alter column organization_id set not null;
alter table public.sesiones_evaluacion alter column workspace_id set not null;
do $$ begin
  if not exists(select 1 from pg_constraint where conname='micro_battery_scope') then
    alter table public.baterias add constraint micro_battery_scope unique(id,organization_id,workspace_id,reclutador_id);
    alter table public.baterias add constraint micro_battery_workspace foreign key(workspace_id,organization_id) references public.micro_workspaces(id,organization_id);
    alter table public.sesiones_evaluacion add constraint micro_session_scope foreign key(bateria_id,organization_id,workspace_id,reclutador_id) references public.baterias(id,organization_id,workspace_id,reclutador_id);
  end if;
end; $$;
create or replace function public.micro_lock_talent_scope() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.organization_id is not null and (old.organization_id is distinct from new.organization_id or old.workspace_id is distinct from new.workspace_id or old.reclutador_id is distinct from new.reclutador_id) then
    raise exception 'El ámbito y propietario de un registro histórico son inmutables' using errcode='42501';
  end if;
  return new;
end; $$;
drop trigger if exists micro_battery_scope_lock on public.baterias;
create trigger micro_battery_scope_lock before update on public.baterias for each row execute function public.micro_lock_talent_scope();
drop trigger if exists micro_session_scope_lock on public.sesiones_evaluacion;
create trigger micro_session_scope_lock before update on public.sesiones_evaluacion for each row execute function public.micro_lock_talent_scope();
revoke all on function public.micro_lock_talent_scope() from public;
create index if not exists micro_battery_workspace_idx on public.baterias(workspace_id,reclutador_id);
create index if not exists micro_session_workspace_idx on public.sesiones_evaluacion(workspace_id,reclutador_id);

create or replace function public.micro_service_active(p_org uuid,p_module text,p_workspace uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.micro_workspaces where id=p_workspace and organization_id=p_org and is_active)
    and exists(select 1 from public.micro_organizations where id=p_org and status='active')
    and exists(select 1 from public.micro_modules where id=p_module and status='active')
    and exists(select 1 from public.micro_contracts c join public.micro_contract_modules cm on cm.contract_id=c.id
      where c.organization_id=p_org and cm.module_id=p_module and c.status='active' and c.starts_at<=now() and (c.ends_at is null or c.ends_at>now()));
$$;
create or replace function public.micro_next_evaluation_code(p_workspace uuid) returns text
language plpgsql security definer set search_path='' as $$
declare code_number bigint;
begin
  if not public.micro_can_workspace(p_workspace,'microtalento') then raise exception 'Módulo no habilitado' using errcode='42501'; end if;
  code_number := nextval('public.micro_evaluation_code_sequence');
  return 'IB-'||case when code_number<10000 then lpad(code_number::text,4,'0') else code_number::text end;
end; $$;
revoke all on function public.micro_next_evaluation_code(uuid),public.micro_service_active(uuid,text,uuid) from public;
grant execute on function public.micro_next_evaluation_code(uuid) to authenticated;
grant execute on function public.micro_service_active(uuid,text,uuid) to service_role;

-- Las políticas históricas de propiedad siguen vigentes y se acotan al espacio habilitado.
drop policy if exists micro_battery_scope_guard on public.baterias;
create policy micro_battery_scope_guard on public.baterias as restrictive for all to authenticated
  using(public.micro_can_workspace(workspace_id,'microtalento')) with check(public.micro_can_workspace(workspace_id,'microtalento'));
drop policy if exists micro_session_scope_guard on public.sesiones_evaluacion;
create policy micro_session_scope_guard on public.sesiones_evaluacion as restrictive for all to authenticated
  using(public.micro_can_workspace(workspace_id,'microtalento')) with check(public.micro_can_workspace(workspace_id,'microtalento'));
drop policy if exists micro_event_scope_guard on public.eventos_seguridad;
create policy micro_event_scope_guard on public.eventos_seguridad as restrictive for all to authenticated
  using(exists(select 1 from public.sesiones_evaluacion s where s.id=sesion_id and public.micro_can_workspace(s.workspace_id,'microtalento')))
  with check(false);
drop policy if exists micro_recruiter_self_guard on public.reclutadores;
create policy micro_recruiter_self_guard on public.reclutadores as restrictive for all to authenticated
  using(id=auth.uid() and public.micro_identity_active()) with check(id=auth.uid() and public.micro_identity_active());
drop policy if exists sesiones_owner_insert on public.sesiones_evaluacion;
create policy sesiones_owner_insert on public.sesiones_evaluacion for insert to authenticated
  with check(reclutador_id=auth.uid() and estado='creado' and respuestas is null and resultados is null and pdf_path is null);
grant select,insert,update,delete on public.baterias to authenticated;
grant select,insert on public.sesiones_evaluacion to authenticated;
grant select on public.eventos_seguridad to authenticated;
grant select,insert,update on public.reclutadores to authenticated;
grant all on public.reclutadores,public.baterias,public.sesiones_evaluacion,public.eventos_seguridad to service_role;

create or replace function public.micro_can_read_pdf(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select public.micro_identity_active() and exists(select 1 from public.sesiones_evaluacion s
    where s.pdf_path='evaluaciones-pdf/'||p_name and s.reclutador_id=auth.uid() and public.micro_can_workspace(s.workspace_id,'microtalento'));
$$;
revoke all on function public.micro_can_read_pdf(text) from public;
grant execute on function public.micro_can_read_pdf(text) to anon,authenticated;
drop policy if exists micro_pdf_read on storage.objects;
create policy micro_pdf_read on storage.objects for select to authenticated using(bucket_id='evaluaciones-pdf' and public.micro_can_read_pdf(name));
drop policy if exists micro_pdf_read_guard on storage.objects;
create policy micro_pdf_read_guard on storage.objects as restrictive for select to anon,authenticated using(bucket_id<>'evaluaciones-pdf' or public.micro_can_read_pdf(name));
drop policy if exists micro_pdf_insert_guard on storage.objects;
create policy micro_pdf_insert_guard on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id<>'evaluaciones-pdf');
drop policy if exists micro_pdf_update_guard on storage.objects;
create policy micro_pdf_update_guard on storage.objects as restrictive for update to anon,authenticated using(bucket_id<>'evaluaciones-pdf') with check(bucket_id<>'evaluaciones-pdf');
drop policy if exists micro_pdf_delete_guard on storage.objects;
create policy micro_pdf_delete_guard on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'evaluaciones-pdf');
notify pgrst,'reload schema';


-- ORIGEN: 202611250005_editorial_workflow.sql

do $$ begin
  if exists(select 1 from public.blog_posts where slug in ('gestor','autores')) then
    raise exception 'Hay artículos con rutas reservadas (gestor/autores). Revisar sus rutas y enlaces antes de instalar el gestor editorial';
  end if;
end; $$;
alter table public.blog_posts add column if not exists author_user_id uuid references auth.users(id);
alter table public.blog_posts add column if not exists review_status text not null default 'draft' check(review_status in ('draft','review','published','withdrawn'));
alter table public.blog_posts add column if not exists featured boolean not null default false;
update public.blog_posts set author_user_id=created_by where author_user_id is null and created_by is not null;
update public.blog_posts set review_status='published' where is_published and review_status<>'published';
alter table public.blog_posts alter column author_user_id set default auth.uid();
alter table public.blog_posts alter column created_by set default auth.uid();
do $$ begin
  if not exists(select 1 from pg_constraint where conname='micro_editorial_state') then
    alter table public.blog_posts add constraint micro_editorial_state check(is_published=(review_status='published'));
  end if;
end; $$;

create or replace function public.micro_protect_editorial() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null then
    if not public.micro_has_editorial('write') then raise exception 'Permiso editorial requerido' using errcode='42501'; end if;
    if tg_op='INSERT' and (new.author_user_id is distinct from auth.uid() or new.created_by is distinct from auth.uid()) then raise exception 'Autoría inválida' using errcode='42501'; end if;
    if tg_op='UPDATE' and (old.author_user_id is distinct from new.author_user_id or old.created_by is distinct from new.created_by) then raise exception 'La propiedad editorial es inmutable' using errcode='42501'; end if;
    if not public.micro_has_editorial('publish') then
      if new.author_user_id is distinct from auth.uid() or new.is_published or new.featured then raise exception 'Requiere revisión de un editor' using errcode='42501'; end if;
      if tg_op='UPDATE' and old.is_published then raise exception 'Solo un editor modifica entradas publicadas' using errcode='42501'; end if;
    end if;
  end if;
  perform public.micro_audit('editorial.'||lower(tg_op),null,new.id::text,jsonb_build_object('status',new.review_status));
  return new;
end; $$;
drop trigger if exists micro_editorial_permissions on public.blog_posts;
create trigger micro_editorial_permissions before insert or update on public.blog_posts for each row execute function public.micro_protect_editorial();
revoke all on function public.micro_protect_editorial() from public;

drop policy if exists microhub_blog_root_read on public.blog_posts;
drop policy if exists microhub_blog_root_insert on public.blog_posts;
drop policy if exists microhub_blog_root_update on public.blog_posts;
drop policy if exists micro_editorial_read on public.blog_posts;
drop policy if exists micro_editorial_insert on public.blog_posts;
drop policy if exists micro_editorial_update on public.blog_posts;
create policy micro_editorial_read on public.blog_posts for select to authenticated using(public.micro_has_editorial('write') and (author_user_id=auth.uid() or public.micro_has_editorial('publish')));
create policy micro_editorial_insert on public.blog_posts for insert to authenticated with check(public.micro_has_editorial('write') and author_user_id=auth.uid() and created_by=auth.uid());
create policy micro_editorial_update on public.blog_posts for update to authenticated using(public.micro_has_editorial('write') and ((author_user_id=auth.uid() and not is_published) or public.micro_has_editorial('publish')))
  with check(public.micro_has_editorial('write') and (author_user_id=auth.uid() or public.micro_has_editorial('publish')));
grant select on public.blog_posts to authenticated;
grant select(author_user_id,review_status,featured) on public.blog_posts to anon;

create or replace view public.micro_author_profiles with(security_barrier=true) as
  select p.user_id,coalesce(nullif(p.display_name,''),'Microrealidades') as display_name,p.bio
  from public.micro_profiles p where exists(select 1 from public.micro_global_roles r where r.user_id=p.user_id and r.is_active)
    or exists(select 1 from public.blog_posts b where b.author_user_id=p.user_id and b.is_published and not b.is_archived and b.published_at<=now());
grant select on public.micro_author_profiles to anon,authenticated;

-- La API comprueba el permiso antes de servir portadas privadas. RLS permite cargar imágenes al autor o editor.
drop policy if exists microhub_editorial_root_read on storage.objects;
drop policy if exists microhub_editorial_root_insert on storage.objects;
drop policy if exists microhub_editorial_root_update on storage.objects;
drop policy if exists microhub_editorial_root_delete on storage.objects;
drop policy if exists microhub_editorial_bucket_guard on storage.objects;
drop policy if exists micro_editorial_images_read on storage.objects;
drop policy if exists micro_editorial_images_insert on storage.objects;
drop policy if exists micro_editorial_images_guard on storage.objects;
create policy micro_editorial_images_read on storage.objects for select to authenticated
  using(bucket_id='microrealidades-editorial' and public.micro_has_editorial('write') and (public.micro_has_editorial('publish') or owner_id=auth.uid()::text));
create policy micro_editorial_images_insert on storage.objects for insert to authenticated
  with check(bucket_id='microrealidades-editorial' and public.micro_has_editorial('write') and owner_id=auth.uid()::text);
create policy micro_editorial_images_guard on storage.objects as restrictive for all to authenticated
  using(bucket_id<>'microrealidades-editorial' or (public.micro_has_editorial('write') and (public.micro_has_editorial('publish') or owner_id=auth.uid()::text)))
  with check(bucket_id<>'microrealidades-editorial' or (public.micro_has_editorial('write') and owner_id=auth.uid()::text));
drop policy if exists micro_editorial_images_anon_guard on storage.objects;
create policy micro_editorial_images_anon_guard on storage.objects as restrictive for all to anon using(bucket_id<>'microrealidades-editorial') with check(bucket_id<>'microrealidades-editorial');
notify pgrst,'reload schema';


-- ORIGEN: 202611280001_publications_archive.sql
-- Extensión aditiva para el formato editorial de Microrealidades. No modifica Microtalento.

alter table public.blog_posts add column if not exists categories text[] not null default '{}';
alter table public.blog_posts add column if not exists body_format text not null default 'text' check(body_format in ('text','html'));
alter table public.blog_posts add column if not exists cover_image_url text check(cover_image_url is null or (length(cover_image_url)<=2000 and cover_image_url ~ '^https://[^[:space:]]+$'));
alter table public.blog_posts add column if not exists import_key text unique;
-- Límites amplios para artículos extensos; la instalación no crea publicaciones.
alter table public.blog_posts drop constraint if exists blog_posts_slug_check;
alter table public.blog_posts add constraint blog_posts_slug_check check(length(slug) between 1 and 240 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
alter table public.blog_posts drop constraint if exists blog_posts_excerpt_check;
alter table public.blog_posts add constraint blog_posts_excerpt_check check(length(btrim(excerpt)) between 1 and 600);
alter table public.blog_posts drop constraint if exists blog_posts_body_check;
alter table public.blog_posts add constraint blog_posts_body_check check(length(btrim(body)) between 1 and 200000);
update public.blog_posts set categories=array[category] where cardinality(categories)=0;
grant select(categories,body_format,cover_image_url) on public.blog_posts to anon;
-- Los permisos editoriales y el aislamiento existentes siguen aplicándose a las columnas nuevas.
notify pgrst,'reload schema';


-- ORIGEN: 202612110001_ecosystem_explicit_rls.sql
-- RLS explícito para cada tabla del núcleo, incluida la bitácora interna de migración.
-- No elimina datos ni cambia las políticas funcionales existentes.

alter table public.reclutadores enable row level security;
alter table public.baterias enable row level security;
alter table public.sesiones_evaluacion enable row level security;
alter table public.eventos_seguridad enable row level security;
alter table public.microhub_admins enable row level security;
alter table public.micro_profiles enable row level security;
alter table public.micro_sessions enable row level security;
alter table public.micro_organizations enable row level security;
alter table public.micro_workspaces enable row level security;
alter table public.micro_memberships enable row level security;
alter table public.micro_workspace_memberships enable row level security;
alter table public.micro_global_roles enable row level security;
alter table public.micro_modules enable row level security;
alter table public.micro_packages enable row level security;
alter table public.micro_package_modules enable row level security;
alter table public.micro_contracts enable row level security;
alter table public.micro_contract_modules enable row level security;
alter table public.micro_payments enable row level security;
alter table public.micro_invitations enable row level security;
alter table public.micro_admin_events enable row level security;
alter table public.blog_posts enable row level security;
alter table public.micro_migration_markers enable row level security;
-- Sin acceso directo desde clientes, incluso si hubiera grants heredados de PUBLIC.
revoke all on public.micro_migration_markers from public,anon,authenticated;
grant all on public.micro_migration_markers to service_role;
notify pgrst,'reload schema';


-- ORIGEN: 202612110002_microtalento_delegated_history.sql
-- Acceso explícito al histórico: conserva la titularidad original y las respuestas.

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


-- Comprobar antes del COMMIT que las tablas del paquete tienen RLS activo.
do $rls_check$
declare missing text;
begin
 select string_agg(e.nombre,', ') into missing
 from (values ('reclutadores'),
('baterias'),
('sesiones_evaluacion'),
('eventos_seguridad'),
('microhub_admins'),
('micro_profiles'),
('micro_sessions'),
('micro_organizations'),
('micro_workspaces'),
('micro_memberships'),
('micro_workspace_memberships'),
('micro_global_roles'),
('micro_modules'),
('micro_packages'),
('micro_package_modules'),
('micro_contracts'),
('micro_contract_modules'),
('micro_payments'),
('micro_invitations'),
('micro_admin_events'),
('blog_posts'),
('micro_migration_markers'),
('micro_talent_delegations')) e(nombre)
 left join pg_class c on c.oid=to_regclass('public.'||e.nombre)
 where c.oid is null or not c.relrowsecurity;
 if missing is not null then raise exception 'Falta RLS en: %',missing; end if;
end; $rls_check$;
-- Nunca exponer PDFs ni portadas por una URL pública de Storage.
update storage.buckets set public=false where id in ('evaluation-reports','evaluaciones-pdf','microrealidades-editorial');
notify pgrst,'reload schema';
commit;
