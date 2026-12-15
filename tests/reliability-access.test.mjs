import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
import { database, ids, asUser } from "./ecosystem-db.mjs";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://reliability.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "qa-public-not-real";
process.env.SUPABASE_SECRET_KEY = "qa-service-not-real";
const load = createTsLoader();
const api = load("app/api/admin/fiabilidad/route.ts");
const bucket = "microtalento-fiabilidad";
const filename = "informe-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf";

test("autorización y archivos privados: visitante, editor y administrador institucional no acceden", async () => {
  const previous = globalThis.fetch;
  let root = false, publicBucket = false, writes = 0;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    calls.push(path);
    if (path === "/auth/v1/user") return Response.json({ id: "qa-user", user_metadata: { is_super_root: true } });
    if (path === "/rest/v1/rpc/micro_is_root") return Response.json(root);
    if (path === `/storage/v1/bucket/${bucket}`) return Response.json({ id: bucket, public: publicBucket });
    if (path === `/storage/v1/object/list/${bucket}`) return Response.json([{ name: filename, created_at: "2026-12-14T00:00:00Z", metadata: { size: 10 } }]);
    if (init.method === "POST") { writes++; assert.equal(init.headers["x-upsert"], "false"); return Response.json({}); }
    return new Response("%PDF-1.4\nqa");
  };
  const request = (query = "", options = {}) => new Request(`https://app.invalid/api/admin/fiabilidad${query}`, { ...options, headers: { Authorization: "Bearer qa-token", ...options.headers } });
  try {
    assert.equal((await api.GET(new Request("https://app.invalid/api/admin/fiabilidad"))).status, 401);
    assert.equal(calls.length, 0);
    for (const role of ["registered", "author", "editor", "professional", "institution_admin"]) {
      assert.equal((await api.GET(request(`?role=${role}`))).status, 403);
      assert.equal((await api.POST(request("", { method: "POST" }))).status, 403);
    }
    assert.ok(calls.every(path => !path.includes("/storage/")));
    root = true;
    const listed = await api.GET(request());
    assert.equal(listed.status, 200);
    assert.equal((await listed.json()).files.length, 1);
    assert.equal(listed.headers.get("cache-control"), "private, no-store, max-age=0");
    const downloaded = await api.GET(request(`?file=${filename}`));
    assert.equal(downloaded.status, 200);
    assert.match(downloaded.headers.get("content-disposition"), /^attachment;/);
    assert.equal(downloaded.headers.get("content-security-policy"), "sandbox; default-src 'none'");
    assert.equal((await api.GET(request("?file=..%2Fsecret.pdf"))).status, 404);
    const form = new FormData(); form.set("kind", "informe"); form.set("file", new File(["%PDF-1.4\nqa"], "prueba.pdf"));
    assert.equal((await api.POST(request("", { method: "POST", body: form }))).status, 201);
    assert.equal(writes, 1);
    const fake = new FormData(); fake.set("kind", "informe"); fake.set("file", new File(["<script>qa</script>"], "prueba.pdf"));
    assert.equal((await api.POST(request("", { method: "POST", body: fake }))).status, 400);
    publicBucket = true;
    assert.equal((await api.GET(request(`?file=${filename}`))).status, 503);
    root = false;
    assert.equal((await api.GET(request(`?file=${filename}`))).status, 403);
  } finally { globalThis.fetch = previous; }
});

test("RLS bloquea acceso directo incluso con otra política permisiva y para un root autenticado", async () => {
  const db = await database();
  try {
    await db.exec("create policy qa_permissive on storage.objects for all to anon,authenticated using(true) with check(true)");
    await db.query("insert into storage.objects(bucket_id,name) values($1,$2),('another-bucket','public-test')", [bucket, filename]);
    for (const user of [ids.root, ids.professional, ids.registered]) {
      const rows = await asUser(db, user, tx => tx.query("select name from storage.objects where bucket_id=$1", [bucket]));
      assert.equal(rows.rows.length, 0);
      await assert.rejects(asUser(db, user, tx => tx.query("insert into storage.objects(bucket_id,name)values($1,'intrusion')", [bucket])));
    }
    const anonymous = await db.transaction(async tx => { await tx.exec("set local role anon"); return tx.query("select name from storage.objects where bucket_id=$1", [bucket]); });
    assert.equal(anonymous.rows.length, 0);
    const configured = await db.query("select public,file_size_limit from storage.buckets where id=$1", [bucket]);
    assert.equal(configured.rows[0].public, false);
    assert.equal(Number(configured.rows[0].file_size_limit), 3145728);
  } finally { await db.close(); }
});
