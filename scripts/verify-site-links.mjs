import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {createTsLoader} from "../tests/load-typescript.mjs";
import {evaluationGateway,QA_PUBLIC_KEY,QA_SERVICE_KEY} from "../tests/ecosystem-gateway.mjs";
const out=process.env.E2E_OUTPUT??"/private/tmp/microtalento-site-qa",app="http://127.0.0.1:4892";
await mkdir(out,{recursive:true});const gateway=await evaluationGateway(4881,app),logs=[],report={syntheticOnly:true,routes:[],anonymousApi:[],viewports:[],errors:[]};
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","4892"],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:gateway.origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:QA_PUBLIC_KEY,SUPABASE_SECRET_KEY:QA_SERVICE_KEY},stdio:["ignore","pipe","pipe"]});server.stdout.on("data",x=>logs.push(x.toString()));server.stderr.on("data",x=>logs.push(x.toString()));let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(app+"/ingresar")).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 const queue=["/","/proyectos","/microhub","/microtalento","/publicaciones","/blog","/ingresar","/registro","/micro-id","/micro-id/recuperar","/evaluaciones","/evaluaciones-psicometricas","/microhub/evaluaciones","/proyectos/cerebro","/proyectos/bolitas-de-emocion"],seen=new Set();
 while(queue.length&&seen.size<100){const path=queue.shift();if(seen.has(path))continue;seen.add(path);const r=await fetch(app+path),html=await r.text();report.routes.push({path,status:r.status,finalPath:new URL(r.url).pathname});assert.equal(r.status,200,path);
  if(!r.headers.get("content-type")?.includes("text/html"))continue;
  for(const m of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)){const url=new URL(m[1].replaceAll("&amp;","&"),app);if(url.origin!==app||url.pathname.startsWith("/api/")||url.pathname.startsWith("/evaluacion/"))continue;const target=url.pathname+url.search;if(!seen.has(target))queue.push(target);}
 }
 for(const path of ["/api/evaluaciones/recruiter","/api/evaluaciones/pdf?sessionId=00000000-0000-4000-8000-000000000000","/api/evaluaciones/contacto?sessionId=00000000-0000-4000-8000-000000000000","/api/admin/laboratorio","/api/admin/fiabilidad"]){const r=await fetch(app+path);report.anonymousApi.push({path,status:r.status});assert.equal(r.status,401,path);}
 assert.equal((await fetch(app+"/pagina-qa-que-no-existe")).status,404);
 const {chromium}=await import(process.env.E2E_PLAYWRIGHT_MODULE);browser=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});
 for(const width of [320,390,768,1440]){const c=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"}),p=await c.newPage();p.on("pageerror",e=>report.errors.push(e.message));await p.goto(app);const nav=p.getByRole("navigation",{name:"Navegación principal",exact:true});if(width<980)await p.getByRole("button",{name:"Abrir menú",exact:true}).click();
  for(const name of ["Inicio","Proyectos","MicroHub","Microtalento","Publicaciones"]){const a=nav.getByRole("link",{name,exact:true});assert.ok(await a.isVisible(),`${name} ${width}`);}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`navbar ${width}`);await p.screenshot({path:`${out}/nav-${width}.png`});report.viewports.push({width,passed:true});await c.close();
 }
 const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:"reduce"}),p=await context.newPage();p.on("pageerror",e=>report.errors.push(e.message));
 await p.goto(app+"/proyectos/bolitas-de-emocion");await p.getByRole("button",{name:"Comenzar",exact:true}).click();
 const {EMOTIONS}=createTsLoader()("lib/emotions/data.ts"),seenEmotions=new Set();
 for(let round=0;round<8;round++){
  const heading=p.locator('h2[tabindex="-1"]:visible');await heading.waitFor();const name=(await heading.textContent()).trim(),emotion=EMOTIONS.find(e=>e.name===name);assert.ok(emotion,name);seenEmotions.add(name);
  const options=p.getByRole("group",{name:"Elige una bolita",exact:true}).getByRole("button");assert.equal(await options.count(),3);
  const names=await options.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("aria-label"))),index=names.findIndex(n=>n.endsWith(emotion.imageDescription));assert.ok(index>=0);
  if(round===0){await options.nth((index+1)%3).click();await p.getByText(/Esa también tiene su propia historia/).waitFor();}
  await options.nth(index).click();await p.getByRole("button",{name:"Continuar sin representarla",exact:true}).click();await p.getByRole("button",{name:round===7?"Terminar el recorrido":"Continuar",exact:true}).click();
 }
 assert.equal(seenEmotions.size,8);await p.getByRole("button",{name:"Volver a jugar",exact:true}).click();await p.getByRole("group",{name:"Elige una bolita",exact:true}).waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);report.emotions={rounds:8,retry:true,restart:true,passed:true};await context.close();
 const atlas=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:"reduce"}),a=await atlas.newPage();a.on("pageerror",e=>report.errors.push(e.message));await a.goto(app+"/proyectos/cerebro");await a.getByRole("heading",{name:"Cerebro.",exact:true}).waitFor();const use2d=a.getByRole("button",{name:"Usar vista 2D",exact:true});if(await use2d.count())await use2d.click();await a.getByLabel("Buscar anatomía",{exact:true}).fill("hipocampo");await a.getByRole("group",{name:"Estructuras anatómicas",exact:true}).getByRole("button",{name:"Hipocampo",exact:true}).click();assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);report.brain={anatomySearch:true,selection:true,passed:true};await atlas.close();
 assert.deepEqual(report.errors,[]);console.log(`QA pública: ${report.routes.length} rutas/enlaces internos, cinco API privadas y cuatro anchos aprobados.`);
}catch(e){report.failure=e.message;throw e;}finally{if(browser)await browser.close();server.kill("SIGTERM");await new Promise(r=>server.exitCode!==null?r():server.once("exit",r));await gateway.close();await writeFile(out+"/report.json",JSON.stringify(report,null,2));await writeFile(out+"/next-server.log",logs.join(""));}
