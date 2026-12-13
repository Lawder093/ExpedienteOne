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
});
const results = [],
  errors = [];
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: mobile ? 390 : 1500, height: mobile ? 844 : 1100 },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 2 : 1,
    });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 4 });
      const stats = { buffers: new Set(), programs: new Set() };
      window.__atlasGPU = stats;
      for (const [create, remove, key] of [
        ["createBuffer", "deleteBuffer", "buffers"],
        ["createProgram", "deleteProgram", "programs"],
      ]) {
        const proto = WebGL2RenderingContext.prototype,
          make = proto[create],
          del = proto[remove];
        proto[create] = function (...args) {
          const value = make.apply(this, args);
          if (value) stats[key].add(value);
          return value;
        };
        proto[remove] = function (value) {
          stats[key].delete(value);
          return del.call(this, value);
        };
      }
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base + "/proyectos/cerebro?brainDebug=1", {
      waitUntil: "networkidle",
    });
    await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
    await page
      .locator('[aria-label="Área de exploración cerebral"][aria-busy=false]')
      .waitFor();
    const canvas = page.locator("canvas");
    await page.waitForFunction(
      () => +document.querySelector("canvas")?.dataset.brainFrames > 20,
    );
    let box = await canvas.boundingBox(),
      start = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.45 };
    const renderer = await canvas.evaluate((el) => {
      const gl = el.getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        renderer: ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : "unavailable",
        version: gl.getParameter(gl.VERSION),
      };
    });
    const session = await context.newCDPSession(page);
    if (mobile) {
      await page.getByRole("button", { name: "Activar giro y zoom" }).click();
      await canvas.scrollIntoViewIfNeeded();
      box = await canvas.boundingBox();
      start = {
        x: box.x + box.width * 0.5,
        y: Math.max(30, Math.min(box.y + box.height * 0.45, 740)),
      };
      console.log(
        JSON.stringify({
          mobileInput: {
            box,
            start,
            touchAction: await canvas.evaluate((el) => el.style.touchAction),
            element: await page.evaluate(
              (p) => document.elementFromPoint(p.x, p.y)?.tagName,
              start,
            ),
          },
        }),
      );
    }
    const oldCamera = await canvas.getAttribute("data-brain-camera"),
      scroll = await page.evaluate(() => scrollY);
    const before = +(await canvas.getAttribute("data-brain-frames")),
      time = performance.now();
    if (mobile)
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: start.x, y: start.y, id: 1 }],
      });
    else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
    }
    for (let i = 0; i < 105; i++) {
      const x = start.x + Math.sin(i / 19) * 65,
        y = start.y + Math.cos(i / 23) * 28;
      if (mobile)
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y, id: 1 }],
        });
      else await page.mouse.move(x, y);
      await new Promise((r) => setTimeout(r, 16));
    }
    if (mobile)
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    else await page.mouse.up();
    const elapsed = (performance.now() - time) / 1000,
      frames = +(await canvas.getAttribute("data-brain-frames")) - before,
      fps = frames / elapsed;
    console.log(
      JSON.stringify({
        profile: mobile ? "mobile-emulation" : "desktop",
        fps,
        frames,
        elapsed,
      }),
    );
    assert.notEqual(await canvas.getAttribute("data-brain-camera"), oldCamera);
    assert.ok(fps >= 30, "emulated rendering below 30 FPS: " + fps);
    let pinch = false,
      scrollPreserved = false;
    if (mobile) {
      assert.ok(
        Math.abs((await page.evaluate(() => scrollY)) - scroll) < 4,
        "rotation must not scroll",
      );
      const distance = async () =>
        Math.hypot(
          ...(await canvas.getAttribute("data-brain-camera"))
            .split(",")
            .map(Number),
        );
      const oldDistance = await distance();
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: start.x - 22, y: start.y, id: 1 },
          { x: start.x + 22, y: start.y, id: 2 },
        ],
      });
      for (let i = 1; i <= 8; i++)
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [
            { x: start.x - 22 - i * 5, y: start.y, id: 1 },
            { x: start.x + 22 + i * 5, y: start.y, id: 2 },
          ],
        });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page.waitForTimeout(150);
      pinch = (await distance()) < oldDistance;
      assert.equal(pinch, true);
      await page
        .getByRole("button", { name: "Volver a desplazar la página" })
        .click();
      await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
      const b = await canvas.boundingBox(),
        x = b.x + b.width * 0.5,
        y = Math.min(b.y + b.height * 0.6, 700),
        oldScroll = await page.evaluate(() => scrollY);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 1 }],
      });
      for (let i = 1; i <= 8; i++)
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y - i * 12, id: 1 }],
        });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page.waitForTimeout(250);
      scrollPreserved = (await page.evaluate(() => scrollY)) > oldScroll + 20;
      assert.equal(scrollPreserved, true);
      await page.setViewportSize({ width: 844, height: 390 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        ),
        false,
      );
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.locator(".atlas-stage").scrollIntoViewIfNeeded();
    await page.locator(".atlas-settings>summary").click();
    await page.getByLabel("Animar esquemas", { exact: true }).uncheck();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    const pausedBefore = await canvas.getAttribute("data-brain-frames");
    await page.waitForTimeout(350);
    assert.equal(await canvas.getAttribute("data-brain-frames"), pausedBefore);
    await page.getByLabel("Animar esquemas", { exact: true }).check();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      (v) => document.querySelector("canvas").dataset.brainFrames !== v,
      pausedBefore,
    );
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const off = await canvas.getAttribute("data-brain-frames");
    await page.waitForTimeout(300);
    assert.equal(await canvas.getAttribute("data-brain-frames"), off);
    let pointerPicking = false;
    if (!mobile) {
      await canvas.scrollIntoViewIfNeeded();
      await canvas.focus();
      await page.keyboard.press("Home");
      await page.waitForTimeout(250);
      const oldSelection = await page.locator(".atlas-info h2").innerText();
      for (const y of [0.3, 0.43, 0.55, 0.66]) {
        for (const x of [0.35, 0.5, 0.65]) {
          const b = await canvas.boundingBox();
          await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
          const next = await page.locator(".atlas-info h2").innerText();
          if (next !== oldSelection) {
            pointerPicking = true;
            break;
          }
        }
        if (pointerPicking) break;
      }
      assert.equal(
        pointerPicking,
        true,
        "mesh picking must update the anatomical record",
      );
    }
    const memory = [];
    for (let i = 0; i < 3; i++) {
      await page.locator(".atlas-header-note a").click();
      await page.waitForURL("**/proyectos");
      assert.equal(await page.locator("canvas").count(), 0);
      await page.waitForTimeout(350);
      const allocated = await page.evaluate(() => ({
        buffers: window.__atlasGPU.buffers.size,
        programs: window.__atlasGPU.programs.size,
      }));
      memory.push(allocated);
      assert.equal(allocated.buffers, 0);
      assert.equal(allocated.programs, 0);
      await page.locator('a[href="/proyectos/cerebro"]').first().click();
      await page.waitForURL((url) => url.pathname === "/proyectos/cerebro");
      await page
        .locator('[aria-label="Área de exploración cerebral"][aria-busy=false]')
        .waitFor();
    }
    results.push({
      profile: mobile ? "mobile-emulation" : "desktop",
      physicalPhone: false,
      renderer,
      renderedFrames: frames,
      seconds: elapsed,
      fps,
      pinch,
      scrollPreserved,
      pointerPicking,
      pause: true,
      offscreenPause: true,
      navigations: 3,
      remainingGPUAllocations: memory,
    });
    await context.close();
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    path.join(out, "performance.json"),
    JSON.stringify({ results, errors }, null, 2),
  );
  console.log(JSON.stringify({ results, errors }));
} finally {
  await browser.close();
}
