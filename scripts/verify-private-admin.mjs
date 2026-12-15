// Solo QA local: cuenta y documentos ficticios. No conecta a producción.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { evaluationGateway, QA_PUBLIC_KEY, QA_SERVICE_KEY } from "../tests/ecosystem-gateway.mjs";
const { chromium } = await import(process.env.E2E_PLAYWRIGHT_MODULE);
const output = process.env.E2E_OUTPUT ?? "/private/tmp/private-admin-qa";
await mkdir(output,{recursive:true});
const app = "http://127.0.0.1:4902", gateway = await evaluationGateway(4881,app);
const server = spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","4902"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY},stdio:"ignore"});
let browser;
try {
  for(let i=0;i<100;i++){try{if((await fetch(app+'/ingresar')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  const session = await gateway.session(gateway.ids.root);
  const file = new FormData(); file.set('kind','informe'); file.set('file',new File(['%PDF-1.4\n% Documento sintetico de QA\n%%EOF'],'muestra.pdf'));
  assert.equal((await fetch(app+'/api/admin/fiabilidad',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`},body:file})).status,201);
  browser=await chromium.launch({headless:true,executablePath:process.env.E2E_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  const observations=[];
  for(const width of [320,390]){
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
    await context.addInitScript(({session,key})=>localStorage.setItem(key,JSON.stringify(session)),{session,key:`microrealidades:microhub:auth:${gateway.origin}`});
    const page=await context.newPage(); const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(app+'/microhub/admin');
    await page.getByRole('button',{name:'Fiabilidad · Interno',exact:true}).click();
    await page.getByRole('button',{name:'Descargar informe interno',exact:true}).waitFor();
    assert.equal(await page.locator('#reliability-heading').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.locator('#reliability-heading').scrollIntoViewIfNeeded();
    await page.screenshot({path:`${output}/fiabilidad-${width}-encabezado.png`});
    await page.getByLabel(/Archivo ·/).scrollIntoViewIfNeeded();
    await page.screenshot({path:`${output}/fiabilidad-${width}-carga.png`});
    await page.getByRole('button',{name:'Descargar informe interno',exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:`${output}/fiabilidad-${width}-documentos.png`});
    assert.deepEqual(errors,[]); observations.push({width,headingCount:1,horizontalOverflow:false,errors});
    await context.close();
  }
  await writeFile(output+'/mobile-layout.json',JSON.stringify(observations,null,2));
  console.log('Panel privado verificado con ventanas móviles iniciales de 320 y 390 px.');
}finally{if(browser)await browser.close();server.kill('SIGTERM');await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));await gateway.close();}
