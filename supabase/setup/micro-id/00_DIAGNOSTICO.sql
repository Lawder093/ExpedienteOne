-- SOLO LECTURA. No crea ni modifica tablas, usuarios ni permisos.
-- Guardar resultados y Messages/Notices antes de ejecutar 01.
select current_database() as base,current_user as ejecutor,now() as fecha;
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
