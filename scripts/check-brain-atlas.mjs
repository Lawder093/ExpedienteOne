/** QA externo al bundle. Requiere Playwright instalado fuera del proyecto.
 * ATLAS_PLAYWRIGHT_ROOT=/ruta/node_modules/playwright ATLAS_BASE_URL=http://127.0.0.1:4889 node scripts/check-brain-atlas.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const modulePath =
  process.env.ATLAS_PLAYWRIGHT_ROOT ||
  "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright";
const { chromium, webkit } = await import(
  pathToFileURL(path.join(modulePath, "index.mjs")).href
);
const base = process.env.ATLAS_BASE_URL || "http://127.0.0.1:4889",
  out =
    process.env.ATLAS_REPORT_DIR ||
    path.resolve(".ecosystem-preview/qa/brain-atlas");
await fs.mkdir(out, { recursive: true });
const errors = [],
  results = [];
async function capture(page, name) {
  await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
  await page
    .locator(".atlas-stage")
    .screenshot({ path: path.join(out, name + ".png") });
}
async function noOverflow(page) {
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
  );
}
async function setRange(locator, value) {
  await locator.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}
async function run(browser, width, mobile, engine) {
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 1100 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    reducedMotion: "reduce",
  });
  const assets = [];
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 4 });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push({ engine, width, error: String(e) }));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push({ engine, width, error: m.text() });
  });
  page.on("response", (r) => {
    if (/\.glb/.test(r.url())) assets.push(r.url());
  });
  try {
    await page.goto(base + "/proyectos/cerebro?brainDebug=1", {
      waitUntil: "networkidle",
    });
    await page.getByRole("heading", { name: "Cerebro.", exact: true }).waitFor();
    assert.match(await page.title(), /Cerebro — Atlas neurocientífico/);
    assert.equal(await page.getByText("El cerebro en movimiento.", { exact: true }).count(), 0);
    await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.querySelector("canvas")?.dataset.brainFrames > 0 ||
        document.body.textContent.includes("Vista 2D: selecciona"),
    );
    const has3d = (await page.locator("canvas").count()) > 0;
    if (!has3d) {
      results.push({ engine, width, webgl2: false, fallback: true });
      await context.close();
      return;
    }
    await page
      .locator('[aria-label="Área de exploración cerebral"][aria-busy=false]')
      .waitFor();
    const canvas = page.locator("canvas");
    if (mobile) {
      assert.ok(assets.some((p) => p.includes("atlas-mobile.glb")));
      assert.equal(
        assets.some((p) => /atlas-desktop|\/brain\.glb/.test(p)),
        false,
      );
      assert.equal(
        await canvas.evaluate((el) => el.style.touchAction),
        "pan-y",
      );
      await page.getByRole("button", { name: "Activar giro y zoom" }).click();
      assert.equal(await canvas.evaluate((el) => el.style.touchAction), "none");
    }
    await page.locator(".atlas-catalog>summary").evaluate((el) => {
      if (!el.parentElement.open) el.click();
    });
    await page.getByLabel("Buscar anatomía", { exact: true }).fill("hipocampo");
    await page
      .locator(".atlas-catalog")
      .getByRole("button", { name: "Hipocampo", exact: true })
      .click();
    await page
      .locator(".atlas-info h2")
      .filter({ hasText: "Hipocampo" })
      .waitFor();
    await page
      .getByRole("button", { name: "Profundizar", exact: true })
      .click();
    await page
      .locator(".atlas-info")
      .getByRole("heading", { name: "Relevancia psicológica" })
      .waitFor();
    await capture(page, engine + "-" + width + "-hipocampo");
    await noOverflow(page);
    await page.locator(".atlas-settings>summary").click();
    await page.getByLabel("Hemisferio", { exact: true }).selectOption("left");
    await page.waitForFunction(() =>
      JSON.parse(
        document.querySelector("canvas").dataset.brainSurfaces || "[]",
      ).every((s) => s.side !== "right" || !s.visible),
    );
    await page.getByLabel("Hemisferio", { exact: true }).selectOption("both");
    await page.getByLabel("Capa visible", { exact: true }).selectOption("deep");
    await page.waitForFunction(() =>
      JSON.parse(document.querySelector("canvas").dataset.brainSurfaces || "[]")
        .filter((s) => s.id === "frontal")
        .every((s) => !s.visible),
    );
    await page.getByLabel("Capa visible", { exact: true }).selectOption("all");
    await page.getByLabel("Aislar selección o red", { exact: true }).check();
    await page.getByLabel("Plano", { exact: true }).selectOption("sagittal");
    await setRange(page.getByLabel("Desplazar plano", { exact: true }), 0.12);
    await setRange(
      page.getByLabel("Separación de hemisferios", { exact: true }),
      0.26,
    );
    await page.waitForFunction(() =>
      JSON.parse(
        document.querySelector("canvas").dataset.brainSurfaces || "[]",
      ).some(
        (s) =>
          s.id === "hippocampus" &&
          s.side === "left" &&
          Math.abs(s.x - 0.26) < 0.001 &&
          s.planes.length === 1 &&
          s.planes[0].normal[0] === 1,
      ),
    );
    assert.equal(
      await page.getByLabel("Plano", { exact: true }).inputValue(),
      "sagittal",
    );
    assert.equal(
      await page
        .getByLabel("Separación de hemisferios", { exact: true })
        .inputValue(),
      "0.26",
    );
    for (const plane of ["coronal", "axial", "none"])
      await page.getByLabel("Plano", { exact: true }).selectOption(plane);
    await page.getByLabel("Aislar selección o red", { exact: true }).uncheck();
    await setRange(
      page.getByLabel("Separación de hemisferios", { exact: true }),
      0,
    );
    await page.getByRole("button", { name: "Acercar", exact: true }).click();
    await canvas.focus();
    const before = await canvas.getAttribute("data-brain-camera");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(
      (old) => document.querySelector("canvas").dataset.brainCamera !== old,
      before,
    );
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Procesos y redes", exact: true })
      .click();
    await page
      .getByLabel("Explorar un proceso", { exact: true })
      .selectOption("regulation");
    await page
      .getByRole("button", { name: "Reinterpretar", exact: true })
      .click();
    await capture(page, engine + "-" + width + "-redes");
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Neurotransmisión", exact: true })
      .click();
    for (const route of [
      "mesolimbic",
      "mesocortical",
      "nigrostriatal",
      "tuberoinfundibular",
    ])
      await page
        .getByLabel("Vías dopaminérgicas", { exact: true })
        .selectOption(route);
    await page
      .getByRole("group", { name: "Escalas de exploración" })
      .getByRole("button", { name: "Sinapsis", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Unión a receptores", exact: true })
      .click();
    await capture(page, engine + "-" + width + "-sinapsis");
    await page
      .getByLabel("Sistema químico", { exact: true })
      .selectOption("acetylcholine");
    await page
      .getByRole("button", { name: "Retirada o degradación", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Escalas de exploración" })
      .getByRole("button", { name: "Neurona", exact: true })
      .click();
    await capture(page, engine + "-" + width + "-neurona");
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Cerebro y organismo", exact: true })
      .click();
    await page
      .getByLabel("Sistema o proceso", { exact: true })
      .selectOption("hpa");
    await page
      .getByRole("button", { name: "Adenohipófisis · ACTH", exact: true })
      .click();
    await capture(page, engine + "-" + width + "-organismo");
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Lesiones y alteraciones", exact: true })
      .click();
    await page
      .getByLabel("Alteración o lesión", { exact: true })
      .selectOption("parkinson");
    await page.getByRole("button", { name: "Alteración", exact: true }).click();
    await capture(page, engine + "-" + width + "-parkinson");
    await page
      .getByRole("button", { name: "Usar vista 2D", exact: true })
      .click();
    await page.getByRole("group", { name: /Mapa 2D/ }).waitFor();
    assert.equal(await page.locator("canvas").count(), 0);
    await page
      .locator(".atlas-tabs")
      .getByRole("button", { name: "Anatomía", exact: true })
      .click();
    await page.getByLabel("Buscar anatomía", { exact: true }).fill("insula");
    await page
      .locator(".atlas-catalog")
      .getByRole("button", { name: "Ínsula", exact: true })
      .click();
    await capture(page, engine + "-" + width + "-2d");
    await noOverflow(page);
    results.push({
      engine,
      width,
      webgl2: true,
      assets,
      planes: true,
      hemispheres: true,
      keyboard: true,
      scenarios: true,
      dopamineRoutes: 4,
      microScales: true,
      body: true,
      conditions: true,
      fallback2d: true,
    });
    await page.goto(base + "/proyectos", { waitUntil: "networkidle" });
    assert.match(await page.locator('a[href="/proyectos/cerebro"]').first().innerText(), /Cerebro/);
  } catch (error) {
    await page.screenshot({
      path: path.join(out, engine + "-" + width + "-failure.png"),
      fullPage: true,
    });
    throw error;
  } finally {
    await context.close();
  }
}
let chrome;
try {
  chrome = await chromium.launch({
    headless: true,
    executablePath:
      process.env.ATLAS_CHROME_PATH ||
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  await run(chrome, 1500, false, "chrome");
  await run(chrome, 390, true, "chrome");
  await chrome.close();
  chrome = null;
  if (process.env.ATLAS_WEBKIT === "1") {
    const w = await webkit.launch({ headless: true });
    try {
      await run(w, 390, true, "webkit");
    } finally {
      await w.close();
    }
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    path.join(out, "functional.json"),
    JSON.stringify({ results, errors }, null, 2),
  );
  console.log(JSON.stringify({ results, errors }));
} finally {
  await chrome?.close();
}
