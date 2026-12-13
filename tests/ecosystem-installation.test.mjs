import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { asUser, ids } from "./ecosystem-db.mjs";
const file = (name) =>
  readFile(
    new URL("../supabase/setup/micro-id/" + name, import.meta.url),
    "utf8",
  );
async function blank() {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz default now(),created_at timestamptz default now());
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),created_at timestamptz not null default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid,owner_id text);
 alter table storage.objects enable row level security;
 grant usage on schema public,auth,storage to anon,authenticated,service_role;
 grant all on storage.objects to anon,authenticated,service_role;`);
  for (const [name, id] of Object.entries(ids))
    await db.query("insert into auth.users(id,email) values($1,$2)", [
      id,
      `${name}@example.invalid`,
    ]);
  return db;
}
test("manual Supabase package installs on an empty schema and can be reapplied without promoting accounts", async () => {
  const db = await blank();
  try {
    await db.exec(await file("00_DIAGNOSTICO.sql"));
    const sql = await file("01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql");
    await db.exec(sql);
    await db.exec(await file("03_VERIFICAR.sql"));
    assert.equal(
      (await db.query("select count(*)::int n from micro_profiles")).rows[0].n,
      4,
    );
    assert.equal(
      (await db.query("select count(*)::int n from micro_memberships")).rows[0]
        .n,
      0,
    );
    assert.equal(
      (await db.query("select count(*)::int n from microhub_admins")).rows[0].n,
      0,
    );
    const root = (await file("02_ACTIVAR_MI_PANEL.sql")).replace(
      "correo_root text := 'TU_CORREO_AQUI'",
      "correo_root text := 'root@example.invalid'",
    );
    await db.exec(root);
    await asUser(db, ids.registered, (tx) =>
      tx.query(
        "select micro_profile_update('Perfil conservado','Texto propio')",
      ),
    );
    await db.exec(sql);
    assert.equal(
      (
        await db.query(
          "select display_name from micro_profiles where user_id=$1",
          [ids.registered],
        )
      ).rows[0].display_name,
      "Perfil conservado",
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from microhub_admins where is_super_root",
        )
      ).rows[0].n,
      1,
    );
    await assert.rejects(
      asUser(db, ids.registered, (tx) =>
        tx.query(
          "insert into microhub_admins(user_id,is_super_root)values($1,true)",
          [ids.registered],
        ),
      ),
    );
    assert.equal(
      (
        await asUser(db, ids.registered, (tx) =>
          tx.query("select micro_is_root() root"),
        )
      ).rows[0].root,
      false,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from storage.buckets where public",
        )
      ).rows[0].n,
      0,
    );
    await db.exec(await file("03_VERIFICAR.sql"));
  } finally {
    await db.close();
  }
});
test("manual Supabase package preserves historical applications, results, PDFs and sequence on repeated runs", async () => {
  const db = await blank();
  try {
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/202610270001_create_psychometric_batteries.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.query(
      "insert into reclutadores(id,nombre,email)values($1,'QA','professional@example.invalid')",
      [ids.professional],
    );
    const battery = (
      await db.query(
        "insert into baterias(reclutador_id,nombre,clasificacion_puesto)values($1,'Histórica','custom')returning id",
        [ids.professional],
      )
    ).rows[0];
    await db.query(
      `insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,estado,respuestas,resultados,pdf_path,pdf_hash)values('IB-0025',$1,$2,'completado','{"pt01":4}','{"globalScore":75}','evaluaciones-pdf/historico.pdf',$3)`,
      [battery.id, ids.professional, "b".repeat(64)],
    );
    const query =
      "select id,codigo,reclutador_id,respuestas,resultados,pdf_path,pdf_hash from sesiones_evaluacion";
    const before = (await db.query(query)).rows;
    const sql = await file("01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql");
    await db.exec(sql);
    const ws = (await db.query("select workspace_id from baterias")).rows[0]
      .workspace_id;
    assert.equal(
      (
        await asUser(db, ids.professional, (tx) =>
          tx.query("select micro_next_evaluation_code($1) code", [ws]),
        )
      ).rows[0].code,
      "IB-0026",
    );
    await db.exec(sql);
    assert.equal(
      (
        await asUser(db, ids.professional, (tx) =>
          tx.query("select micro_next_evaluation_code($1) code", [ws]),
        )
      ).rows[0].code,
      "IB-0027",
    );
    assert.deepEqual((await db.query(query)).rows, before);
    assert.equal(
      (await db.query("select count(*)::int n from micro_organizations"))
        .rows[0].n,
      1,
    );
    assert.equal(
      (
        await asUser(db, ids.other, (tx) =>
          tx.query("select id from sesiones_evaluacion"),
        )
      ).rows.length,
      0,
    );
    await db.exec(await file("03_VERIFICAR.sql"));
  } finally {
    await db.close();
  }
});
test("manual Supabase installer aborts a partial historical schema before creating identity tables", async () => {
  const db = await blank();
  try {
    await db.exec("create table public.baterias(id uuid primary key)");
    await assert.rejects(
      db.exec(await file("01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql")),
      /Esquema histórico parcial/,
    );
    await db.exec("rollback");
    assert.equal(
      (await db.query("select to_regclass('public.micro_profiles') present"))
        .rows[0].present,
      null,
    );
  } finally {
    await db.close();
  }
});

test("signup metadata cannot grant roles and manual owner assignment requires a confirmed active account", async () => {
  const db = await blank();
  try {
    await db.exec(await file("01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql"));
    const id = "55555555-5555-4555-8555-555555555555";
    await db.query(
      `insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)values($1,'unverified@example.invalid',null,'{"display_name":"Nueva cuenta","role":"superadmin","is_super_root":true}')`,
      [id],
    );
    assert.equal(
      (
        await db.query(
          "select display_name from micro_profiles where user_id=$1",
          [id],
        )
      ).rows[0].display_name,
      "Nueva cuenta",
    );
    assert.equal(
      (await db.query("select count(*)::int n from micro_global_roles")).rows[0]
        .n,
      0,
    );
    assert.equal(
      (await db.query("select count(*)::int n from micro_memberships")).rows[0]
        .n,
      0,
    );
    const root = (await file("02_ACTIVAR_MI_PANEL.sql")).replace(
      "correo_root text := 'TU_CORREO_AQUI'",
      "correo_root text := 'unverified@example.invalid'",
    );
    await assert.rejects(db.exec(root), /Confirma tu correo/);
    assert.equal(
      (await db.query("select count(*)::int n from microhub_admins")).rows[0].n,
      0,
    );
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [id],
    );
    await db.query(
      "update micro_profiles set is_active=false where user_id=$1",
      [id],
    );
    await assert.rejects(db.exec(root), /perfil Micro ID no está activo/);
  } finally {
    await db.close();
  }
});

test("every bundled table has explicit active RLS and migration control stays inaccessible to clients", async () => {
  const db = await blank();
  try {
    const sql = await file("01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql");
    const tables = [
      ...new Set(
        [...sql.matchAll(/create table if not exists public\.(\w+)/gi)].map(
          (m) => m[1],
        ),
      ),
    ];
    assert.equal(tables.length, 23);
    for (const name of tables)
      assert.ok(
        sql.includes(`alter table public.${name} enable row level security;`),
        `RLS explícito para ${name}`,
      );
    await db.exec(sql);
    const unprotected = await db.query(
      "select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity",
    );
    assert.deepEqual(unprotected.rows, []);
    for (const role of ["anon", "authenticated"]) {
      const grants = await db.query(
        "select has_table_privilege($1,'public.micro_migration_markers','SELECT') allowed",
        [role],
      );
      assert.equal(grants.rows[0].allowed, false);
    }
    // Incluso ante un GRANT accidental, RLS sin políticas bloquea las filas internas.
    await db.exec(
      "grant select on public.micro_migration_markers to anon,authenticated",
    );
    const anon = await db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return tx.query("select * from public.micro_migration_markers");
    });
    assert.equal(anon.rows.length, 0);
    const registered = await asUser(db, ids.registered, (tx) =>
      tx.query("select * from public.micro_migration_markers"),
    );
    assert.equal(registered.rows.length, 0);
    const service = await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return tx.query("select * from public.micro_migration_markers");
    });
    assert.equal(service.rows.length, 1);
  } finally {
    await db.close();
  }
});
