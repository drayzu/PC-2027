const {chromium}=require('C:/Users/diego/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path=require('path'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 const p=await browser.newPage({viewport:{width:1220,height:810},offline:true,reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const file=path.resolve(__dirname,'../EBOX270-D1 - Visor 3D.html');
 await p.goto(pathToFileURL(file).href);
 await p.waitForFunction(()=>document.querySelector('#horizontes-ebox').dataset.estado==='listo');
 await p.locator('[data-vista="placa"]').click();assert.equal(await p.locator('[data-vista="placa"]').getAttribute('aria-pressed'),'true');
 assert((await p.locator('.piezas-estado').innerText()).includes('6 de 25'));
 await p.keyboard.press('8');
 assert.equal(await p.locator('[data-vista="cableado"]').getAttribute('aria-pressed'),'true');
 assert((await p.locator('.piezas-estado').innerText()).includes('10 de 25'));
 await p.locator('[data-vista="closed"]').click();await p.locator('[data-herr="rgb"]').click();
 assert.equal(await p.locator('[data-herr="rgb"]').getAttribute('aria-pressed'),'true');await p.locator('[data-herr="rgb"]').click();
 await p.locator('[data-herr="pelicula"]').click();
 await p.waitForFunction(()=>document.querySelector('#horizontes-ebox').classList.contains('en-pelicula'));
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>!document.querySelector('#horizontes-ebox').classList.contains('en-pelicula'));
 await p.setViewportSize({width:375,height:800});
 await p.locator('[data-vista="placa"]').click();
 assert.equal(await p.locator('[data-vista="placa"]').getAttribute('aria-pressed'),'true');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.goto(pathToFileURL(path.join(__dirname,'inline.html')).href);
 const f=p.frameLocator('iframe'),sel=f.locator('select'),surface=f.locator('.escena-ebox');
 await sel.waitFor();await f.locator('canvas').waitFor();await f.locator('select option:checked[value="cooler"]').waitFor({state:'attached'});
 assert(await f.locator('.respaldo-ebox').isHidden());
 await sel.selectOption('placa');
 await f.locator('.respaldo-ebox').waitFor({state:'visible'});
 assert(await f.locator('.respaldo-ebox').evaluate(e=>e.complete&&e.naturalWidth>0));
 for(const key of ['patriot','hyper1','nvme','rear','closed','open','service','gpu','cooler']){await sel.selectOption(key);assert(await f.locator('.respaldo-ebox').isHidden());}
 await sel.selectOption('cableado');await f.locator('.respaldo-ebox').waitFor({state:'visible'});
 await f.locator('[data-op="left"]').click();assert(await f.locator('.respaldo-ebox').isHidden());
 await sel.selectOption('nvme');const before=await surface.screenshot();
 await f.locator('[data-op="right"]').click();const after=await surface.screenshot();
 assert(!before.equals(after),'Orbit did not change scene');
 await f.locator('[data-op="in"]').click();assert(!(await surface.screenshot()).equals(after),'Zoom did not change scene');
 assert.deepEqual(errors,[]);console.log('RGB, película, atajo 8, placa, cableado, móvil y las once vistas sin conexión: OK.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
