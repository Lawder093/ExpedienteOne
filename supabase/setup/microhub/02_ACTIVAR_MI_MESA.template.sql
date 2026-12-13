-- MICROREALIDADES · Habilitación explícita del propietario y su histórico.
-- Ejecutar DESPUÉS de 01_PREPARAR_HISTORICO.sql, desde SQL Editor.
-- Esta operación amplía permisos: revisar las dos cuentas y el ámbito antes de ejecutar.
-- No cambia el propietario de baterías/aplicaciones ni toca respuestas, resultados o PDFs.
begin;
do $setup$
declare
 correo_propietario text := 'TU_CORREO_AQUI';
 id_esperado uuid := null;
 propietario_anterior uuid := null;
 institucion_anterior uuid := null;
 usuario uuid; espacio record;
begin
 if correo_propietario='TU_CORREO_AQUI' or id_esperado is null or propietario_anterior is null or institucion_anterior is null then raise exception 'Completar la cuenta y el ámbito histórico en esta plantilla. Usar el archivo local ya configurado para la activación'; end if;
 select id into usuario from auth.users where lower(email)=lower(correo_propietario) and email_confirmed_at is not null;
 if usuario is null or usuario<>id_esperado then raise exception 'La cuenta propietaria no coincide o falta confirmar el correo'; end if;
 if not exists(select 1 from public.micro_profiles where user_id=usuario and is_active) then raise exception 'La cuenta no tiene un perfil activo'; end if;
 if exists(select 1 from public.microhub_admins where is_super_root and is_active and user_id<>usuario) then raise exception 'Ya existe otro propietario activo. Revisar antes de cambiar permisos'; end if;
 if not exists(select 1 from public.micro_organizations where id=institucion_anterior and legacy_owner_id=propietario_anterior and status='active') then raise exception 'El ámbito histórico no coincide o está suspendido'; end if;
 if not exists(select 1 from public.baterias where organization_id=institucion_anterior and reclutador_id=propietario_anterior) then raise exception 'No hay baterías en el ámbito histórico esperado'; end if;
 if not exists(select 1 from public.micro_contracts c join public.micro_contract_modules m on m.contract_id=c.id where c.organization_id=institucion_anterior and c.status='active' and c.starts_at<=now() and (c.ends_at is null or c.ends_at>now()) and m.module_id='microtalento') then raise exception 'El servicio histórico no está vigente. Revisar desde administración sin inventar pagos'; end if;
 insert into public.microhub_admins(user_id,is_super_root,is_active) values(usuario,true,true)
 on conflict(user_id) do update set is_super_root=true,is_active=true;
 -- Membresía explícita: ser propietario del sistema por sí solo no abre datos psicológicos.
 insert into public.micro_memberships(organization_id,user_id,role,is_active)
 values(institucion_anterior,usuario,'institution_admin',true)
 on conflict(organization_id,user_id) do update set role='institution_admin',is_active=true;
 for espacio in select distinct workspace_id from public.baterias where organization_id=institucion_anterior and reclutador_id=propietario_anterior loop
  insert into public.micro_workspace_memberships(workspace_id,user_id) values(espacio.workspace_id,usuario) on conflict do nothing;
  insert into public.micro_talent_delegations(workspace_id,owner_id,grantee_id,reason)
  values(espacio.workspace_id,propietario_anterior,usuario,'Recuperación autorizada del histórico de Microtalento para la cuenta propietaria verificada')
  on conflict(workspace_id,owner_id,grantee_id) do update set is_active=true;
 end loop;
 -- La bitácora es idempotente; no se inventa ningún pago ni se extiende ninguna vigencia.
 if not exists(select 1 from public.micro_admin_events where action='setup.microtalento_history_access' and actor_id=usuario and organization_id=institucion_anterior) then
  insert into public.micro_admin_events(actor_id,organization_id,action,entity_id,details)
  values(usuario,institucion_anterior,'setup.microtalento_history_access',propietario_anterior::text,'{"mode":"explicit_read_delegation","ownership_preserved":true}');
 end if;
end; $setup$;
notify pgrst,'reload schema';
commit;
