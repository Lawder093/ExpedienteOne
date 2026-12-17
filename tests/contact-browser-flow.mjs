import assert from "node:assert/strict";
export async function verifyContactUI({page,row,sessionId,code,gateway,out,writeFile}){
 const initialViewport=page.viewportSize();
 const before=(await gateway.db.query("select respuestas,resultados,pdf_path,pdf_hash,estado,candidato_nombre from sesiones_evaluacion where id=$1",[sessionId])).rows[0];
 await row.getByRole("button",{name:"Ficha de contacto",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Ficha de contacto",exact:true});await dialog.waitFor();
 await dialog.getByLabel("Nombre de contacto",{exact:true}).fill("Persona ficticia · Ficha QA");
 await dialog.getByLabel("Edad de contacto",{exact:true}).fill("38");
 await dialog.getByLabel("Pretensión económica · MXN netos mensuales",{exact:true}).fill("14000");
 await dialog.getByLabel("Lugar de origen",{exact:true}).fill("Ciudad ficticia");
 await dialog.getByLabel("Escolaridad",{exact:true}).fill("Licenciatura ficticia\nPosgrado en proceso");
 await dialog.getByLabel("Experiencia y situación laboral",{exact:true}).fill("Notas ficticias de seguimiento de reclutamiento.");
 await dialog.getByLabel("Referencias laborales",{exact:true}).fill("En proceso");
 await dialog.getByLabel("Psicometría · observaciones de seguimiento",{exact:true}).fill("Pendiente de revisión humana");
 await dialog.getByLabel("Motivo de actualización de la ficha",{exact:true}).fill("Registro sintético para QA de ficha.");
 await dialog.getByRole("button",{name:"Guardar ficha",exact:true}).click();
 await dialog.getByRole("status").filter({hasText:"Ficha guardada · revisión 1."}).waitFor();
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`ficha ${width}px desborda`);
  const overflow=await dialog.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,children:[...el.querySelectorAll("*")].filter(n=>n.getBoundingClientRect().right>el.getBoundingClientRect().right-12).map(n=>({tag:n.tagName,width:n.getBoundingClientRect().width,text:n.tagName==="LEGEND"?n.textContent:undefined})).slice(0,20)}));
  assert.equal(overflow.scrollWidth>overflow.width,false,`contenido de ficha ${width}px desborda: ${JSON.stringify(overflow)}`);
  await dialog.evaluate(el=>el.scrollTop=0);await page.screenshot({path:`${out}/ficha-${code}-${width}.png`});
 }
 const downloaded=page.waitForResponse(r=>r.url().includes("/api/evaluaciones/contacto?")&&r.url().includes("format=pdf")&&r.status()===200);
 await dialog.getByRole("button",{name:"Descargar ficha PDF",exact:true}).click();const response=await downloaded,bytes=await response.body();assert.equal(bytes.subarray(0,5).toString(),"%PDF-");assert.match(response.headers()["cache-control"],/private, no-store/);await writeFile(`${out}/ficha-${code}-sintetica.pdf`,bytes);
 await dialog.getByRole("button",{name:"Cerrar ficha",exact:true}).click();assert.equal(await dialog.count(),0);
 await row.getByRole("button",{name:"Ficha de contacto",exact:true}).click();await dialog.getByLabel("Nombre de contacto",{exact:true}).waitFor();assert.equal(await dialog.getByLabel("Nombre de contacto",{exact:true}).inputValue(),"Persona ficticia · Ficha QA");
 await page.keyboard.press("Tab");assert.equal(await page.evaluate(()=>Boolean(document.activeElement?.closest("dialog"))),true);
 await page.keyboard.press("Escape");assert.equal(await dialog.count(),0);
 assert.deepEqual((await gateway.db.query("select respuestas,resultados,pdf_path,pdf_hash,estado,candidato_nombre from sesiones_evaluacion where id=$1",[sessionId])).rows[0],before);
 if(initialViewport)await page.setViewportSize(initialViewport);
 console.log(`Ficha UI OK: ${code}, campos persistidos, PDF separado, teclado y 320/390/768px sin modificar respuestas`);
}
