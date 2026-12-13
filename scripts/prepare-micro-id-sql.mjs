// Genera archivos locales; nunca se conecta a Supabase.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "supabase/setup/micro-id");
await mkdir(output, { recursive: true });
const files = [
  "202610270001_create_psychometric_batteries.sql",
  "202610280001_create_evaluaciones_pdf_bucket.sql",
  "202610280002_explicit_evaluation_rls.sql",
  "202610290001_session_resumption_and_security_indexes.sql",
  "202610290002_idempotent_evaluation_rls.sql",
  "202611040001_super_root_and_editorial_blog.sql",
  "202611250001_micro_id.sql",
  "202611250002_ecosystem_organizations.sql",
  "202611250003_micro_admin.sql",
  "202611250004_microtalento_institutions.sql",
  "202611250005_editorial_workflow.sql",
  "202611280001_publications_archive.sql",
  "202612110001_ecosystem_explicit_rls.sql",
  "202612110002_microtalento_delegated_history.sql",
];
const tables = [
  "reclutadores",
  "baterias",
  "sesiones_evaluacion",
  "eventos_seguridad",
  "microhub_admins",
  "micro_profiles",
  "micro_sessions",
  "micro_organizations",
  "micro_workspaces",
  "micro_memberships",
  "micro_workspace_memberships",
  "micro_global_roles",
  "micro_modules",
  "micro_packages",
  "micro_package_modules",
  "micro_contracts",
  "micro_contract_modules",
  "micro_payments",
  "micro_invitations",
  "micro_admin_events",
  "blog_posts",
  "micro_migration_markers",
  "micro_talent_delegations",
];
const signatures = [
  "micro_session_touch(text)",
  "micro_profile_update(text,text)",
  "micro_session_revoke(uuid)",
  "micro_sessions_revoke_all()",
  "micro_session_revoke_current()",
  "micro_context()",
  "micro_admin_snapshot(uuid)",
  "micro_admin_command(text,jsonb)",
  "micro_accept_invitation(text)",
  "micro_next_evaluation_code(uuid)",
  "micro_service_active(uuid,text,uuid)",
];
const tableRows = tables.map((n) => `('${n}')`).join(",\n");
const signatureRows = signatures.map((n) => `('${n}')`).join(",\n");
const inventory = `select e.nombre as tabla, to_regclass('public.'||e.nombre) is not null as existe,
 coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.'||e.nombre)),false) as rls
from (values ${tableRows}) e(nombre) order by e.nombre;
select e.firma, to_regprocedure('public.'||e.firma) is not null as existe
from (values ${signatureRows}) e(firma) order by e.firma;
select id,public from storage.buckets where id in ('evaluation-reports','evaluaciones-pdf','microrealidades-editorial') order by id;
select exists(select 1 from pg_trigger where tgrelid='auth.users'::regclass and tgname='micro_profile_on_signup' and not tgisinternal and tgenabled<>'D') as trigger_perfil_activo;
`;
const counts = `do $counts$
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
`;
await writeFile(
  resolve(output, "00_DIAGNOSTICO.sql"),
  `-- SOLO LECTURA. No crea ni modifica tablas, usuarios ni permisos.
-- Guardar resultados y Messages/Notices antes de ejecutar 01.
select current_database() as base,current_user as ejecutor,now() as fecha;
${inventory}${counts}`,
);
let schema = `-- MICROREALIDADES · Micro ID y evaluaciones · paquete 2026-12-11.2 (histórico con permisos explícitos)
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
`;
const manifest = [];
for (const name of files) {
  const raw = await readFile(
    resolve(root, "supabase/migrations", name),
    "utf8",
  );
  let sql = raw.replace(/^begin;\s*$/gim, "").replace(/^commit;\s*$/gim, "");
  // Las dos migraciones iniciales usaban CREATE POLICY sin DROP: permitir su reaplicación
  // dentro de la misma transacción. Las políticas definitivas se reinstalan después.
  if (
    [
      "202610270001_create_psychometric_batteries.sql",
      "202610280002_explicit_evaluation_rls.sql",
    ].includes(name)
  )
    sql = sql.replace(
      /create policy ("[^"]+"|\w+) on (public\.\w+)/gi,
      (_, policy, table) =>
        `drop policy if exists ${policy} on ${table};\ncreate policy ${policy} on ${table}`,
    );
  schema += `\n-- ORIGEN: ${name}\n${sql}\n`;
  manifest.push({
    file: name,
    sha256: createHash("sha256").update(raw).digest("hex"),
  });
}
schema += `\n-- Comprobar antes del COMMIT que las tablas del paquete tienen RLS activo.
do $rls_check$
declare missing text;
begin
 select string_agg(e.nombre,', ') into missing
 from (values ${tableRows}) e(nombre)
 left join pg_class c on c.oid=to_regclass('public.'||e.nombre)
 where c.oid is null or not c.relrowsecurity;
 if missing is not null then raise exception 'Falta RLS en: %',missing; end if;
end; $rls_check$;
-- Nunca exponer PDFs ni portadas por una URL pública de Storage.
update storage.buckets set public=false where id in ('evaluation-reports','evaluaciones-pdf','microrealidades-editorial');
notify pgrst,'reload schema';
commit;
`;
await writeFile(
  resolve(output, "01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql"),
  schema,
);
let rootSql = await readFile(
  resolve(root, "supabase/setup/02_asignar_super_root.sql"),
  "utf8",
);
rootSql = rootSql.replace(
  "  if exists (select 1 from public.microhub_admins",
  `  if not exists(select 1 from auth.users where id=usuario_root and email_confirmed_at is not null) then
    raise exception 'Confirma tu correo antes de activar el panel.';
  end if;
  if not exists(select 1 from public.micro_profiles where user_id=usuario_root and is_active) then
    raise exception 'El perfil Micro ID no está activo. Revisar instalación o suspensión.';
  end if;
  if exists (select 1 from public.microhub_admins`,
);
await writeFile(resolve(output, "02_ACTIVAR_MI_PANEL.sql"), rootSql);
const verify = `-- SOLO LECTURA. Ejecutar después de 01 (y nuevamente después de 02).
-- Las tablas deben existir con RLS=true; funciones=true; 3 buckets privados.
${inventory}${counts}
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
`;
await writeFile(resolve(output, "03_VERIFICAR.sql"), verify);
await writeFile(
  resolve(output, "manifest.json"),
  JSON.stringify(
    {
      date: "2026-12-11",
      revision: "2026-12-11.2",
      explicitRlsTables: tables,
      scope:
        "MicroID, MicroHub, MicroAdmin, Microtalento y estructura editorial",
      productionExecuted: false,
      microlabIncluded: false,
      seededPosts: 0,
      policyAdaptation:
        "DROP POLICY IF EXISTS antes de CREATE POLICY de las dos migraciones iniciales",
      migrations: manifest,
      installerSha256: createHash("sha256").update(schema).digest("hex"),
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Paquete generado: ${files.length} migraciones. Sin conexión a Supabase.`,
);
