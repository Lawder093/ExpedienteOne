-- SOLO LECTURA. Ejecutar después de 01 (y nuevamente después de 02).
-- Las tablas deben existir con RLS=true; funciones=true; 3 buckets privados.
select e.nombre as tabla, to_regclass('public.'||e.nombre) is not null as existe,
 coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.'||e.nombre)),false) as rls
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
('micro_talent_delegations')) e(nombre) order by e.nombre;
select e.firma, to_regprocedure('public.'||e.firma) is not null as existe
from (values ('micro_session_touch(text)'),
('micro_profile_update(text,text)'),
('micro_session_revoke(uuid)'),
('micro_sessions_revoke_all()'),
('micro_session_revoke_current()'),
('micro_context()'),
('micro_admin_snapshot(uuid)'),
('micro_admin_command(text,jsonb)'),
('micro_accept_invitation(text)'),
('micro_next_evaluation_code(uuid)'),
('micro_service_active(uuid,text,uuid)')) e(firma) order by e.firma;
select id,public from storage.buckets where id in ('evaluation-reports','evaluaciones-pdf','microrealidades-editorial') order by id;
select exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='micro_profile_on_signup' and not tgisinternal and tgenabled<>'D') as trigger_perfil_activo;
do $counts$
declare t text; n bigint;
begin
 foreach t in array array['reclutadores','baterias','sesiones_evaluacion','blog_posts','micro_profiles','micro_organizations'] loop
  if to_regclass('public.'||t) is not null then
   execute format('select count(*) from public.%I',t) into n;
   raise notice '%: % registros',t,n;
  else raise notice '%: pendiente de instalar',t; end if;
 end loop;
 if to_regclass('public.baterias') is not null and to_regclass('public.sesiones_evaluacion') is not null then
  execute 'select count(*) from public.sesiones_evaluacion s join public.baterias b on b.id=s.bateria_id where s.reclutador_id<>b.reclutador_id' into n;
  raise notice 'Propietarios inconsistentes (debe ser 0): %',n;
 end if;
 if to_regclass('public.blog_posts') is not null then
  execute $$select count(*) from public.blog_posts where slug in ('gestor','autores')$$ into n;
  raise notice 'Artículos con ruta reservada (debe ser 0): %',n;
 end if;
end; $counts$;

select count(*) as usuarios_auth,
 (select count(*) from public.micro_profiles) as perfiles,
 (select count(*) from auth.users u left join public.micro_profiles p on p.user_id=u.id where p.user_id is null) as usuarios_sin_perfil
from auth.users;
-- usuarios_sin_perfil debe ser 0.
select u.email,a.is_super_root,a.is_active,u.email_confirmed_at is not null as correo_confirmado
from public.microhub_admins a join auth.users u on u.id=a.user_id where a.is_super_root and a.is_active;
-- Tras 02 debe aparecer solamente tu cuenta. Este resultado contiene tu correo: no publicarlo.
select count(*) as aplicaciones_sin_ambito from public.sesiones_evaluacion where organization_id is null or workspace_id is null;
select count(*) as baterias_sin_ambito from public.baterias where organization_id is null or workspace_id is null;
-- Ambos deben ser 0. Las aplicaciones históricas conservan código, respuestas, resultados y PDF.
select id,name,status from public.micro_modules order by id;
-- microtalento=active. SWAP y psicometría siguen pendientes.
select exists(select 1 from public.micro_migration_markers where id='microtalento-personal-continuity') as continuidad_historica;
select has_table_privilege('anon','public.micro_migration_markers','SELECT') as anon_lee_control,
 has_table_privilege('authenticated','public.micro_migration_markers','SELECT') as usuario_lee_control;
-- Ambos deben ser false: control interno, sin acceso directo de clientes.
-- El servicio de las cuentas nuevas se habilita en MicroAdmin; no se concede por registrarse.
