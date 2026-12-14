// Datos sintéticos locales; recorre la interfaz real de reclutador y candidato.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { evaluationGateway, QA_PUBLIC_KEY, QA_SERVICE_KEY, QA_PASSWORD } from "../tests/ecosystem-gateway.mjs";
import { asUser, ids } from "../tests/ecosystem-db.mjs";
import { createTsLoader } from "../tests/load-typescript.mjs";
const { chromium, webkit } = await import(process.env.E2E_PLAYWRIGHT_MODULE);
const app = "http://127.0.0.1:4892", out = process.env.E2E_OUTPUT ?? "/private/tmp/leadership-e2e";
await mkdir(out, { recursive: true });
const gateway = await evaluationGateway(4881, app), logs = [], browsers = [], report = { syntheticOnly: true, checks: [], profiles: [] };
const check = (name) => { report.checks.push(name); console.log("OK " + name); };
const load = createTsLoader();
const { CATALOGO } = load("lib/evaluacion/motor.ts");
const { CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
const order = ["liderazgo_coordinacion_v1", "personalidad_trabajo", "etica_profesionalismo", "relacion_terapeutica"];
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "4892"], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: gateway.origin, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY, SUPABASE_SECRET_KEY: QA_SERVICE_KEY }, stdio: ["ignore", "pipe", "pipe"] });
server.stdout.on("data", (v) => logs.push(v.toString())); server.stderr.on("data", (v) => logs.push(v.toString()));
let debug;
try {
  const command = async (action, data) => (await asUser(gateway.db, ids.root, (tx) => tx.query("select micro_admin_command($1,$2) result", [action, JSON.stringify(data)]))).rows[0].result;
  const org = await command("organization.create", { name: "Coordinación QA sintética" });
  await command("membership.set", { organization_id: org.id, workspace_id: org.workspace_id, email: "professional@example.invalid", role: "professional" });
  await command("contract.create", { organization_id: org.id, kind: "trial", modules: ["microtalento"] });
  let ready = false;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(app + "/ingresar")).ok) { ready = true; break; } } catch {} await new Promise((r) => setTimeout(r, 200)); }
  assert.ok(ready);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.E2E_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" }); browsers.push(browser);
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage(), errors = []; debug = page; page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(app + "/ingresar");
  await page.getByLabel("Correo electrónico").fill("professional@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD);
  await page.getByRole("button", { name: /Iniciar sesión/ }).click();
  await page.getByRole("heading", { name: /Configurar una batería/ }).waitFor();
  await page.getByLabel("Preset auditable").selectOption("liderazgo-coordinacion-sucursal");
  assert.equal(await page.locator(".super-battery-test-toggle input:checked").count(), 4);
  assert.equal(await page.getByLabel("Tiempo total (minutos)").inputValue(), "75");
  await page.getByRole("button", { name: /Crear batería/ }).click();
  await page.getByText("Batería creada.", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Ligas para candidatos", exact: true }).click();
  const row = page.locator(".super-battery-list article").filter({ has: page.getByText("Liderazgo · Coordinación de Sucursal", { exact: true }) });
  await row.getByRole("button", { name: /Generar liga para candidato/ }).click();
  const link = await page.getByLabel("Liga para el candidato", { exact: true }).inputValue();
  assert.match(link, /\/evaluacion\/IB-\d+\/acceso\/[\w-]+$/);
  await page.getByRole("button", { name: /Copiar liga del candidato/ }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link);
  await page.screenshot({ path: out + "/reclutador-desktop.png", fullPage: true });
  check("Reclutador: plantilla de 120 reactivos, liga única persistida y copiada completa");
  await page.setViewportSize({ width: 320, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  check("Reclutador: navegación a 320px sin desbordamiento");
  const candidateContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const screen = await candidateContext.newPage(); debug = screen; screen.on("pageerror", (e) => errors.push(e.message));
  const invalid = await candidateContext.newPage();
  for (const broken of [link.split("/acceso/")[0], link.replace(link.split("/acceso/")[1], "0".repeat(36))]) {
    await invalid.goto(broken);
    await invalid.getByRole("alert").filter({ hasText: /acceso privado|clave de esta liga/ }).waitFor();
    assert.equal(await invalid.getByRole("button", { name: /Comenzar evaluación/ }).isEnabled(), false);
  }
  assert.equal((await gateway.db.query("select estado from sesiones_evaluacion")).rows[0].estado, "creado");
  await invalid.close();
  check("Liga incompleta o incorrecta: se detecta antes de comenzar y no consume la aplicación");
  let failCheck = true;
  await screen.route("**/api/evaluaciones/sesion", async (route) => {
    if (route.request().postDataJSON().action === "check" && failCheck) { failCheck = false; return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Conexión temporal de QA" }) }); }
    return route.continue();
  });
  await screen.goto(link);
  await screen.getByRole("alert").filter({ hasText: "Conexión temporal de QA" }).waitFor();
  await screen.getByLabel("Nombre", { exact: true }).fill("Datos conservados");
  await screen.getByRole("button", { name: "Reintentar acceso", exact: true }).click();
  await screen.getByText(/Acceso privado verificado/).waitFor();
  assert.equal(await screen.getByLabel("Nombre", { exact: true }).inputValue(), "Datos conservados");
  assert.equal(await screen.getByLabel("Código de aplicación").getAttribute("readonly"), "");
  await screen.unroute("**/api/evaluaciones/sesion");
  check("Reintentar verifica la liga sin recargar ni perder los datos del formulario");
  const enter = async () => { await screen.getByLabel("Nombre", { exact: true }).fill("Candidatura sintética QA"); await screen.getByLabel("Edad", { exact: true }).fill("32"); await screen.getByLabel("Empresa a la que aplicas").fill("Institución ficticia"); await screen.getByRole("button", { name: /Comenzar evaluación/ }).click(); await screen.locator(".super-battery-dimension article").first().waitFor(); };
  await enter();
  await screen.getByRole("button", { name: /Terminar prueba y descansar/ }).click();
  await screen.getByText(/Faltan 30 respuestas/).waitFor();
  for (let section = 0; section < order.length; section++) {
    const bank = CATALOGO[order[section]], questions = screen.locator(".super-battery-dimension article");
    assert.equal(await questions.count(), 30);
    await screen.getByRole("heading", { name: bank.nombre, exact: true }).waitFor();
    for (let i = 0; i < bank.items.length; i++) {
      const item = bank.items[i], value = CLAVES_RESPUESTAS[bank.id]?.[item.id] ?? 3;
      const index = item.opciones ? item.opciones.findIndex((o) => o.valor === value) : Number(value) - 1;
      await questions.nth(i).locator("label").nth(index).click();
      if (section === 0 && i === 4) { await screen.reload(); await enter(); assert.equal(await screen.locator(".super-battery-dimension input:checked").count(), 5); }
    }
    assert.equal(await screen.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (section === 0) await screen.screenshot({ path: out + "/liderazgo-mobile.png", fullPage: true });
    if (section < 3) {
      await screen.getByRole("button", { name: /Terminar prueba y descansar/ }).click();
      await screen.getByRole("heading", { name: /Toma un descanso/ }).waitFor();
      await screen.getByRole("button", { name: /Continuar/ }).click();
    }
  }
  check("Candidato móvil sin cuenta: 120 reactivos, tres descansos y recuperación al recargar");
  await screen.route("**/api/evaluaciones/sesion", async (route) => route.request().postDataJSON().action === "complete" ? route.abort("failed") : route.continue());
  await screen.getByRole("button", { name: /Enviar batería/ }).click();
  await screen.getByText(/No pudimos confirmar el envío/).waitFor();
  assert.equal(await screen.locator(".super-battery-dimension input:checked").count(), 30);
  await screen.unroute("**/api/evaluaciones/sesion");
  await screen.getByRole("button", { name: /Enviar batería/ }).click();
  await screen.getByRole("heading", { name: /Gracias por participar/ }).waitFor();
  check("Conexión: un envío fallido conserva respuestas y el reintento guarda el resultado");
  await page.getByRole("button", { name: "Resultados y PDF", exact: true }).click();
  await page.getByRole("button", { name: /Actualizar/ }).first().click();
  await page.getByText(/Candidatura sintética QA/).waitFor();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descargar PDF/ }).click();
  await (await download).saveAs(out + "/liderazgo-flujo-real.pdf");
  const stored = (await gateway.db.query("select resultados,respuestas from sesiones_evaluacion")).rows[0];
  assert.equal(stored.resultados.globalScore, 100); assert.equal(Object.keys(stored.respuestas).length, 120);
  assert.deepEqual(stored.resultados.clinicalResult.resultadosPorPrueba.map((r) => r.pruebaId), order);
  check("Resultado: calificación automática y PDF privado con el orden de las cuatro pruebas");
  assert.deepEqual(errors, []); report.profiles.push({ engine: "Chrome", viewport: [320, 390, 1440], pageErrors: errors });
  await browser.close();
  const safari = await webkit.launch({ headless: true }); browsers.push(safari);
  const mobile = await safari.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const tab = await mobile.newPage(); debug = tab;
  await tab.goto(app + "/ingresar"); await tab.getByLabel("Correo electrónico").fill("professional@example.invalid"); await tab.getByLabel("Contraseña", { exact: true }).fill(QA_PASSWORD); await tab.getByRole("button", { name: /Iniciar sesión/ }).click();
  await tab.getByRole("heading", { name: /Configurar una batería/ }).waitFor();
  await tab.getByLabel("Preset auditable").selectOption("liderazgo-coordinacion-sucursal");
  assert.equal(await tab.locator(".super-battery-test-toggle input:checked").count(), 4);
  assert.equal(await tab.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await tab.screenshot({ path: out + "/reclutador-webkit-390.png", fullPage: true });
  check("WebKit móvil: inicio de sesión y nueva batería disponibles sin desbordamiento");
  const freshToken = (await gateway.session(ids.professional)).access_token;
  const batteryId = (await gateway.db.query("select id from baterias limit 1")).rows[0].id;
  const freshLink = await fetch(app + "/api/evaluaciones/recruiter", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${freshToken}`, "x-microhub-workspace": org.workspace_id }, body: JSON.stringify({ action: "create-session", batteryId }) });
  assert.equal(freshLink.status, 200);
  const fresh = await freshLink.json();
  await tab.goto(app + fresh.sharePath);
  await tab.getByText(/Acceso privado verificado/).waitFor();
  assert.equal((await gateway.db.query("select estado from sesiones_evaluacion where id=$1", [fresh.session.id])).rows[0].estado, "creado");
  await tab.getByLabel("Nombre", { exact: true }).fill("WebKit ficticio");
  await tab.getByLabel("Edad", { exact: true }).fill("32");
  await tab.getByRole("button", { name: /Comenzar evaluación/ }).click();
  await tab.locator(".super-battery-dimension article").first().waitFor();
  assert.equal(await tab.locator(".super-battery-dimension article").count(), 30);
  check("WebKit móvil: liga verificada sin consumirla e inicio correcto con la clave recibida");
  report.profiles.push({ engine: "WebKit", width: 390 });
  await safari.close();
} catch (error) { report.failure = error.message; if (debug) { await debug.screenshot({ path: out + "/failure.png", fullPage: true }).catch(() => {}); await writeFile(out + "/failure.txt", await debug.locator("body").innerText().catch(() => "")); } throw error;
} finally { await Promise.allSettled(browsers.map((b) => b.close())); server.kill("SIGTERM"); await new Promise((r) => server.exitCode !== null ? r() : server.once("exit", r)); await gateway.close(); await writeFile(out + "/report.json", JSON.stringify(report, null, 2)); await writeFile(out + "/next-server.log", logs.join("")); }
