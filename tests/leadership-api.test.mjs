// Rutas reales y PostgreSQL con RLS real; solo Auth y almacenamiento son transportes locales.
import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { evaluationGateway, QA_PUBLIC_KEY, QA_SERVICE_KEY } from "./ecosystem-gateway.mjs";
import { asUser, ids } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";

test("liderazgo: liga privada, aplicación, calificación, PDF y aislamiento de punta a punta", async (t) => {
  const gateway = await evaluationGateway(0);
  // El puerto cero permite ejecutar la prueba sin colisionar con el navegador de QA.
  const origin = gateway.origin;
  Object.assign(process.env, { SUPABASE_URL: origin, NEXT_PUBLIC_SUPABASE_URL: origin, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: QA_PUBLIC_KEY, SUPABASE_SECRET_KEY: QA_SERVICE_KEY });
  const load = createTsLoader();
  const recruiter = load("app/api/evaluaciones/recruiter/route.ts");
  const candidate = load("app/api/evaluaciones/sesion/route.ts");
  const pdfRoute = load("app/api/evaluaciones/pdf/route.ts");
  const { currentBatteryPresets: batteryPresets } = load("lib/psychometric-battery-public.ts");
  const { CATALOGO } = load("lib/evaluacion/motor.ts");
  const { CLAVES_RESPUESTAS } = load("lib/evaluacion/claves-respuesta.ts");
  function answerSet(application) {
    const canonical = {}, wire = {};
    for (const item of application.items) {
      const original = CATALOGO[item.sourceTestId].items.find(source => source.id === item.id);
      const value = CLAVES_RESPUESTAS[item.sourceTestId]?.[item.id] ?? (original.tipo === "forced_choice" ? "C" : 3);
      canonical[item.id] = value;
      const label = original.opciones?.find(option => option.valor === value)?.etiqueta;
      wire[item.id] = item.options?.find(option => option.label === label)?.value ?? value;
    }
    return { canonical, wire };
  }
  const token = (await gateway.session(ids.professional)).access_token;
  const otherToken = (await gateway.session(ids.other)).access_token;
  const command = async (action, data) => (await asUser(gateway.db, ids.root, (tx) => tx.query("select micro_admin_command($1,$2) as result", [action, JSON.stringify(data)]))).rows[0].result;
  const request = (body, auth, workspace, cookie) => new Request("http://qa.invalid/api", { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${auth}` } : {}), ...(workspace ? { "x-microhub-workspace": workspace } : {}), ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
  const get = (sessionId, auth, workspace) => pdfRoute.GET(new Request(`http://qa.invalid/api/evaluaciones/pdf?sessionId=${sessionId}`, { headers: { ...(auth ? { authorization: `Bearer ${auth}` } : {}), ...(workspace ? { "x-microhub-workspace": workspace } : {}) } }));
  const org = await command("organization.create", { name: "Liderazgo sintético QA" });
  await command("membership.set", { organization_id: org.id, workspace_id: org.workspace_id, email: "professional@example.invalid", role: "professional" });
  const contract = await command("contract.create", { organization_id: org.id, kind: "trial", modules: ["microtalento"] });
  const postRecruiter = (body, auth = token) => recruiter.POST(request(body, auth, org.workspace_id));
  let created, started, cookie, answers;
  try {
    await t.test("rechaza bancos desconocidos, duplicados y tiempos inválidos", async () => {
      for (const tests of [[{ prueba_id: "inventado" }], [{ prueba_id: "clinical-liderazgo_coordinacion_v1" }, { prueba_id: "clinical-liderazgo_coordinacion_v1" }], [{ prueba_id: "clinical-liderazgo_coordinacion_v1", tiempo_limite_seg: 0 }]]) assert.equal((await postRecruiter({ action: "create-battery", tests })).status, 400);
      assert.equal((await postRecruiter({ action: "create-battery", tests: [{ prueba_id: "clinical-liderazgo_coordinacion_v1" }] }, otherToken)).status, 403);
    });
    await t.test("guarda las cuatro secciones y crea una única liga con token", async () => {
      const preset = batteryPresets.find((p) => p.id === "liderazgo-coordinacion-sucursal-v2");
      const response = await postRecruiter({ action: "create-battery", name: "Coordinación ficticia", classification: "custom", totalMinutes: preset.totalMinutes, tests: preset.tests });
      assert.equal(response.status, 200, await response.clone().text());
      const { battery } = await response.json();
      assert.equal(battery.pruebas.length, 4);
      assert.equal(battery.pruebas[0].tiempo_limite_seg, 1200);
      const link = await postRecruiter({ action: "create-session", batteryId: battery.id });
      assert.equal(link.status, 200, await link.clone().text());
      created = await link.json();
      const url = new URL(created.sharePath, "https://example.invalid");
      assert.equal(url.search, "");
      assert.equal(url.pathname, `/evaluacion/${created.session.codigo}/acceso/${created.session.access_token}`);
      assert.equal(created.session.baterias.pruebas.length, 4);
    });
    const startBody = () => ({ action: "start", code: created.session.codigo, accessToken: created.session.access_token, name: "Candidatura sintética", age: 32, company: "Institución ficticia" });
    await t.test("verifica la liga antes de capturar datos sin iniciar, consumir ni alterar la sesión", async () => {
      const before = (await gateway.db.query("select * from sesiones_evaluacion where id=$1", [created.session.id])).rows[0];
      for (const accessToken of [undefined, "incorrecto"]) assert.equal((await candidate.POST(request({ action: "check", code: created.session.codigo, accessToken }))).status, 403);
      for (let i = 0; i < 3; i++) {
        const response = await candidate.POST(request({ action: "check", code: created.session.codigo, accessToken: created.session.access_token }));
        assert.equal(response.status, 200);
        assert.match(response.headers.get("set-cookie"), /^mt_access_/);
        assert.match(response.headers.get("set-cookie"), /HttpOnly/);
        assert.equal(response.headers.get("cache-control"), "no-store");
        assert.deepEqual(await response.json(), { ok: true, code: created.session.codigo, status: "creado" });
      }
      assert.deepEqual((await gateway.db.query("select * from sesiones_evaluacion where id=$1", [created.session.id])).rows[0], before);
    });
    await t.test("la cookie privada permite continuar sin query y no admite claves incorrectas ni otro código", async () => {
      const response = await candidate.POST(request({ action: "check", code: created.session.codigo, accessToken: created.session.access_token }));
      const accessCookie = response.headers.get("set-cookie").split(";")[0];
      assert.equal((await candidate.POST(request({ action: "check", code: created.session.codigo }, null, null, accessCookie))).status, 200);
      assert.equal((await candidate.POST(request({ action: "check", code: created.session.codigo, accessToken: "incorrecto" }, null, null, accessCookie))).status, 403);
      assert.equal((await candidate.POST(request({ action: "check", code: created.session.codigo }, null, null, accessCookie.replace("mt_access_", "otro_access_")))).status, 403);
      assert.equal((await candidate.POST(request(null))).status, 400);
      assert.equal((await candidate.POST(request({ action: "check", code: created.session.codigo, accessToken: {} }))).status, 400);
    });
    await t.test("protege la liga y permite retomar solo en el navegador autorizado", async () => {
      for (const accessToken of [undefined, "incorrecto"]) assert.equal((await candidate.POST(request({ ...startBody(), accessToken }))).status, 403);
      const response = await candidate.POST(request(startBody()));
      assert.equal(response.status, 200, await response.clone().text());
      started = await response.json();
      cookie = response.headers.get("set-cookie").split(";")[0];
      assert.equal(started.battery.pruebas.length, 4);
      assert.equal((await candidate.POST(request(startBody()))).status, 409);
      assert.equal((await candidate.POST(request({...startBody(),name:"Otro candidato ficticio"}, null, null, cookie))).status, 200);
      assert.notEqual((await gateway.db.query("select candidato_nombre from sesiones_evaluacion where id=$1",[started.sessionId])).rows[0].candidato_nombre,"Otro candidato ficticio");
      assert.equal((await get(started.sessionId, token, org.workspace_id)).status, 409);
    });
    await t.test("avance respaldado, privacidad, recuperación y concurrencia sin sobrescribir",async()=>{
      const partial=Object.fromEntries(Object.entries(answerSet(started).wire).slice(0,3));
      const progress=(values,revision,c=cookie)=>candidate.POST(request({action:"progress",code:created.session.codigo,accessToken:created.session.access_token,sessionId:started.sessionId,responses:values,draftRevision:revision},null,null,c));
      assert.equal((await progress(partial,0,"")).status,409);
      assert.equal((await progress({...partial,extra:"X"},0)).status,400);
      const result=await progress(partial,0);assert.equal(result.status,200,await result.clone().text());assert.equal((await result.json()).draftRevision,1);
      assert.equal((await progress({},0)).status,409);
      const resumed=await (await candidate.POST(request(startBody(),null,null,cookie))).json();assert.deepEqual(resumed.draftResponses,partial);assert.equal(resumed.draftRevision,1);
      await assert.rejects(asUser(gateway.db,ids.professional,tx=>tx.query("select * from micro_candidate_drafts")));
      const attempts=await Promise.all([progress(partial,1),progress(partial,1)]);assert.equal(attempts.filter(r=>r.status===200).length,1);
    });
    const complete = (values, extras = {}) => candidate.POST(request({ action: "complete", code: created.session.codigo, accessToken: created.session.access_token, sessionId: started.sessionId, responses: values, ...extras }, null, null, cookie));
    await t.test("rechaza omisiones, valores fuera de rango, ítems extra y timeout falso", async () => {
      answers = answerSet(started).wire;
      assert.equal(Object.keys(answers).length, 120);
      const missing = { ...answers }; delete missing.lc01_v2;
      for (const [values, extras] of [[missing, {}], [missing, { timedOut: true }], [{ ...answers, lc01: "X" }, {}], [{ ...answers, pt01: 6 }, {}], [{ ...answers, extra: "B" }, {}]]) assert.equal((await complete(values, extras)).status, 400);
      assert.equal(gateway.objects.size, 0);
    });
    await t.test("fallar el almacenamiento conserva la aplicación y permite reintentar", async () => {
      const fetchOriginal = globalThis.fetch;
      try {
        globalThis.fetch = (url, init) => String(url).includes("/storage/v1/object/") && init?.method === "POST" ? Promise.resolve(new Response("{}", { status: 503 })) : fetchOriginal(url, init);
        assert.equal((await complete(answers)).status, 503);
      } finally { globalThis.fetch = fetchOriginal; }
      assert.equal((await gateway.db.query("select estado from sesiones_evaluacion where id=$1", [started.sessionId])).rows[0].estado, "en_progreso");
      assert.deepEqual((await gateway.db.query("select responses from micro_candidate_drafts where session_id=$1",[started.sessionId])).rows[0].responses,answers);
    });
    await t.test("califica en servidor, conserva respuestas y almacena un PDF íntegro de seis páginas", async () => {
      const response = await complete(answers, { globalScore: 1, testDurationsSeconds: Object.fromEntries(started.battery.pruebas.map((a) => [a.prueba_id, 600])) });
      assert.equal(response.status, 200, await response.clone().text());
      const result = await response.json();
      assert.equal(result.results.globalScore, 100);
      assert.equal(result.results.clinicalResult.ajusteGlobal, "no_aplica");
      const row = (await gateway.db.query("select estado,respuestas,resultados,pdf_path,pdf_hash from sesiones_evaluacion where id=$1", [started.sessionId])).rows[0];
      assert.deepEqual(row.respuestas, answerSet(started).canonical);
      assert.equal(row.estado, "completado");
      assert.equal(row.resultados.testDurationsSeconds.liderazgo_coordinacion_v2, 600);
      assert.equal(row.resultados.presentationVersion, 2);
      const pdf = gateway.objects.get(row.pdf_path).bytes;
      assert.equal(createHash("sha256").update(pdf).digest("hex"), row.pdf_hash);
      assert.equal((pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length, 6);
      const download = await get(started.sessionId, token, org.workspace_id);
      assert.equal(download.status, 200);
      assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);
      assert.equal((await complete({ ...answers, lc01: "A" })).status, 409);
      assert.equal((await candidate.POST(request(startBody(), null, null, cookie))).status, 409);
      assert.deepEqual((await gateway.db.query("select respuestas from sesiones_evaluacion where id=$1", [started.sessionId])).rows[0].respuestas, answerSet(started).canonical);
    });
    await t.test("la base impide reasignar, sobrescribir o borrar el histórico incluso con un error de servidor",async()=>{
      for(const query of ["update sesiones_evaluacion set candidato_nombre='Cambio no permitido' where id=$1","update sesiones_evaluacion set respuestas='{}' where id=$1","delete from sesiones_evaluacion where id=$1"] )await assert.rejects(gateway.db.query(query,[started.sessionId]));
      const row=(await gateway.db.query("select bateria_id from sesiones_evaluacion where id=$1",[started.sessionId])).rows[0];
      await assert.rejects(gateway.db.query("delete from baterias where id=$1",[row.bateria_id]));
      await assert.rejects(gateway.db.query("update baterias set pruebas='[]' where id=$1",[row.bateria_id]));
      assert.deepEqual((await gateway.db.query("select respuestas from sesiones_evaluacion where id=$1",[started.sessionId])).rows[0].respuestas,answerSet(started).canonical);
      const original=gateway.objects.get((await gateway.db.query("select pdf_path from sesiones_evaluacion where id=$1",[started.sessionId])).rows[0].pdf_path);
      const bytes=original.bytes;original.bytes=Buffer.from("corrupted");
      try{const download=await get(started.sessionId,token,org.workspace_id);assert.equal(download.status,200);assert.equal(Buffer.from(await download.arrayBuffer()).subarray(0,5).toString(),"%PDF-");}finally{original.bytes=bytes;}
    });
    await t.test("una aplicación vencida acepta datos parciales sin inventar un puntaje de liderazgo", async () => {
      const batteryResponse = await postRecruiter({ action: "create-battery", name: "Vencimiento sintético", totalMinutes: 1, tests: [{ prueba_id: "clinical-liderazgo_coordinacion_v1" }] });
      const { battery } = await batteryResponse.json();
      const { session } = await (await postRecruiter({ action: "create-session", batteryId: battery.id })).json();
      const initial = await candidate.POST(request({ action: "start", code: session.codigo, accessToken: session.access_token, name: "Parcial ficticio", age: 32 }));
      const partialCookie = initial.headers.get("set-cookie").split(";")[0];
      const partialApplication = await initial.json();
      const [partialItem, partialValue] = Object.entries(answerSet(partialApplication).wire)[0];
      const actualNow=Date.now;let response;
      try{Date.now=()=>actualNow()+120_000;response=await candidate.POST(request({action:"complete",code:session.codigo,accessToken:session.access_token,sessionId:session.id,responses:{[partialItem]:partialValue}},null,null,partialCookie));}finally{Date.now=actualNow;}
      assert.equal(response.status, 200, await response.clone().text());
      const { results } = await response.json();
      assert.equal(results.timedOut, true);
      assert.equal(results.globalScore, null);
      assert.equal(results.clinicalResult.resultadosPorPrueba[0].porcentaje, undefined);
      assert.match(results.clinicalResult.resultadosPorPrueba[0].interpretacion, /incompleto/);
    });
    await t.test("la batería normal de siete pruebas conserva su aplicación y genera nueve páginas", async () => {
      const preset = batteryPresets[0];
      const { battery } = await (await postRecruiter({ action: "create-battery", name: "Regresión normal ficticia", totalMinutes: preset.totalMinutes, tests: preset.tests })).json();
      const { session } = await (await postRecruiter({ action: "create-session", batteryId: battery.id })).json();
      const initial = await candidate.POST(request({ action: "start", code: session.codigo, accessToken: session.access_token, name: "Regresión ficticia", age: 32 }));
      const legacyCookie = initial.headers.get("set-cookie").split(";")[0];
      const values = answerSet(await initial.json()).wire;
      assert.equal(Object.keys(values).length, 204);
      const response = await candidate.POST(request({ action: "complete", code: session.codigo, accessToken: session.access_token, sessionId: session.id, responses: values }, null, null, legacyCookie));
      assert.equal(response.status, 200, await response.clone().text());
      assert.equal((await response.json()).results.clinicalResult.resultadosPorPrueba.length, 7);
      const pdf = Buffer.from(await (await get(session.id, token, org.workspace_id)).arrayBuffer());
      assert.equal((pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length, 9);
    });
    for (const [id, bank] of Object.entries(CATALOGO)) await t.test(`aplicación individual y actualización de versión: ${id}`, async () => {
      const { battery } = await (await postRecruiter({ action: "create-battery", name: "Individual sintética " + id, totalMinutes: 30, tests: [{ prueba_id: "clinical-" + id }] })).json();
      const { session } = await (await postRecruiter({ action: "create-session", batteryId: battery.id })).json();
      const initial = await candidate.POST(request({ action: "start", code: session.codigo, accessToken: session.access_token, name: "Individual ficticio", age: 32 }));
      const resume = initial.headers.getSetCookie().map((v) => v.split(";")[0]).join("; ");
      const values = answerSet(await initial.json()).wire;
      // Tras conceder acceso, el servidor puede recibir solo las cookies de primera parte.
      const response = await candidate.POST(request({ action: "complete", code: session.codigo, sessionId: session.id, responses: values }, null, null, resume));
      assert.equal(response.status, 200, await response.clone().text());
      const { results } = await response.json();
      assert.equal(results.total, bank.items.length);
      assert.equal(results.answered, bank.items.length);
      assert.equal(results.clinicalResult.resultadosPorPrueba.length, 1);
      assert.equal(results.dimensions[0].score, CLAVES_RESPUESTAS[id] ? 100 : 50);
      assert.ok(Object.values(results.clinicalResult.resultadosPorPrueba[0].puntuaciones).every((v) => Number.isFinite(v)));
      const pdf = Buffer.from(await (await get(session.id, token, org.workspace_id)).arrayBuffer());
      assert.equal((pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length, 3);
      assert.ok(pdf.toString("latin1").includes(Buffer.from("INTERPRETACIÓN", "latin1").toString("hex")));
    });
    await t.test("una liga v1 ya emitida conserva su banco y otra liga usa una copia v2 sin reescribir el histórico", async () => {
      const assignments = [{ prueba_id: "clinical-habilidades_conocimientos", orden: 1, tiempo_limite_seg: 900 }];
      const oldBattery = (await gateway.db.query("insert into baterias(nombre,reclutador_id,organization_id,workspace_id,clasificacion_puesto,tiempo_total_min,pruebas)values('Histórico QA',$1,$2,$3,'custom',30,$4) returning id", [ids.professional,org.id,org.workspace_id,JSON.stringify(assignments)])).rows[0];
      const oldSession = (await gateway.db.query("insert into sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id,estado)values('IB-900000',$1,$2,$3,$4,'creado') returning *", [oldBattery.id,ids.professional,org.id,org.workspace_id])).rows[0];
      const upgraded = await (await postRecruiter({ action: "create-session", batteryId: oldBattery.id })).json();
      assert.equal(upgraded.upgraded, true);
      assert.notEqual(upgraded.session.bateria_id, oldBattery.id);
      assert.equal(upgraded.session.baterias.pruebas[0].prueba_id, "clinical-habilidades_conocimientos_v2");
      assert.deepEqual((await gateway.db.query("select pruebas from baterias where id=$1", [oldBattery.id])).rows[0].pruebas, assignments);
      const start = await candidate.POST(request({action:"start",code:oldSession.codigo,accessToken:oldSession.access_token,name:"Histórico ficticio",age:32}));
      const application = await start.json();
      assert.equal(application.presentationVersion, 1);
      const resume = start.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ');
      const response = await candidate.POST(request({action:"complete",code:oldSession.codigo,accessToken:oldSession.access_token,sessionId:oldSession.id,responses:CLAVES_RESPUESTAS.habilidades_conocimientos},null,null,resume));
      assert.equal(response.status,200,await response.clone().text());
      assert.equal((await response.json()).results.globalScore,100);
    });
    await t.test("dos navegadores no pueden adjudicarse la misma liga y dos envíos no sobrescriben",async()=>{
      const {battery}=await (await postRecruiter({action:"create-battery",name:"Carrera sintética",tests:[{prueba_id:"clinical-personalidad_trabajo"}]})).json();
      const {session}=await (await postRecruiter({action:"create-session",batteryId:battery.id})).json();
      const starts=await Promise.all(["Persona sintética A","Persona sintética B"].map(name=>candidate.POST(request({action:"start",code:session.codigo,accessToken:session.access_token,name,age:32}))));
      assert.equal(starts.filter(r=>r.status===200).length,1);assert.equal(starts.filter(r=>r.status===409).length,1);
      const winner=starts.find(r=>r.status===200),cookie=winner.headers.get("set-cookie").split(";")[0],app=await winner.json();
      const payloads=[1,5].map(value=>Object.fromEntries(app.items.map(i=>[i.id,value])));
      const submissions=await Promise.all(payloads.map(responses=>candidate.POST(request({action:"complete",code:session.codigo,accessToken:session.access_token,sessionId:session.id,responses},null,null,cookie))));
      assert.equal(submissions.filter(r=>r.status===200).length,1);assert.equal(submissions.filter(r=>r.status===409).length,1);
      const saved=(await gateway.db.query("select respuestas,pdf_path,pdf_hash from sesiones_evaluacion where id=$1",[session.id])).rows[0];assert.deepEqual(saved.respuestas,payloads[submissions.findIndex(r=>r.status===200)]);
      assert.equal(createHash("sha256").update(gateway.objects.get(saved.pdf_path).bytes).digest("hex"),saved.pdf_hash);
    });
    await t.test("25 ligas concurrentes conservan folios y secretos únicos sin reutilización",async()=>{
      const {battery}=await (await postRecruiter({action:"create-battery",name:"Ligas masivas sintéticas",tests:[{prueba_id:"clinical-personalidad_trabajo"}]})).json();
      const responses=await Promise.all(Array.from({length:25},()=>postRecruiter({action:"create-session",batteryId:battery.id})));
      assert.ok(responses.every(r=>r.status===200));const rows=await Promise.all(responses.map(r=>r.json()));
      assert.equal(new Set(rows.map(r=>r.session.codigo)).size,25);assert.equal(new Set(rows.map(r=>r.session.access_token)).size,25);assert.equal(new Set(rows.map(r=>r.session.id)).size,25);
      assert.ok(rows.every(r=>r.session.estado==="creado"));
    });
    await t.test("el PDF exige sesión y permisos y bloquea servicios suspendidos", async () => {
      assert.equal((await get(started.sessionId)).status, 401);
      assert.equal((await get(started.sessionId, otherToken, org.workspace_id)).status, 403);
      await command("contract.update", { id: contract.id, status: "suspended" });
      assert.equal((await get(started.sessionId, token, org.workspace_id)).status, 403);
      assert.equal((await candidate.POST(request(startBody(), null, null, cookie))).status, 403);
      await command("contract.update", { id: contract.id, status: "active" });
      assert.equal((await get(started.sessionId, token, org.workspace_id)).status, 200);
    });
  } finally { await gateway.close(); }
});
