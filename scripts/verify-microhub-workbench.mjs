// Mesa real, usuarios e histórico: únicamente base sintética local, Auth/Storage simulados.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import {
  evaluationGateway,
  QA_PUBLIC_KEY,
  QA_SERVICE_KEY,
  QA_PASSWORD,
} from "../tests/ecosystem-gateway.mjs";
import { asUser, ids } from "../tests/ecosystem-db.mjs";
const app = "http://127.0.0.1:4892",
  out = process.env.E2E_OUTPUT ?? "/private/tmp/microhub-workbench-e2e";
await mkdir(out, { recursive: true });
assert.ok(process.env.E2E_PLAYWRIGHT_PATH, "Indica E2E_PLAYWRIGHT_PATH");
const { chromium, webkit } = await import(
  pathToFileURL(resolve(process.env.E2E_PLAYWRIGHT_PATH, "index.mjs")).href
);
const gateway = await evaluationGateway(4881, app),
  logs = [],
  browsers = [];
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "4892",
  ],
  {
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: gateway.origin,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY,
      SUPABASE_SECRET_KEY: QA_SERVICE_KEY,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.on("data", (b) => logs.push(b.toString()));
server.stderr.on("data", (b) => logs.push(b.toString()));
let debugPage;
const report = { syntheticDataOnly: true, checks: [], browsers: [] };
const check = (name) => {
  report.checks.push(name);
  process.stdout.write("OK " + name + "\n");
};
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(app + "/ingresar")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.ok(ready, "Next disponible");
  const command = (action, data) =>
    asUser(
      gateway.db,
      ids.root,
      async (tx) =>
        (
          await tx.query("select micro_admin_command($1,$2) result", [
            action,
            JSON.stringify(data),
          ])
        ).rows[0].result,
    );
  const org = await command("organization.create", {
    name: "Institución de histórico QA",
  });
  await command("membership.set", {
    organization_id: org.id,
    workspace_id: org.workspace_id,
    email: "professional@example.invalid",
    role: "professional",
  });
  const contract = await command("contract.create", {
    organization_id: org.id,
    kind: "trial",
    modules: ["microtalento"],
  });
  await gateway.db.query(
    "update micro_organizations set legacy_owner_id=$1 where id=$2",
    [ids.professional, org.id],
  );
  await gateway.db.query(
    "insert into reclutadores(id,nombre,email)values($1,'Nombre histórico','professional@example.invalid')",
    [ids.professional],
  );
  const history = (
    await gateway.db.query(
      "insert into baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas)values($1,$2,$3,'Batería histórica QA','custom',$4)returning id",
      [
        ids.professional,
        org.id,
        org.workspace_id,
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
  await gateway.db.query(
    `insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id,estado,candidato_nombre,respuestas,resultados)values('IB-0030',$1,$2,$3,$4,'completado','Histórico ficticio','{"pt01":4}','{"globalScore":75}')`,
    [history.id, ids.professional, org.id, org.workspace_id],
  );
  const snapshot = (
    await gateway.db.query(
      "select id,codigo,reclutador_id,respuestas,resultados,pdf_path from sesiones_evaluacion",
    )
  ).rows;
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.E2E_CHROME ??
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  browsers.push(browser);
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1050 },
      reducedMotion: "reduce",
    }),
    page = await context.newPage(),
    errors = [];
  debugPage = page;
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(app + "/microhub");
  await page
    .getByText("Datos ficticios · Demo pública", { exact: true })
    .waitFor();
  check("Visitante: conserva la demo pública");
  await page.goto(app + "/ingresar");
  await page.getByLabel("Correo electrónico").fill("root@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD);
  await page.getByRole("button", { name: /Iniciar sesión/ }).click();
  await page.getByText("Tu cuenta ya está lista.", { exact: true }).waitFor();
  assert.equal(
    await page
      .getByText("Datos ficticios · Demo pública", { exact: true })
      .count(),
    0,
  );
  check("Usuario: el mismo panel cambia a mesa real sin mostrar la demo");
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
      "institucion_anterior uuid := '" + org.id + "';",
    );
  await gateway.db.exec(setup);
  await page
    .getByRole("button", { name: "Actualizar mis accesos", exact: true })
    .click();
  await page.getByRole("heading", { name: /Configurar una batería/ }).waitFor();
  await page
    .getByRole("button", { name: "Resultados y PDF", exact: true })
    .click();
  await page.getByText("IB-0030", { exact: true }).waitFor();
  await page.getByRole("button", { name: /Ver resultados/ }).click();
  await page.getByText("Resultado individual", { exact: true }).waitFor();
  const oldDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descargar PDF/ }).click();
  await (await oldDownload).saveAs(out + "/historico-reconstruido.pdf");
  check(
    "Histórico: consulta resultados y reconstruye PDF sin cambiar registros",
  );
  await page
    .getByRole("button", { name: "Ligas para candidatos", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Duplicar para otro puesto", exact: true })
    .click();
  await page
    .getByText("Batería histórica QA · copia", { exact: true })
    .waitFor();
  assert.deepEqual(
    (
      await gateway.db.query(
        "select id,codigo,reclutador_id,respuestas,resultados,pdf_path from sesiones_evaluacion",
      )
    ).rows,
    snapshot,
  );
  check(
    "Duplicación: crea una batería propia y conserva el histórico original",
  );
  await page
    .getByRole("button", { name: "Preparar batería", exact: true })
    .click();
  await page.getByLabel("Preset auditable").selectOption("custom-position");
  assert.equal(
    await page.locator(".super-battery-test-toggle input:checked").count(),
    0,
  );
  assert.equal(
    await page.getByRole("button", { name: /Crear batería/ }).isEnabled(),
    false,
  );
  await page
    .getByLabel("Nombre", { exact: true })
    .fill("Nuevo puesto · Coordinación QA");
  await page
    .locator(".super-battery-test-toggle")
    .filter({ hasText: /Ética y profesionalismo/i })
    .locator("input")
    .check();
  await page.getByRole("button", { name: /Crear batería/ }).click();
  await page.getByText("Batería creada.", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Ligas para candidatos", exact: true })
    .click();
  const row = page.locator(".super-battery-list article").filter({
    has: page.getByText("Nuevo puesto · Coordinación QA", { exact: true }),
  });
  await row
    .getByRole("button", { name: /Generar liga para candidato/ })
    .click();
  const link = await page
    .getByLabel("Liga para el candidato", { exact: true })
    .inputValue();
  assert.match(link, /\/evaluacion\/IB-\d+\/acceso\/[\w-]+$/);
  check(
    "Nuevo puesto: selección explícita, batería persistida y liga única real",
  );
  await page
    .locator('[data-microhub-state="professional"]')
    .screenshot({ path: out + "/mesa-desktop.png" });
  if (process.env.E2E_AXE_PATH) {
    await page.addScriptTag({ path: process.env.E2E_AXE_PATH });
    report.accessibility = await page.evaluate(async () => {
      const r = await window.axe.run(
        document.querySelector('[data-microhub-state="professional"]'),
        { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } },
      );
      return r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => n.target),
      }));
    });
  }
  await page.setViewportSize({ width: 320, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.setViewportSize({ width: 1440, height: 1050 });
  const candidate = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    }),
    screen = await candidate.newPage();
  screen.on("pageerror", (e) => errors.push(e.message));
  await screen.goto(link);
  await screen
    .getByLabel("Nombre", { exact: true })
    .fill("Candidatura ficticia QA");
  await screen.getByLabel("Edad", { exact: true }).fill("30");
  await screen.getByLabel("Empresa a la que aplicas").fill("Institución QA");
  await screen.getByRole("button", { name: /Comenzar evaluación/ }).click();
  await screen.locator(".super-battery-dimension article").first().waitFor();
  const questions = screen.locator(".super-battery-dimension article");
  assert.equal(await questions.count(), 30);
  for (let i = 0; i < 30; i++)
    await questions.nth(i).locator("label").first().click();
  await screen.getByRole("button", { name: /Enviar batería/ }).click();
  await screen
    .getByRole("heading", { name: /Gracias por participar/ })
    .waitFor();
  await page
    .getByRole("button", { name: "Resultados y PDF", exact: true })
    .click();
  await page
    .getByRole("button", { name: /Actualizar/ })
    .first()
    .click();
  await page.getByLabel("Buscar aplicaciones").fill("Candidatura ficticia QA");
  await page.getByText(/1 de 2 aplicaciones/).waitFor();
  const newDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descargar PDF/ }).click();
  await (await newDownload).saveAs(out + "/nuevo-puesto.pdf");
  check("Candidato sin Micro ID: aplicación, resultados filtrados y PDF");
  await page.getByRole("tab", { name: /Administración/ }).click();
  const inviteForm = page.locator(".ecosystem-admin-form").filter({
    has: page.getByRole("heading", {
      name: "Crear acceso para un usuario",
      exact: true,
    }),
  });
  await inviteForm
    .getByLabel("Correo de la persona")
    .fill("new-team@example.invalid");
  await inviteForm
    .getByRole("button", { name: "Guardar", exact: true })
    .click();
  const invitation = await page
    .getByLabel("Enlace de invitación", { exact: true })
    .inputValue();
  assert.match(invitation, /token=[a-f0-9]{64}/);
  const teammate = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    }),
    team = await teammate.newPage();
  await team.goto(
    app +
      "/registro?next=" +
      encodeURIComponent(
        new URL(invitation).pathname + new URL(invitation).search,
      ),
  );
  await team
    .getByLabel("Nombre", { exact: true })
    .fill("Profesional de prueba");
  await team.getByLabel("Correo electrónico").fill("new-team@example.invalid");
  await team.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD);
  await team
    .getByLabel("Confirmar contraseña", { exact: true })
    .fill(QA_PASSWORD);
  await team.getByRole("button", { name: /Crear cuenta/ }).click();
  await team
    .getByRole("button", { name: "Aceptar invitación", exact: true })
    .click();
  await team.getByText("Invitación aceptada.", { exact: true }).waitFor();
  await team.getByRole("link", { name: /Continuar a MicroHub/ }).click();
  await team.getByRole("heading", { name: /Configurar una batería/ }).waitFor();
  await team.getByRole("button", { name: "Seguimiento", exact: true }).click();
  await team.getByText(/0 de 0 aplicaciones/).waitFor();
  check(
    "Usuarios: invitación segura, registro, aceptación y acceso al módulo sin heredar resultados ajenos",
  );
  await command("contract.update", { id: contract.id, status: "suspended" });
  await page
    .getByRole("button", { name: "Actualizar accesos", exact: true })
    .click();
  await page.getByRole("tab", { name: /Talento/ }).click();
  await page.getByText("Tu cuenta ya está lista.", { exact: true }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: /Crear batería/ }).count(),
    0,
  );
  check("Paquete suspendido: se retira el acceso operativo en la mesa real");
  await command("contract.update", { id: contract.id, status: "active" });
  assert.deepEqual(errors, []);
  report.browsers.push({ engine: "Chrome", errors });
  await context.close();
  await candidate.close();
  await teammate.close();
  await browser.close();
  const safari = await webkit.launch({ headless: true });
  browsers.push(safari);
  const mobile = await safari.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    }),
    tab = await mobile.newPage();
  await tab.goto(app + "/ingresar");
  await tab.getByLabel("Correo electrónico").fill("root@example.invalid");
  await tab.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD);
  await tab.getByRole("button", { name: /Iniciar sesión/ }).click();
  await tab.getByRole("heading", { name: /Configurar una batería/ }).waitFor();
  await tab
    .getByRole("button", { name: "Resultados y PDF", exact: true })
    .click();
  await tab.getByText("IB-0030", { exact: true }).waitFor();
  assert.equal(
    await tab.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await tab
    .locator('[data-microhub-state="professional"]')
    .screenshot({ path: out + "/mesa-webkit-390.png" });
  await tab.setViewportSize({ width: 320, height: 844 });
  assert.equal(
    await tab.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  check(
    "WebKit móvil: mesa real, navegación lateral y resultados sin desbordamiento",
  );
  report.browsers.push({ engine: "WebKit", width: 390 });
  await safari.close();
} catch (error) {
  report.failure = error.message;
  if (debugPage) {
    await debugPage
      .screenshot({ path: out + "/failure.png", fullPage: true })
      .catch(() => {});
    await writeFile(
      out + "/failure.txt",
      await debugPage
        .locator("body")
        .innerText()
        .catch(() => "No disponible"),
    );
  }
  throw error;
} finally {
  await Promise.allSettled(browsers.map((b) => b.close()));
  server.kill("SIGTERM");
  await new Promise((r) =>
    server.exitCode !== null ? r() : server.once("exit", r),
  );
  await gateway.close();
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  await writeFile(out + "/next-server.log", logs.join(""));
}
