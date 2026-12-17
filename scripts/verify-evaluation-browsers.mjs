import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createServer as httpsServer } from "node:https";
import { request as httpRequest } from "node:http";
import { evaluationGateway, QA_PUBLIC_KEY, QA_SERVICE_KEY } from "../tests/ecosystem-gateway.mjs";
import { asUser, ids } from "../tests/ecosystem-db.mjs";
import { applyFullTestBattery, fullTestOrder } from "../tests/evaluation-browser-flow.mjs";
import { launchFirefoxWebDriver } from "../tests/firefox-webdriver.mjs";
import { createTsLoader } from "../tests/load-typescript.mjs";
import { verifyLaboratoryUI } from "../tests/laboratory-browser-flow.mjs";
const load = createTsLoader();
const { currentAssignmentId } = load("lib/evaluacion/revisiones.ts");
const revisedOrder = fullTestOrder.map(id => currentAssignmentId(id).replace(/^clinical-/, ""));
const { chromium, firefox, webkit } = await import(process.env.E2E_PLAYWRIGHT_MODULE);
assert.ok(process.env.E2E_EDGE && process.env.E2E_FIREFOX && process.env.E2E_WEBKIT, "Indica los ejecutables de Edge, Firefox y WebKit de QA");
const tls = process.env.E2E_HTTPS === "1";
const app = `${tls ? "https" : "http"}://127.0.0.1:4892`, out = process.env.E2E_OUTPUT ?? "/private/tmp/evaluation-browsers";
await mkdir(out, { recursive: true });
const gateway = await evaluationGateway(4881, app), logs = [], report = { syntheticOnly: true, profiles: [] };
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", tls ? "4893" : "4892"], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: gateway.origin, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY, SUPABASE_SECRET_KEY: QA_SERVICE_KEY }, stdio: ["ignore", "pipe", "pipe"] });
server.stdout.on("data", (v) => logs.push(v.toString())); server.stderr.on("data", (v) => logs.push(v.toString()));
// HTTPS local conserva Secure/HttpOnly sin modificar cookies ni código de producción para las pruebas.
let proxy;
if (tls) {
  proxy = httpsServer({ key: await readFile(process.env.E2E_TLS_KEY), cert: await readFile(process.env.E2E_TLS_CERT) }, (req, res) => {
    const upstream = httpRequest({ hostname: "127.0.0.1", port: 4893, path: req.url, method: req.method, headers: { ...req.headers, "x-forwarded-proto": "https" } }, (response) => { res.writeHead(response.statusCode, response.headers); response.pipe(res); });
    upstream.on("error", () => { res.writeHead(502); res.end(); }); req.pipe(upstream);
  });
  await new Promise((resolve) => proxy.listen(4892, "127.0.0.1", resolve));
}
let browser, debug;
try {
  const command = async (action, data) => (await asUser(gateway.db, ids.root, (tx) => tx.query("select micro_admin_command($1,$2) result", [action, JSON.stringify(data)]))).rows[0].result;
  const org = await command("organization.create", { name: "QA ocho pruebas multiplataforma" });
  await command("membership.set", { organization_id: org.id, workspace_id: org.workspace_id, email: "professional@example.invalid", role: "professional" });
  await command("contract.create", { organization_id: org.id, kind: "trial", modules: ["microtalento"] });
  const token = (await gateway.session(ids.professional)).access_token;
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json", "x-microhub-workspace": org.workspace_id };
  let ready = false;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(app + "/ingresar")).ok) { ready = true; break; } } catch {} await new Promise((r) => setTimeout(r, 200)); }
  assert.ok(ready);
  const api = async (path, body) => { const r = await fetch(app + path, { headers, method: body ? "POST" : "GET", ...(body ? { body: JSON.stringify(body) } : {}) }); assert.ok(r.ok, path + " " + r.status + " " + await r.clone().text()); return r; };
  const { battery } = await (await api("/api/evaluaciones/recruiter", { action: "create-battery", name: "QA ficticia · ocho pruebas v2", totalMinutes: 90, tests: revisedOrder.map((id) => ({ prueba_id: "clinical-" + id, tiempo_limite_seg: 900 })) })).json();
  const profiles = [
    ["Chrome-desktop", chromium, process.env.E2E_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", { viewport: { width: 1366, height: 900 } }],
    ["Edge-desktop", chromium, process.env.E2E_EDGE, { viewport: { width: 1366, height: 900 } }],
    ["Firefox-desktop", firefox, process.env.E2E_FIREFOX, { viewport: { width: 1280, height: 900 } }],
    ["Chrome-mobile", chromium, process.env.E2E_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ["Edge-mobile", chromium, process.env.E2E_EDGE, { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true }],
    ["WebKit-mobile", webkit, process.env.E2E_WEBKIT, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ];
  const selectedProfiles = process.env.E2E_PROFILES?.split(",");
  for (const [name, engine, executablePath, options] of profiles.filter(([name]) => !selectedProfiles || selectedProfiles.includes(name))) {
    const { session, sharePath } = await (await api("/api/evaluaciones/recruiter", { action: "create-session", batteryId: battery.id })).json();
    browser = name === "Firefox-desktop" && process.env.E2E_GECKODRIVER
      ? await launchFirefoxWebDriver({ executablePath: process.env.E2E_GECKODRIVER, ignoreHTTPSErrors: tls, viewport: options.viewport })
      : await engine.launch({ headless: true, executablePath });
    // El Auth simulado usa HTTP de loopback. WebKit bloquea ese transporte desde
    // HTTPS; el recorrido privado de UI se ejecuta aparte con ambos en HTTP local.
    if (process.env.E2E_LAB_ONLY === "1") {
      await verifyLaboratoryUI({browser,gateway,app,out,organization:org,batteryId:battery.id,token,writeFile});
      report.profiles.push({name,version:browser.version(),laboratoryOnly:true,errors:[],checks:["Laboratorio: editor, revisiones, simulación, estadísticas, 320/390/768px, permisos y retiro sin uso"]});
      await browser.close();browser=null;continue;
    }
    const context = await browser.newContext({ ...options, reducedMotion: "reduce", ignoreHTTPSErrors: tls }), page = await context.newPage(), errors = [], checks = [];
    debug = page; page.on("pageerror", (e) => errors.push(e.message));
    const applied = await applyFullTestBattery(page, app + sharePath, { order: revisedOrder, name: "QA ficticia " + name, screenshot: out + "/" + name + ".png", check: (s) => { checks.push(s); console.log(name + " OK " + s); } });
    const row = (await gateway.db.query("select estado,resultados,respuestas,pdf_path,pdf_hash from sesiones_evaluacion where id=$1", [session.id])).rows[0];
    assert.equal(row.estado, "completado"); assert.deepEqual(row.respuestas, applied.answers);
    assert.equal(row.resultados.answered, 234); assert.equal(row.resultados.total, 234); assert.equal(row.resultados.globalScore, 100);
    assert.deepEqual(row.resultados.clinicalResult.resultadosPorPrueba.map((r) => r.pruebaId), revisedOrder);
    assert.equal(row.resultados.presentationVersion, 2);
    for (const result of row.resultados.clinicalResult.resultadosPorPrueba) assert.equal(result.porcentaje, ["personalidad_trabajo", "dieciseis_factores", "cleaver_disc"].includes(result.pruebaId) ? 50 : 100);
    const response = await api("/api/evaluaciones/pdf?sessionId=" + session.id), pdf = Buffer.from(await response.arrayBuffer());
    assert.equal(createHash("sha256").update(pdf).digest("hex"), row.pdf_hash);
    assert.equal((pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length, 10);
    assert.equal(pdf.toString("latin1").split(Buffer.from("INTERPRETACIÓN", "latin1").toString("hex")).length - 1, 8);
    await writeFile(out + "/" + name + ".pdf", pdf);
    if (name === "Chrome-desktop" && process.env.E2E_CANDIDATE_ONLY!=="1") {
      const rootSession = await gateway.session(ids.root);
      const admin = await browser.newContext({viewport:{width:1440,height:1000},ignoreHTTPSErrors:tls,reducedMotion:"reduce"});
      await admin.addInitScript(({session,key})=>localStorage.setItem(key,JSON.stringify(session)), {session:rootSession,key:`microrealidades:microhub:auth:${gateway.origin}`});
      const rootPage = await admin.newPage(); rootPage.on("pageerror",e=>errors.push(e.message));
      await rootPage.goto(app+'/microtalento?seccion=fiabilidad');
      await rootPage.getByRole('heading',{name:/Fiabilidad y/}).waitFor();
      const qaFile = out+'/informe-sintetico.pdf'; await writeFile(qaFile,pdf);
      await rootPage.getByLabel(/Archivo ·/).setInputFiles(qaFile);
      await rootPage.getByRole('button',{name:'Guardar en privado',exact:true}).click();
      await rootPage.getByText(/Versión guardada en privado/).waitFor();
      const privateResponse = rootPage.waitForResponse(r=>r.url().includes('/api/admin/fiabilidad?file=')&&r.status()===200);
      await rootPage.getByRole('button',{name:'Descargar informe interno',exact:true}).click();
      assert.deepEqual(await (await privateResponse).body(),pdf);
      await rootPage.screenshot({path:out+'/fiabilidad-admin-desktop.png',fullPage:true});
      await rootPage.setViewportSize({width:320,height:844});
      assert.equal(await rootPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      await rootPage.screenshot({path:out+'/fiabilidad-admin-mobile.png',fullPage:true});
      assert.equal((await fetch(app+'/api/admin/fiabilidad')).status,401);
      assert.equal((await fetch(app+'/api/admin/fiabilidad',{headers:{authorization:`Bearer ${token}`}})).status,403);
      await gateway.db.query('update microhub_admins set is_active=false where user_id=$1',[ids.root]);
      const denied = rootPage.waitForResponse(r=>r.url().includes('/api/admin/fiabilidad?file=')&&r.status()===403);
      await rootPage.getByRole('button',{name:'Descargar informe interno',exact:true}).click(); await denied;
      await rootPage.getByRole('alert').filter({hasText:/reservada a superadministración/}).waitFor();
      await gateway.db.query('update microhub_admins set is_active=true where user_id=$1',[ids.root]);
      await admin.close();
      await verifyLaboratoryUI({browser,gateway,app,out,organization:org,batteryId:battery.id,token,writeFile});
      checks.push('Laboratorio: versiones, muestras, estadísticas, móvil 320/390/768px y retiro sin uso');
      checks.push('Fiabilidad: carga y descarga privadas, 320px, revocación y bloqueo a visitantes/profesionales');
      console.log(name+' OK Fiabilidad privada y responsive verificada');
    }
    console.log(name+" page errors: "+JSON.stringify(errors));
    assert.deepEqual(errors, []);
    report.profiles.push({ name, version: browser.version(), checks, errors, totalItems: 234, tests: 8, pdfPages: 10, expectedScores: true });
    await Promise.race([browser.close(),new Promise((_,reject)=>setTimeout(()=>reject(new Error("El navegador no confirmó su cierre")),15000))]); browser = null;
  }
} catch (error) { report.failure = error.message; if (debug) { await debug.screenshot({ path: out + "/failure.png", fullPage: true }).catch(() => {}); await writeFile(out + "/failure.txt", await debug.locator("body").innerText().catch(() => "")); } throw error;
} finally { if (browser) await browser.close(); server.kill("SIGTERM"); await new Promise((r) => server.exitCode !== null ? r() : server.once("exit", r)); if (proxy) await new Promise((r) => proxy.close(r)); await gateway.close(); await writeFile(out + "/report.json", JSON.stringify(report, null, 2)); await writeFile(out + "/next-server.log", logs.join("")); }
