const fs=require('fs'), path=require('path'),{pathToFileURL}=require('url');
const {chromium}=require('C:/Users/diego/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const project=path.dirname(__dirname),source=path.join(project,'.revision-trasera');
const viewer=path.join(project,'EBOX270-D1 - Visor 3D.html');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1130,height:815},reducedMotion:'reduce',offline:true});
 p.on('pageerror',e=>{console.error(e);process.exitCode=1;});
 if(process.argv.includes('export')){
   await p.goto('about:blank');
   for(const f of ['three.js','model.js'])await p.addScriptTag({path:path.join(source,f)});
   const exporter=fs.readFileSync(path.join(source,'exporter.js'),'utf8')
      .replace(/import\s*\{([\s\S]*?)\}\s*from 'three';/,'const {$1} = THREE;')
      .replace(/import \{ decompress \}[^;]+;/,'').replace('export { GLTFExporter };','window.GLTFExporter=GLTFExporter;');
   await p.addScriptTag({content:exporter});
   const model=await p.evaluate(async()=>{
      const {root}=buildEbox(THREE);const scene=new THREE.Scene();scene.name='PC montado';
      root.scale.setScalar(.001);scene.add(root);
      const binary=await new GLTFExporter().parseAsync(scene,{binary:true,maxTextureSize:2048});
      return new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([binary]));});
   });
   fs.writeFileSync(path.join(__dirname,'montaje.glb'),Buffer.from(model,'base64'));
   console.log('Modelo exportado');
 }
 await p.goto(pathToFileURL(viewer).href);
 await p.waitForFunction(()=>document.querySelector('#horizontes-ebox').dataset.estado==='listo');
 const ver=process.argv.includes('antes')?['rear','service']:['placa','rear','service','closed','gpu','cooler','open','cableado'];
 for(const id of ver){
   await p.locator('[data-vista="'+id+'"]').click();
   await p.waitForTimeout(450);
   await p.screenshot({path:path.join(__dirname,(process.argv.includes('antes')?'antes-':'nueva-')+id+'.jpg'),quality:88});
 }
 console.log('Vistas correctas',ver.join(', '));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
