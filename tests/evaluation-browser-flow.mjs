// Recorrido real de las ocho pruebas. Solo debe utilizarse con aplicaciones ficticias propias de QA.
import assert from "node:assert/strict";
import { createTsLoader } from "./load-typescript.mjs";
const load = createTsLoader();
const { CATALOGO } = load("lib/evaluacion/motor.ts");
const { CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
export const fullTestOrder = ["liderazgo_coordinacion_v1", "personalidad_trabajo", "etica_profesionalismo", "relacion_terapeutica", "conocimientos_autismo", "habilidades_conocimientos", "dieciseis_factores", "cleaver_disc"];

export async function applyFullTestBattery(page, link, { name, check = () => {}, screenshot, order = fullTestOrder } = {}) {
  const url = new URL(link), code = url.pathname.split("/")[2], token = url.pathname.split("/acceso/")[1];
  assert.ok(token, "El enlace de QA debe usar la ruta privada");
  const bare = `${url.origin}/evaluacion/${code}`;
  const legacy = `${bare}?t=${token}`;
  const answers = {};
  page.setDefaultTimeout(30000);
  await page.goto(bare);
  await page.getByRole("alert").filter({ hasText: /no recibió el acceso privado/ }).waitFor();
  assert.equal(await page.getByRole("button", { name: /Comenzar evaluación/ }).isEnabled(), false);
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByLabel("Edad", { exact: true }).fill("32");
  await page.getByLabel("Empresa a la que aplicas").fill("QA sintética");
  await page.getByLabel("Liga privada completa").fill(legacy);
  await page.getByRole("button", { name: "Usar liga privada", exact: true }).click();
  await page.getByText(`Acceso privado verificado · ${code}`, { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Nombre", { exact: true }).inputValue(), name);
  assert.equal(new URL(page.url()).search, "");
  assert.equal(new URL(page.url()).pathname, url.pathname);
  const credential = (await page.context().cookies()).find((c) => c.name === `mt_access_${code}`);
  assert.ok(credential?.httpOnly, "La cookie de acceso debe ser HttpOnly");
  assert.equal(await page.evaluate(() => document.cookie.includes("mt_access_")), false);
  check("liga incompleta detectada, recuperación sin borrar datos y acceso HttpOnly");
  // Una liga anterior válida se transforma en el servidor, sin depender del enrutador cliente.
  await page.goto(legacy);
  await page.getByText(`Acceso privado verificado · ${code}`, { exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, url.pathname);
  assert.equal(new URL(page.url()).search, "");
  // El acceso ya concedido sigue vigente aunque la dirección pierda todos sus parámetros.
  await page.goto(bare);
  await page.getByText(`Acceso privado verificado · ${code}`, { exact: true }).waitFor();
  const enter = async () => {
    await page.getByText(`Acceso privado verificado · ${code}`, { exact: true }).waitFor();
    await page.getByLabel("Nombre", { exact: true }).fill(name);
    await page.getByLabel("Edad", { exact: true }).fill("32");
    await page.getByLabel("Empresa a la que aplicas").fill("QA sintética");
    await page.getByRole("button", { name: /Comenzar evaluación/ }).click();
    await page.locator(".super-battery-dimension article").first().waitFor();
  };
  await enter();
  check("liga anterior convertida y comienzo sin query mediante acceso de primera parte");
  for (let section = 0; section < order.length; section++) {
    const bank = CATALOGO[order[section]], questions = page.locator(".super-battery-dimension article");
    await page.getByRole("heading", { name: bank.nombre, exact: true }).waitFor();
    assert.equal(await questions.count(), bank.items.length);
    const displayed = await questions.evaluateAll(nodes => nodes.map(node => ({ prompt: node.querySelector('h5').textContent, labels: [...node.querySelectorAll('label')].map(label => label.textContent.replace(/\s+/g,' ').trim()) })));
    const indices = displayed.map((display) => {
      const item = bank.items.find(item => item.enunciado === display.prompt);
      assert.ok(item, "El reactivo mostrado pertenece al banco asignado");
      const value = CLAVES_RESPUESTAS[bank.id]?.[item.id] ?? (item.tipo === "forced_choice" ? "C" : 3);
      answers[item.id] = value;
      const text = item.opciones?.find(option => option.valor === value)?.etiqueta.replace(/\s+/g,' ').trim();
      return item.opciones ? display.labels.indexOf(text) : Number(value) - 1;
    });
    assert.ok(indices.every((i) => i >= 0));
    if(section===0)await page.evaluate(()=>{window.__qaProgressFetch=window.fetch;window.fetch=function(input,init){if(init?.body&&JSON.parse(init.body).action==="progress")return Promise.reject(new TypeError("QA avance sin conexión"));return window.__qaProgressFetch.call(this,input,init);};});
    await questions.first().locator("label").nth(indices[0]).click();
    if (section === 0) {
      await page.getByText("No se pudo respaldar el último avance. Conserva esta pestaña abierta y revisa tu conexión.",{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>{const e=new Event("beforeunload",{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;}),true);
      await page.evaluate(()=>{window.fetch=window.__qaProgressFetch;});
      check("fallo de autoguardado visible y cierre de avance sin respaldo advertido");
      for (let i = 1; i < 5; i++) await questions.nth(i).locator("label").nth(indices[i]).click();
      await page.getByText("Avance respaldado en el servidor · 5 respuestas.",{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>{const e=new Event("beforeunload",{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;}),false);
      await page.evaluate(code=>sessionStorage.removeItem(`microrealidades:super-bateria:draft:${code}`),code);
      await page.reload(); await enter();
      check("avance de cinco respuestas recuperado del servidor sin borrador local");
      assert.equal(await page.locator(".super-battery-dimension input:checked").count(), 5);
      assert.deepEqual(await questions.evaluateAll(nodes => nodes.map(node => ({prompt:node.querySelector('h5').textContent,labels:[...node.querySelectorAll('label')].map(label=>label.textContent.replace(/\s+/g,' ').trim())}))), displayed);
    }
    // Activaciones DOM nativas para el tramo repetitivo; primer y último reactivo usan clics con desplazamiento real.
    await questions.evaluateAll((nodes, choices) => {
      for (let i = 1; i < nodes.length - 1; i++) nodes[i].querySelectorAll("input")[choices[i]].click();
    }, indices);
    await questions.last().locator("label").nth(indices.at(-1)).click();
    assert.equal(await page.locator(".super-battery-dimension input:checked").count(), bank.items.length);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    check(`${bank.id}: ${bank.items.length} respuestas`);
    if (section === 0 && screenshot) { await page.locator(".super-battery-quiz-head").scrollIntoViewIfNeeded(); await page.screenshot({ path: screenshot }); }
    if (section < order.length - 1) {
      await page.getByRole("button", { name: /Terminar prueba y descansar/ }).click();
      await page.getByRole("heading", { name: /Toma un descanso/ }).waitFor();
      await page.getByRole("button", { name: /Continuar/ }).click();
    }
  }
  assert.equal(Object.keys(answers).length, 234);
  let failed = false;
  const failOnce = async (route) => {
    if (route.request().postDataJSON().action === "complete" && !failed) { failed = true; return route.abort("failed"); }
    return route.continue();
  };
  await page.route("**/api/evaluaciones/sesion", failOnce);
  await page.getByRole("button", { name: /Enviar batería/ }).click();
  await page.getByText(/No pudimos confirmar el envío/).waitFor();
  assert.equal(await page.locator(".super-battery-dimension input:checked").count(), 24);
  await page.unroute("**/api/evaluaciones/sesion", failOnce);
  await page.getByRole("button", { name: /Enviar batería/ }).click();
  await page.getByRole("heading", { name: /Gracias por\s*participar/ }).waitFor();
  check("234 respuestas, siete pausas, recarga y reintento de envío completados");
  return { code, answers };
}
