-- SOLO LECTURA: no devuelve identidades de candidatos, respuestas ni resultados.
select u.email,a.is_super_root,a.is_active from public.microhub_admins a join auth.users u on u.id=a.user_id where a.is_super_root and a.is_active;
select o.name,m.role,m.is_active,w.name as espacio from public.micro_memberships m
 join public.micro_organizations o on o.id=m.organization_id
 join public.micro_workspace_memberships wm on wm.user_id=m.user_id
 join public.micro_workspaces w on w.id=wm.workspace_id and w.organization_id=o.id
 where m.user_id='UUID_CUENTA_ACTUAL';
select count(*) as baterias_historicas from public.baterias where reclutador_id='UUID_PROPIETARIO_ANTERIOR';
select count(*) as aplicaciones_historicas,count(*)filter(where estado='completado') as completadas,
 count(*)filter(where pdf_path is not null) as referencias_pdf from public.sesiones_evaluacion where reclutador_id='UUID_PROPIETARIO_ANTERIOR';
-- Al preparar esta entrega había 7 baterías, 30 aplicaciones y 4 completadas con PDF.
select count(*) as delegaciones_activas from public.micro_talent_delegations where grantee_id='UUID_CUENTA_ACTUAL' and is_active;
select relrowsecurity as rls_activo from pg_class where oid='public.micro_talent_delegations'::regclass;
-- La tabla interna no concede SELECT a anon/authenticated; el acceso se aplica mediante RLS de evaluaciones.
