// Adaptador QA para Firefox estable con el protocolo oficial WebDriver. Perfil temporal, sin dependencias npm.
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
const find = function find(s) {
  const norm = (v) => (v ?? "").replace(/\s+/g, " ").trim();
  const matches = (v, m) => m.regex ? new RegExp(m.regex, m.flags).test(norm(v)) : m.exact ? norm(v) === m.text : norm(v).includes(m.text);
  let nodes;
  if (s.parent) nodes = find(s.parent).flatMap((p) => [...p.querySelectorAll(s.css)]);
  else if (s.css) nodes = [...document.querySelectorAll(s.css)];
  else if (s.role) nodes = [...document.querySelectorAll(s.role === "heading" ? "h1,h2,h3,h4,h5,h6,[role=heading]" : s.role === "button" ? "button,[role=button]" : `[role="${s.role}"]`)];
  else if (s.label) nodes = [...document.querySelectorAll("label")].filter((e) => matches(e.textContent, s.label)).map((e) => e.control ?? e.querySelector("input,textarea,select")).filter(Boolean);
  else nodes = [...document.querySelectorAll("body *")].filter((e) => matches(e.textContent, s.text) && ![...e.children].some((c) => matches(c.textContent, s.text)));
  if (s.name) nodes = nodes.filter((e) => matches(e.textContent, s.name) || matches(e.innerText, s.name) || matches(e.getAttribute("aria-label"), s.name));
  if (s.filter) nodes = nodes.filter((e) => matches(e.textContent, s.filter));
  if (s.index !== undefined) nodes = [nodes.at(s.index)].filter(Boolean);
  return nodes;
};
const match = (v, exact = false) => v instanceof RegExp ? { regex: v.source, flags: v.flags } : { text: v, exact };

export async function launchFirefoxWebDriver({ executablePath, firefoxBinary = "/Applications/Firefox.app/Contents/MacOS/firefox", port = 4446, ignoreHTTPSErrors = false, viewport = { width: 1280, height: 900 } }) {
  const driver = spawn(executablePath, ["--port", String(port), "--host", "127.0.0.1"], { stdio: ["ignore", "ignore", "ignore"] });
  const origin = `http://127.0.0.1:${port}`;
  let id;
  const call = async (path, body, method = body === undefined ? "GET" : "POST") => {
    const r = await fetch(origin + (id ? "/session/" + id : "") + path, { method, headers: { "content-type": "application/json" }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(45000) });
    const data = await r.json(); if (!r.ok || data.value?.error) throw new Error("Firefox WebDriver: " + (data.value?.message ?? r.status)); return data.value;
  };
  let available = false;
  for (let i = 0; i < 50; i++) { try { await call("/status"); available = true; break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  if (!available) { driver.kill(); throw new Error("Geckodriver no disponible"); }
  try {
    const started = await call("/session", { capabilities: { alwaysMatch: { browserName: "firefox", acceptInsecureCerts: ignoreHTTPSErrors, "moz:firefoxOptions": { binary: firefoxBinary, args: ["-headless"], prefs: { "ui.prefersReducedMotion": 1 } } } } });
    id = started.sessionId;
    await call("/window/rect", { x: 0, y: 0, ...viewport });
    let currentUrl = "", timeout = 30000;
    const listeners = [];
    const execute = (script, args = []) => call("/execute/sync", { script, args });
    const evalSpec = (spec, expression, args = []) => execute(`const find=${find.toString()};const nodes=find(arguments[0]);${expression}`, [spec, ...args]);
    const updateUrl = async () => { currentUrl = await call("/url"); };
    const installErrors = async () => execute("window.__qaErrors=[];window.addEventListener('error',e=>window.__qaErrors.push(e.message));window.addEventListener('unhandledrejection',e=>window.__qaErrors.push(String(e.reason)));");
    const context = { cookies: () => call("/cookie"), newPage: async () => page };
    const locator = (spec) => ({
      first: () => locator({ ...spec, index: 0 }), last: () => locator({ ...spec, index: -1 }), nth: (index) => locator({ ...spec, index }),
      locator: (css) => locator({ parent: spec, css }), filter: ({ hasText }) => locator({ ...spec, filter: match(hasText) }),
      count: () => evalSpec(spec, "return nodes.length;"),
      inputValue: () => evalSpec(spec, "return nodes[0]?.value;"),
      innerText: () => evalSpec(spec, "return nodes[0]?.innerText??'';"),
      getAttribute: (name) => evalSpec(spec, "return nodes[0]?.getAttribute(arguments[1]);", [name]),
      isEnabled: () => evalSpec(spec, "return !!nodes[0]&&!nodes[0].disabled;"),
      scrollIntoViewIfNeeded: () => evalSpec(spec, "nodes[0]?.scrollIntoView({block:'center'});"),
      evaluateAll: (fn, arg) => evalSpec(spec, `return (${fn.toString()})(nodes,arguments[1]);`, [arg]),
      waitFor: async () => {
        const deadline = Date.now() + timeout;
        while (Date.now() < deadline) { if (await evalSpec(spec, "return !!nodes[0]&&nodes[0].getBoundingClientRect().height>0;")) { await updateUrl(); return; } await new Promise((r) => setTimeout(r, 100)); }
        throw new Error("Firefox: elemento no disponible " + JSON.stringify(spec));
      },
      click: async () => { await locator(spec).waitFor(); const element = await evalSpec(spec, "return nodes[0];"); const key = element?.["element-6066-11e4-a52e-4f735466cecf"]; if (!key) throw new Error("Firefox: elemento no encontrado"); await call("/element/" + key + "/click", {}); await updateUrl(); },
      fill: async (text) => { const element = await evalSpec(spec, "return nodes[0];"), key = element?.["element-6066-11e4-a52e-4f735466cecf"]; if (!key) throw new Error("Firefox: campo no encontrado"); await call("/element/" + key + "/clear", {}); await call("/element/" + key + "/value", { text }); },
    });
    const page = {
      setDefaultTimeout: (v) => { timeout = v; },
      on: (event, fn) => { if (event === "pageerror") listeners.push(fn); },
      context: () => context, url: () => currentUrl,
      goto: async (url) => { await call("/url", { url }); await updateUrl(); await installErrors(); },
      reload: async () => { await call("/refresh", {}); await updateUrl(); await installErrors(); },
      locator: (css) => locator({ css }),
      getByRole: (role, { name, exact } = {}) => locator({ role, ...(name ? { name: match(name, exact) } : {}) }),
      getByLabel: (label, { exact } = {}) => locator({ label: match(label, exact) }),
      getByText: (text, { exact } = {}) => locator({ text: match(text, exact) }),
      evaluate: (fn, arg) => execute(`return (${fn.toString()})(arguments[0]);`, [arg]),
      screenshot: async ({ path }) => writeFile(path, Buffer.from(await call("/screenshot"), "base64")),
      // La única intercepción usada por este recorrido simula un envío fallido antes de llegar al servidor.
      route: async () => execute("window.__qaFetch=window.fetch;let failed=false;window.fetch=function(input,init){if(!failed&&init?.body&&JSON.parse(init.body).action==='complete'){failed=true;return Promise.reject(new TypeError('QA conexión interrumpida'));}return window.__qaFetch.call(this,input,init);};"),
      unroute: async () => execute("if(window.__qaFetch)window.fetch=window.__qaFetch;return null;"),
    };
    return { version: () => started.capabilities.browserVersion, newContext: async () => context, close: async () => { try { const errors = await execute("return window.__qaErrors??[];").catch(() => []); for (const error of errors) for (const fn of listeners) fn(new Error(error)); await call("", undefined, "DELETE"); } finally { driver.kill("SIGTERM"); } } };
  } catch (error) { driver.kill("SIGTERM"); throw error; }
}
