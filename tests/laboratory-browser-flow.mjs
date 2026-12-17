import assert from "node:assert/strict";
import { verifyContactUI } from "./contact-browser-flow.mjs";
import { ids } from "./ecosystem-db.mjs";

export async function verifyLaboratoryUI({browser,gateway,app,out,organization,batteryId,token,writeFile}) {
 const errors=[];
 async function frameLab(p){await p.evaluate(()=>{const h=document.getElementById("laboratory-title");if(h)window.scrollTo({top:h.getBoundingClientRect().top+window.scrollY-120,behavior:"instant"});});}

 const rootSession=await gateway.session(ids.root);
 async function contextFor(session,viewport){const context=await browser.newContext({viewport,ignoreHTTPSErrors:true,reducedMotion:"reduce"});await context.addInitScript(({session,key})=>localStorage.setItem(key,JSON.stringify(session)),{session,key:`microrealidades:microhub:auth:${gateway.origin}`});return context;}
 const desktop=await contextFor(rootSession,{width:1440,height:1000}),page=await desktop.newPage();page.on("pageerror",e=>errors.push(e.message));
 page.on("framenavigated",frame=>{if(frame===page.mainFrame())console.log("UI route "+new URL(frame.url()).pathname+new URL(frame.url()).search);});
 try{
  await page.goto(app+"/microhub/admin?tab=laboratory");
  assert.equal(new URL(page.url()).pathname,"/microtalento");
  await page.getByRole("heading",{name:/Revisar, probar y/}).waitFor();
  await page.screenshot({path:out+"/microtalento-escritorio.png"});
  await page.getByLabel("Crear prototipo desde un instrumento").selectOption("personalidad_trabajo");
  await page.getByRole("button",{name:"Guardar copia de trabajo",exact:true}).click();
  await page.getByLabel("Nombre del prototipo").waitFor();
  const prototypeId=await page.getByLabel("Prototipos guardados").inputValue();
  await page.getByLabel("Nombre del prototipo").fill("Prototipo sintético de auditoría móvil");
  await page.getByLabel("Enunciado",{exact:true}).fill("Enunciado sintético para revisar la interfaz.");
  await page.getByLabel("Motivo de esta revisión").fill("Revisión de software con datos exclusivamente sintéticos.");
  await page.getByRole("button",{name:"Guardar nueva revisión",exact:true}).click();
  await page.getByRole("status").filter({hasText:/Revisión 2 guardada/}).waitFor();
  await page.getByRole("button",{name:"Probar",exact:true}).click();
  await page.getByRole("radio",{name:"De acuerdo",exact:true}).check();
  await page.getByText(/Respuesta original: 4. Valor ajustado: 4/).waitFor();
  await page.getByRole("button",{name:"Estadísticas",exact:true}).click();
  await page.getByRole("button",{name:"Generar muestra sintética",exact:true}).click();
  await page.getByRole("heading",{name:"Revisar el comportamiento",exact:true}).waitFor();
  await page.getByLabel("Mostrar curva normal de referencia").first().check();
  await page.screenshot({path:out+"/laboratorio-estadisticas-desktop.png"});
  await page.getByRole("button",{name:"Generar muestra sintética",exact:true}).click();
  await page.getByLabel("Muestra B",{exact:true}).locator("option").nth(2).waitFor({state:"attached"});
  const comparisonIds=await page.getByLabel("Muestra B",{exact:true}).locator("option").evaluateAll(options=>options.map(o=>o.value).filter(Boolean));
  assert.notEqual(comparisonIds[0],comparisonIds[1]);
  await page.getByLabel("Muestra A",{exact:true}).selectOption(comparisonIds[0]);
  await page.getByLabel("Muestra B",{exact:true}).selectOption(comparisonIds[1]);
  await page.getByRole("button",{name:"Comparar A → B",exact:true}).click();
  await page.getByText(/Incluye simulaciones: comparación del software/).waitFor();
  await page.getByRole("button",{name:"Psicometría",exact:true}).click();
  await page.getByRole("heading",{name:/pt01 · revisión de ítem 2/}).waitFor();
  await page.getByRole("button",{name:/Analizar pt01 en/}).first().click();
  await page.getByText("Alfa sin este ítem",{exact:true}).waitFor();
  await page.getByText("Aplicaciones del banco operativo",{exact:true}).click();
  await page.getByRole("button",{name:"Consultar número de aplicaciones",exact:true}).click();
  await page.getByText("Bloqueadas o retiradas",{exact:true}).waitFor();
  await frameLab(page);await page.screenshot({path:out+"/laboratorio-psicometria.png"});
  await page.getByRole("button",{name:"Perfiles",exact:true}).click();
  await page.getByLabel("Plantilla de perfil",{exact:true}).selectOption({index:1});
  await page.getByRole("button",{name:"Guardar plantilla de perfil",exact:true}).click();
  await page.getByLabel("Nombre del perfil",{exact:true}).fill("Gerencia sintética · QA");
  await page.waitForFunction(()=>Array.from(document.querySelectorAll("button")).some(b=>b.textContent==="Herramientas"&&b.disabled));
  assert.equal(await page.getByRole("button",{name:"Herramientas",exact:true}).isDisabled(),true);
  await page.getByLabel("Motivo de revisión del recurso",{exact:true}).fill("Ajuste de un perfil ficticio para comprobar el laboratorio.");
  await page.getByRole("button",{name:"Guardar revisión del recurso",exact:true}).click();
  await page.getByRole("status").filter({hasText:/Recurso guardado · revisión 2/}).waitFor();
  await frameLab(page);await page.screenshot({path:out+"/laboratorio-perfiles.png"});
  await page.getByRole("button",{name:"Herramientas",exact:true}).click();
  await page.getByRole("button",{name:"Guardar plantilla de herramienta",exact:true}).click();
  await page.getByLabel("Nombre del recurso",{exact:true}).waitFor();
  const rubric=page.getByRole("region",{name:"Ensayo de la rúbrica",exact:true});
  for(const select of await rubric.locator("select").all())await select.selectOption("4");
  await rubric.getByText(/Media ponderada: 4.00/).waitFor();
  await rubric.getByRole("button",{name:"Reiniciar ensayo",exact:true}).click();
  await rubric.getByText(/Media ponderada: pendiente/).waitFor();
  const download=page.waitForEvent("download");await page.getByRole("button",{name:"Descargar rúbrica CSV sin valoraciones",exact:true}).click();assert.match((await download).suggestedFilename(),/tool-rubrica-r1.csv/);
  await frameLab(page);await page.screenshot({path:out+"/laboratorio-herramientas.png"});
  await page.getByRole("tab",{name:/Administración/}).click();
  await page.getByRole("heading",{name:/Administrar el ecosistema/}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("seccion"),"administracion");
  await page.getByRole("tab",{name:/Fiabilidad · Interno/}).click();
  await page.getByRole("heading",{name:/Fiabilidad y/}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("seccion"),"fiabilidad");
  await page.getByRole("tab",{name:/Laboratorio/}).click();
  await page.getByLabel("Prototipos guardados").selectOption(prototypeId);
  assert.equal(await page.getByLabel("Nombre del prototipo").inputValue(),"Prototipo sintético de auditoría móvil");
  await writeFile(out+"/laboratory-prototype.json",JSON.stringify({id:prototypeId,revision:2,syntheticOnly:true},null,2));
  for(const width of [320,390,768]){
   const mobile=await contextFor(rootSession,{width,height:844}),p=await mobile.newPage();p.on("pageerror",e=>errors.push(e.message));
   try{
    await p.goto(app+"/microhub");
    const nav=p.getByRole("navigation",{name:"Navegación principal",exact:true});
    if(width<980)await p.getByRole("button",{name:"Abrir menú",exact:true}).click();
    await p.screenshot({path:`${out}/microtalento-menu-${width}.png`});
    await nav.getByRole("link",{name:"Microtalento",exact:true}).click();
    await p.getByRole("tab",{name:/Laboratorio/}).waitFor();
    await p.screenshot({path:`${out}/microtalento-inicio-${width}.png`});
    await p.getByRole("tab",{name:/Laboratorio/}).click();
    await p.getByRole("heading",{name:/Revisar, probar y/}).waitFor();
    await p.getByLabel("Prototipos guardados").selectOption(prototypeId);await p.getByLabel("Nombre del prototipo").waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`laboratorio ${width}px desborda`);
    if(width<700)assert.equal(await p.getByLabel("Ir a una herramienta").isVisible(),true);
    await p.getByRole("button",{name:"Estadísticas",exact:true}).click();
    await p.getByLabel("Muestras guardadas de esta revisión").selectOption({index:1});
    await p.getByRole("heading",{name:"Revisar el comportamiento",exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`estadísticas ${width}px desbordan`);
    await p.getByRole("heading",{name:"Revisar el comportamiento",exact:true}).scrollIntoViewIfNeeded();
    await p.screenshot({path:`${out}/laboratorio-mobile-${width}.png`});
    await p.getByRole("button",{name:"Perfiles",exact:true}).click();
    await p.getByLabel("Perfiles guardados",{exact:true}).selectOption({index:1});
    await p.getByLabel("Nombre del perfil",{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`perfiles ${width}px desbordan`);
    await p.screenshot({path:`${out}/perfiles-mobile-${width}.png`});
    await p.getByRole("button",{name:"Herramientas",exact:true}).click();
    await p.getByLabel("Herramientas guardadas",{exact:true}).selectOption({index:1});
    await p.getByLabel("Nombre del recurso",{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`herramientas ${width}px desbordan`);
   }finally{await mobile.close();}
  }
  const response=await fetch(app+"/api/evaluaciones/recruiter",{method:"POST",headers:{authorization:`Bearer ${token}`,"x-microhub-workspace":organization.workspace_id,"content-type":"application/json"},body:JSON.stringify({action:"create-session",batteryId})});
  assert.equal(response.status,200);const disposable=(await response.json()).session;
  const professionalSession=await gateway.session(ids.professional),professional=await contextFor(professionalSession,{width:390,height:844}),p=await professional.newPage();
  try{
   await p.goto(app+"/microtalento");
   const completed=(await gateway.db.query("select codigo from sesiones_evaluacion where reclutador_id=$1 and estado='completado' limit 1",[ids.professional])).rows[0];
   if(completed){
    await p.getByRole("button",{name:"Ver resultados y PDF",exact:true}).click();
    await p.getByRole("heading",{name:"Resultados y reportes",exact:true}).waitFor();
    const report=p.locator(".super-battery-list>article").filter({hasText:completed.codigo});
    const reportId=(await gateway.db.query("select id from sesiones_evaluacion where codigo=$1",[completed.codigo])).rows[0].id;
    await verifyContactUI({page:p,row:report,sessionId:reportId,code:completed.codigo,gateway,out,writeFile});
    const opened=p.waitForResponse(r=>r.url().includes("/api/evaluaciones/pdf?")&&r.status()===200);
    await report.getByRole("button",{name:"Ver PDF",exact:true}).click();
    assert.equal((await (await opened).body()).subarray(0,5).toString(),"%PDF-");
    const dialog=p.getByRole("dialog",{name:`PDF de ${completed.codigo}`,exact:true});await dialog.waitFor();
    assert.ok((await dialog.getByRole("link",{name:"Abrir PDF en otra pestaña",exact:true}).getAttribute("href")).startsWith("blob:"));
    await dialog.getByText("Tu PDF está listo.",{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await p.screenshot({path:out+"/talento-mobile-pdf.png"});
    await p.setViewportSize({width:1024,height:900});
    assert.ok((await dialog.locator("iframe").getAttribute("src")).startsWith("blob:"));
    await p.setViewportSize({width:390,height:844});
    await dialog.getByRole("button",{name:"Cerrar PDF",exact:true}).click();
    assert.equal(await dialog.count(),0);
    const downloaded=p.waitForResponse(r=>r.url().includes("/api/evaluaciones/pdf?")&&r.status()===200);
    await report.getByRole("button",{name:/Descargar PDF/}).click();
    assert.equal((await (await downloaded).body()).subarray(0,5).toString(),"%PDF-");
    await p.goto(app+"/microhub/evaluaciones");assert.equal(new URL(p.url()).pathname,"/microtalento");await p.getByRole("button",{name:"Ver resultados y PDF",exact:true}).click();
    await p.getByRole("heading",{name:"Resultados y reportes",exact:true}).waitFor();
    await p.getByRole("button",{name:"Volver a preparar batería",exact:true}).click();
    await p.getByText("Nueva batería",{exact:true}).waitFor();
    await p.goto(app+"/microtalento");
    console.log("PDF UI OK: acceso desde configuración, vista privada móvil, descarga y ruta independiente");
   }
   await p.getByLabel("Ir a una herramienta").selectOption("sessions");
   await p.waitForURL("**/microtalento?seccion=aplicaciones");
   await p.getByRole("heading",{name:"Seguimiento de aplicaciones",exact:true}).waitFor();
   const row=p.locator(".super-battery-list>article").filter({hasText:disposable.codigo});await row.waitFor();
   await verifyContactUI({page:p,row,sessionId:disposable.id,code:disposable.codigo,gateway,out,writeFile});
   await row.getByRole("button",{name:"Retirar liga sin uso",exact:true}).click();await row.getByRole("button",{name:"Confirmar retiro sin uso",exact:true}).click();
   await p.getByText(/Liga sin uso retirada/).waitFor();assert.equal(await row.count(),0);
   await p.getByLabel("Mostrar ligas retiradas").check();await row.getByText(/Liga retirada · folio conservado/).waitFor();
   assert.equal(await p.getByRole("tab",{name:/Laboratorio/}).count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"seguimiento móvil desborda");
   await p.screenshot({path:out+"/talento-mobile-retiro.png"});
   await p.goto(app+"/microtalento?seccion=laboratorio");await p.getByRole("heading",{name:"Acceso restringido.",exact:true}).waitFor();
   assert.equal(await p.getByRole("heading",{name:/Revisar, probar y/}).count(),0);
  }catch(error){await p.screenshot({path:out+"/professional-failure.png"}).catch(()=>{});await writeFile(out+"/professional-failure.txt",await p.locator("body").innerText().catch(()=>""));throw error;}finally{await professional.close();}
  assert.deepEqual(errors,[]);
  const visitor=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});
  try{
   const anonymous=await visitor.newPage();await anonymous.goto(app+"/microtalento?seccion=resultados");
   await anonymous.getByRole("heading",{name:/Entra a tu Microtalento/}).waitFor();
   await anonymous.getByRole("link",{name:"Ingresar",exact:true}).last().click();
   await anonymous.waitForURL("**/ingresar?next=**");
   assert.equal(new URL(anonymous.url()).searchParams.get("next"),"/microtalento?seccion=resultados");
  }finally{await visitor.close();}
  console.log("Laboratorio UI OK: revisiones, simulación, estadística, 320/390/768px, permisos y retiro de liga");
 }catch(error){await page.screenshot({path:out+"/laboratory-failure.png"}).catch(()=>{});await writeFile(out+"/laboratory-failure.txt",page.url()+"\n"+await page.locator("body").innerText().catch(()=>""));throw error;}finally{await desktop.close();}
}
