// Captura cuadros del visor de PC-2027 con un reloj virtual: Edge sin ventana, por CDP.
//   node captura.mjs <guion.mjs> <salida_dir>
// El guion exporta `escenas`: [{nombre, n, w, h, preparar(js), cuadro(i) -> js}] y el capturador
// avanza el reloj 1/30 s por cuadro, ejecuta el js de cada cuadro y guarda un JPG del canvas.
import {spawn} from 'node:child_process';
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';

const AQUI = dirname(fileURLToPath(import.meta.url));
const [guionArg, salida, soloArg] = process.argv.slice(2);
const {escenas, W = 1840, H = 1035} = await import(pathToFileURL(resolve(guionArg)).href);
const solo = soloArg ? soloArg.split(',') : null;

// Copia del visor con el visor a mano (window.__viewer).
const src = readFileSync(process.env.VISOR ?? join(AQUI, '..', '..', 'index.html'), 'utf8');
const html = src.replace("mountUI(mountViewer(THREE, document.getElementById('horizontes-ebox')));",
  "window.__viewer = mountViewer(THREE, document.getElementById('horizontes-ebox')); mountUI(window.__viewer);");
if (html === src) throw new Error('no encontré el arranque del visor');
const html2 = html.replace('window.__aire = modoAire;', 'window.__aire = modoAire; window.__rgb = modoRgb;');
if (html2 === html) throw new Error('no encontré __aire');
// La explosión sin cambiar de vista: así el encuadre no salta al abrir y cerrar el equipo.
const html3 = html2.replace('let explosion = 0, explosionMeta = 0, explosionE = 0;',
  'let explosion = 0, explosionMeta = 0, explosionE = 0; window.__explotar = v => { explosionMeta = v; despertar(); };');
if (html3 === html2) throw new Error('no encontré la explosión');
const pagina = join(tmpdir(), 'pc2027-visor-captura.html');
writeFileSync(pagina, html3);

const RELOJ = `(() => {
  let ahora = 1000; const cola = []; let id = 0;
  performance.now = () => ahora;
  const D0 = Date.now(); Date.now = () => D0 + ahora;
  window.requestAnimationFrame = cb => { cola.push([++id, cb]); return id; };
  window.cancelAnimationFrame = i => { const k = cola.findIndex(x => x[0] === i); if (k >= 0) cola.splice(k, 1); };
  window.__avanzar = ms => { ahora += ms; const l = cola.splice(0); for (const [, cb] of l) { try { cb(ahora); } catch (e) { console.error(e); } } };
  const css = document.createElement('style');
  css.textContent = 'body *:not(canvas):not(main):not(#horizontes-ebox){visibility:hidden!important} canvas{visibility:visible!important} #horizontes-ebox{background:#000!important}';
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(css));
})();`;

const port = 9361;
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(tmpdir(), 'pc2027-captura')}`, `--window-size=${W},${H}`, '--ignore-gpu-blocklist', '--enable-gpu',
  '--use-angle=d3d11', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-background-timer-throttling', 'about:blank'], {stdio: 'ignore'});
let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(250);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map();
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') console.error('[page]', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.error('[error]', m.params.args.map(a => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
const js = async expr => {
  const r = await send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true});
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {source: RELOJ});
await send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: 1, mobile: false});
await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]});

async function cargar() {
  await send('Page.navigate', {url: pathToFileURL(pagina).href + '?depurar'});
  for (let i = 0; i < 200; i++) { await sleep(100); if (await js('!!window.__viewer && !!window.__avanzar').catch(() => false)) break; }
  for (let i = 0; i < 20; i++) await js('__avanzar(33.333)');
  await js(`__viewer.setMargenes({l:0,r:0,t:0,b:0}, true); __avanzar(33.333)`);
  console.log('gl:', await js(`(() => { const g = __escena.renderer.getContext(); const d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; })()`));
}

for (const esc of escenas) {
  if (solo && !solo.includes(esc.nombre)) continue;
  await cargar();
  const dir = join(salida, esc.nombre); mkdirSync(dir, {recursive: true});
  if (esc.preparar) await js(esc.preparar);
  for (let i = 0; i < (esc.calentar ?? 30); i++) await js('__avanzar(33.333)');
  const t0 = Date.now();
  for (let i = 0; i < esc.n; i++) {
    if (esc.cuadro) await js(esc.cuadro(i));
    await js(`__avanzar(${esc.ms ?? 33.333})`);
    const s = await send('Page.captureScreenshot', {format: 'jpeg', quality: 92});
    writeFileSync(join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(s.result.data, 'base64'));
  }
  console.log(esc.nombre, esc.n, 'cuadros', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
await send('Browser.close').catch(() => {});
edge.kill();
process.exit(0);
