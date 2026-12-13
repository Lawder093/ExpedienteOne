import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readdir } from "node:fs/promises";
import { database, asUser, ids } from "./ecosystem-db.mjs";

async function historyFixture() {
  const db = await database("202611250003");
  await db.query(
    "insert into reclutadores(id,nombre,email)values($1,'Nombre conservado','professional@example.invalid')",
    [ids.professional],
  );
  const battery = (
    await db.query(
      "insert into baterias(reclutador_id,nombre,clasificacion_puesto,pruebas)values($1,'Histórica · puesto anterior','custom',$2)returning id",
      [
        ids.professional,
        JSON.stringify([
          {
            prueba_id: "clinical-personalidad_trabajo",
            orden: 1,
            tiempo_limite_seg: 900,
          },
        ]),
      ],
    )
  ).rows[0];
  await db.query(
    `insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,estado,respuestas,resultados,pdf_path,pdf_hash)values('IB-0030',$1,$2,'completado','{"pt01":4}','{"globalScore":75}','evaluaciones-pdf/historia.pdf',$3)`,
    [battery.id, ids.professional, "c".repeat(64)],
  );
  const path = new URL("../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(path))
    .filter((n) => n.endsWith(".sql") && n > "202611250003_micro_admin.sql")
    .sort())
    await db.exec(await readFile(new URL(name, path), "utf8"));
  const scope = (
    await db.query(
      "select organization_id,workspace_id from baterias where id=$1",
      [battery.id],
    )
  ).rows[0];
  const snapshot = (
    await db.query(
      "select id,codigo,reclutador_id,respuestas,resultados,pdf_path,pdf_hash from sesiones_evaluacion",
    )
  ).rows;
  const setup = (
    await readFile(
      new URL(
        "../supabase/setup/microhub/02_ACTIVAR_MI_MESA.template.sql",
        import.meta.url,
      ),
      "utf8",
    )
  )
    .replace(
      "correo_propietario text := 'TU_CORREO_AQUI';",
      "correo_propietario text := 'root@example.invalid';",
    )
    .replace(
      "id_esperado uuid := null;",
      "id_esperado uuid := '" + ids.root + "';",
    )
    .replace(
      "propietario_anterior uuid := null;",
      "propietario_anterior uuid := '" + ids.professional + "';",
    )
    .replace(
      "institucion_anterior uuid := null;",
      "institucion_anterior uuid := '" + scope.organization_id + "';",
    );
  return { db, scope, battery, snapshot, setup };
}

test("explicit owner setup recovers history without changing original ownership, answers or PDF and is idempotent", async () => {
  const { db, scope, battery, snapshot, setup } = await historyFixture();
  try {
    assert.equal(
      (await asUser(db, ids.root, (tx) => tx.query("select id from baterias")))
        .rows.length,
      0,
      "Root alone has no psychological access",
    );
    await db.exec(setup);
    await db.exec(setup);
    assert.deepEqual(
      (
        await db.query(
          "select id,codigo,reclutador_id,respuestas,resultados,pdf_path,pdf_hash from sesiones_evaluacion",
        )
      ).rows,
      snapshot,
    );
    assert.equal(
      (await asUser(db, ids.root, (tx) => tx.query("select id from baterias")))
        .rows[0].id,
      battery.id,
    );
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query("select micro_can_read_pdf('historia.pdf') allowed"),
        )
      ).rows[0].allowed,
      true,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from micro_admin_events where action='setup.microtalento_history_access'",
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await db.query("select count(*)::int n from micro_talent_delegations"))
        .rows[0].n,
      1,
    );
    assert.equal(
      (await db.query("select count(*)::int n from micro_payments")).rows[0].n,
      0,
    );
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query(
            "update baterias set nombre='No autorizado' where id=$1 returning id",
            [battery.id],
          ),
        )
      ).rows.length,
      0,
    );
    await asUser(db, ids.root, (tx) =>
      tx.query(
        "insert into reclutadores(id,nombre,email)values($1,'Nuevo reclutador','root@example.invalid')",
        [ids.root],
      ),
    );
    const copy = await asUser(db, ids.root, (tx) =>
      tx.query(
        "insert into baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto)values($1,$2,$3,'Nuevo puesto','custom')returning id",
        [ids.root, scope.organization_id, scope.workspace_id],
      ),
    );
    assert.equal(copy.rows.length, 1);
  } finally {
    await db.close();
  }
});

test("history delegation cannot be self-granted and follows membership, service suspension and revocation", async () => {
  const { db, scope, setup } = await historyFixture();
  try {
    await db.exec(setup);
    await asUser(db, ids.root, (tx) =>
      tx.query("select micro_admin_command('membership.set',$1)", [
        JSON.stringify({
          organization_id: scope.organization_id,
          workspace_id: scope.workspace_id,
          email: "registered@example.invalid",
          role: "professional",
        }),
      ]),
    );
    assert.equal(
      (
        await asUser(db, ids.registered, (tx) =>
          tx.query("select id from sesiones_evaluacion"),
        )
      ).rows.length,
      0,
      "A colleague does not inherit history",
    );
    await assert.rejects(
      asUser(db, ids.registered, (tx) =>
        tx.query(
          "insert into micro_talent_delegations(workspace_id,owner_id,grantee_id,reason)values($1,$2,$3,'Escalamiento')",
          [scope.workspace_id, ids.professional, ids.registered],
        ),
      ),
    );
    const contract = (
      await db.query(
        "select id from micro_contracts where organization_id=$1",
        [scope.organization_id],
      )
    ).rows[0];
    await asUser(db, ids.root, (tx) =>
      tx.query("select micro_admin_command('contract.update',$1)", [
        JSON.stringify({ id: contract.id, status: "suspended" }),
      ]),
    );
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query("select id from sesiones_evaluacion"),
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query("select micro_can_read_pdf('historia.pdf') allowed"),
        )
      ).rows[0].allowed,
      false,
    );
    await asUser(db, ids.root, (tx) =>
      tx.query("select micro_admin_command('contract.update',$1)", [
        JSON.stringify({ id: contract.id, status: "active" }),
      ]),
    );
    await db.exec("update micro_talent_delegations set is_active=false");
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query("select id from sesiones_evaluacion"),
        )
      ).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
