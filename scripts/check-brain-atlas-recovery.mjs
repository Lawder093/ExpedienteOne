import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  pathToFileURL(
    path.join(
      process.env.ATLAS_PLAYWRIGHT_ROOT ||
        "/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright",
      "index.mjs",
    ),
  ).href
);
const base = process.env.ATLAS_BASE_URL || "http://127.0.0.1:4889",
  out =
    process.env.ATLAS_REPORT_DIR ||
    path.resolve(".ecosystem-preview/qa/brain-atlas");
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.ATLAS_CHROME_PATH ||
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  }),
  results = [],
  errors = [];
try {
  for (const failure of [
    "webgl-unavailable",
    "model-unavailable",
    "context-loss",
    "abandoned-load",
  ]) {
    const context = await browser.newContext({
        viewport: { width: 1280, height: 1000 },
        reducedMotion: "reduce",
      }),
      page = await context.newPage(),
      assets = [];
    page.on("pageerror", (e) => errors.push({ failure, error: String(e) }));
    page.on("request", (r) => {
      if (r.url().includes(".glb")) assets.push(r.url());
    });
    if (failure === "webgl-unavailable")
      await context.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === "webgl2" ? null : get.call(this, type, ...args);
        };
      });
    if (failure === "model-unavailable")
      await page.route("**/models/atlas-desktop.glb", (route) =>
        route.fulfill({ status: 503, body: "test model unavailable" }),
      );
    let delayed;
    if (failure === "abandoned-load")
      await page.route("**/models/atlas-desktop.glb", (route) => {
        delayed = route;
      });
    const loadStarted =
      failure === "abandoned-load"
        ? page.waitForRequest("**/models/atlas-desktop.glb")
        : null;
    await page.goto(base + "/proyectos/cerebro?brainDebug=1", {
      waitUntil:
        failure === "abandoned-load" ? "domcontentloaded" : "networkidle",
    });
    await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
    if (failure === "abandoned-load") {
      await loadStarted;
      await page.locator(".atlas-header-note a").click();
      await page.waitForURL((url) => url.pathname === "/proyectos");
      assert.equal(await page.locator("canvas").count(), 0);
      await delayed?.abort().catch(() => {});
    } else {
      if (failure === "context-loss") {
        await page
          .locator(
            '[aria-label="Área de exploración cerebral"][aria-busy=false]',
          )
          .waitFor();
        await page
          .locator("canvas")
          .evaluate((el) =>
            el
              .getContext("webgl2")
              .getExtension("WEBGL_lose_context")
              .loseContext(),
          );
      }
      await page.getByRole("group", { name: /Mapa 2D/ }).waitFor();
      assert.equal(await page.locator("canvas").count(), 0);
      await page
        .getByLabel("Buscar anatomía", { exact: true })
        .fill("hipocampo");
      await page
        .locator(".atlas-catalog")
        .getByRole("button", { name: "Hipocampo", exact: true })
        .click();
      await page
        .locator(".atlas-info h2")
        .filter({ hasText: "Hipocampo" })
        .waitFor();
      if (failure === "webgl-unavailable") assert.equal(assets.length, 0);
    }
    assert.equal(
      assets.some((p) => p.endsWith("/models/brain.glb")),
      false,
    );
    results.push({ failure, recovered: true, noHeavyFallback: true });
    await context.close();
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    path.join(out, "recovery.json"),
    JSON.stringify({ results, errors }, null, 2),
  );
  console.log(JSON.stringify({ results, errors }));
} finally {
  await browser.close();
}
