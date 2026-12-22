// Motor del visor: renderer, estudio, cámara con transiciones suaves entre vistas, piezas que se
// pueden mostrar, ocultar, aislar y resaltar, selección con el puntero y captura PNG.
// La interfaz (paneles, lista, atajos) vive en ui.js y se comunica con esto mediante la API devuelta.
// El modo RGB (LED encendidos, halo y giro de las aspas) vive en rgb.js; el modo película, en pelicula.js;
// la simulación del flujo de aire, en aire.js.
function mountViewer(T, app) {
  const stage = app.querySelector('.escena-ebox'), canvas = stage.querySelector('canvas');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: false, powerPreference: 'high-performance'});
  } catch (err) { return null; }
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NoToneMapping; // el revelado va en imagen.js
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 1, 6500);
  const {root, pieces, rgb} = buildEbox(T); scene.add(root);

  // Entorno de estudio en coma flotante: degradados amplios que se reflejan en el metal y el vidrio.
  const EW = 1024, EH = 512, data = new Float32Array(EW * EH * 4);
  const boxes = [[-2.02,.65,.66,.60,3.2,[.98,.99,1.0]],[.65,.36,.49,.70,2.7,[1,.96,.91]],[2.68,.47,.20,.7,3.6,[.86,.93,1]],[-.25,1.19,1.1,.15,2.9,[1,1,1]]];
  for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) {
    const lon = (x / EW - .5) * Math.PI * 2, lat = (y / EH - .5) * Math.PI;
    const color = [.115 + .08 * Math.sin(lat), .126 + .08 * Math.sin(lat), .143 + .08 * Math.sin(lat)];
    for (const [a, b, sw, sh, energy, hue] of boxes) {
      const delta = Math.atan2(Math.sin(lon - a), Math.cos(lon - a));
      const light = energy * Math.exp(-Math.pow(delta / sw, 6) - Math.pow((lat - b) / sh, 6));
      for (let i = 0; i < 3; i++) color[i] += light * hue[i];
    }
    // Tiras inclinadas alrededor del equipo: al girar, un brillo diagonal cruza los cristales.
    const giro = ((lon - lat * .55 - .30) / (Math.PI / 3)); const dt = (giro - Math.round(giro)) * (Math.PI / 3);
    const tira = Math.exp(-Math.pow(dt / .045, 4)) + Math.exp(-Math.pow((dt - .085) / .014, 2)) * .7;
    const alto = .95 * tira * Math.exp(-Math.pow((lat - .02) / .42, 6));
    color[0] += alto * .93; color[1] += alto * .97; color[2] += alto;
    // Rebote del piso claro del estudio: levanta lo que mira hacia abajo.
    const rebote = .5 * Math.exp(-Math.pow((lat + 1.25) / .55, 4));
    color[0] += rebote; color[1] += rebote * 1.02; color[2] += rebote * 1.08;
    data.set([...color, 1], (y * EW + x) * 4);
  }
  const env = new T.DataTexture(data, EW, EH, T.RGBAFormat, T.FloatType);
  env.mapping = T.EquirectangularReflectionMapping; env.needsUpdate = true;
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; pm.dispose(); env.dispose();
  const estudio = [new T.HemisphereLight(0xf3f7ff, 0x979080, .57)]; scene.add(estudio[0]);
  function direct(x, y, z, color, energy) {
    const l = new T.DirectionalLight(color, energy); l.position.set(x, y, z); l.target.position.set(0, 235, 0); scene.add(l, l.target); estudio.push(l); return l;
  }
  const key = direct(400, 760, 660, 0xfff5e9, 1.75); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left: -380, right: 380, top: 380, bottom: -380, near: 150, far: 1700});
  key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .50; key.shadow.bias = -.00018;
  const imagen = crearImagen(T, {renderer, scene, camera, key});
  direct(-400, 480, 200, 0xdce9ff, .98); direct(240, 380, -540, 0xe3edff, .85);
  direct(-700, 560, -280, 0xc9dcff, .55); // contraluz frío: separa la silueta del fondo oscuro
  const shadeW = 660, shadeH = 400;
  const shadeCanvas = document.createElement('canvas'); shadeCanvas.width = 256; shadeCanvas.height = 256;
  const ctx = shadeCanvas.getContext('2d'), img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.abs(((x + .5) / 256 - .5) * shadeW), v = Math.abs(((y + .5) / 256 - .5) * shadeH);
    const ambiente = .38 * Math.exp(-((u / 230)**4 + (v / 127)**4));
    const du = Math.max(0, Math.abs(u - PIES_ALPHARD.x) - 11), dv = Math.max(0, Math.abs(v - PIES_ALPHARD.z) - 13);
    const contacto = .64 * Math.exp(-((du / 12)**2 + (dv / 11)**2));
    img.data[(y * 256 + x) * 4 + 3] = Math.round(255 * (ambiente + contacto * (1 - ambiente)));
  }
  ctx.putImageData(img, 0, 0);
  const shadow = new T.Mesh(new T.PlaneGeometry(shadeW, shadeH), new T.MeshBasicMaterial({map: new T.CanvasTexture(shadeCanvas), transparent: true, depthWrite: false, toneMapped: false}));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -.3, 0); shadow.renderOrder = -4; scene.add(shadow);

  // ── Piezas ─────────────────────────────────────────────────────────────────────────────────────
  // Cada pieza recibe copias propias de sus materiales para poder atenuarla o resaltarla sin tocar
  // las demás (model.js comparte materiales entre piezas).
  root.updateMatrixWorld(true);
  const MICRO = /^(Acero pintado|ABS|Interior|Alphard|Cubierta|Tapas de ranura|Radeon · (placa|carenado|biseles)|GameMax · (cubierta|marco|hombros)|G20A · polímero|Xilence · (carcasa|panel)|Crucial BX500 · plástico|HyperX)/;
  const parts = [], byKey = new Map(), pickables = [], caja = new T.Box3(), copias = new Map(); // copias: material de model.js → sus copias
  for (const [k, group] of Object.entries(pieces)) {
    caja.setFromObject(group);
    const box = caja.isEmpty() ? new T.Box3(new T.Vector3(-20, 130, -20), new T.Vector3(20, 170, 20)) : caja.clone();
    const mats = [];
    const propio = m => {
      const c = m.clone();
      c.userData.base = {opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite,
        emissive: c.emissive ? c.emissive.clone().multiplyScalar(c.emissiveIntensity ?? 1) : null};
      if (c.emissive) { c.emissive.copy(c.userData.base.emissive); c.emissiveIntensity = 1; }
      if (c.userData.cristalTemplado || c.userData.acrilicoTransparente) {
        // El brillo de los bordes gana presencia con un ángulo rasante.
        const acrilico = c.userData.acrilicoTransparente;
        const opacidad = acrilico ? '.46 + 2.1 * pow(angulo,3.0)' : '.82 + 3.3 * pow(angulo,4.0)';
        c.customProgramCacheKey = () => acrilico ? 'acrilico-angular' : 'vidrio-angular';
        c.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
float angulo = 1.0 - clamp(abs(dot(normalize(vViewPosition), normal)),0.0,1.0);
diffuseColor.a = min(1.0, diffuseColor.a * (${opacidad}));${acrilico ? '' : `
// El reflejo del estudio no se atenúa con la transparencia: solo lo que se ve a través.
// Los paneles grandes se comprimen para que el cristal no se vuelva lechoso.
vec3 brilloVidrio = reflectedLight.indirectSpecular;
brilloVidrio /= 1.0 + 14.0 * max(brilloVidrio.r, max(brilloVidrio.g, brilloVidrio.b));
outgoingLight = totalDiffuse + brilloVidrio / max(diffuseColor.a, .06);`}
#include <opaque_fragment>`);
        };
      } else if (c.userData.espectroLed) {
        const faseLed = {value: 0};
        const difusor = !!c.userData.barridoAspas;
        c.userData.faseLed = faseLed;
        c.customProgramCacheKey = () => difusor ? 'rgb-difusor' : 'rgb-aro';
        c.onBeforeCompile = shader => {
          shader.uniforms.faseLed = faseLed;
          shader.fragmentShader = 'uniform float faseLed;\n' + shader.fragmentShader
            .replace('#include <color_fragment>', `
float tonoLed = fract(vColor.r + faseLed);
vec3 ondaLed = clamp(abs(mod(tonoLed*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0);
vec3 espectro = pow(mix(vec3(.34),ondaLed,.91),vec3(1.7));
${difusor ? 'diffuseColor.rgb *= espectro;' : ''}`)
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= espectro;');
        };
      }
      else if (c.isMeshStandardMaterial && !c.transparent && !c.map && MICRO.test(c.name)) {
        // Pintura en polvo y plástico texturado: un relieve de décimas de milímetro y un brillo que varía apenas.
        // Se desvanece cuando el grano es más chico que un píxel, para que no centellee.
        c.customProgramCacheKey = () => 'micro';
        c.onBeforeCompile = shader => {
          shader.vertexShader = 'varying vec3 vLocal;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvLocal=(modelMatrix*vec4(transformed,1.)).xyz;');
          shader.fragmentShader = `varying vec3 vLocal;
float azar3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ruido3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(azar3(i),azar3(i+vec3(1,0,0)),f.x),mix(azar3(i+vec3(0,1,0)),azar3(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(azar3(i+vec3(0,0,1)),azar3(i+vec3(1,0,1)),f.x),mix(azar3(i+vec3(0,1,1)),azar3(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + shader.fragmentShader
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=.86+.28*ruido3(vLocal*.045+7.);')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float pie=length(fwidth(vLocal)),ver=1.-smoothstep(.08,.28,pie);
  if(ver>0.){ vec3 q=vLocal*4.2;float h=ruido3(q)+.5*ruido3(q*2.1);
    vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);
    vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*.016*ver;normal=normalize(abs(det)*normal+g); } }`);
        };
      }
      if (!copias.has(m)) copias.set(m, []); copias.get(m).push(c);
      mats.push(c); return c;
    };
    group.traverse(o => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(propio) : propio(o.material);
      o.userData.pieza = k;
      if (!o.material.userData?.barridoAspas) pickables.push(o);
    });
    const p = {key: k, name: group.name || k, group, box, alpha: 1, goal: 1, glow: 0, glowGoal: 0, glowColor: new T.Color(), mats};
    parts.push(p); byKey.set(k, p);
  }
  function aplicarAlfa(p) {
    const a = p.alpha, solido = a > .999;
    p.group.visible = a > .003;
    for (const m of p.mats) {
      const b = m.userData.base, tr = b.transparent || !solido;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
      m.opacity = b.opacity * a; m.depthWrite = b.depthWrite && solido;
    }
  }
  const tinte = new T.Color();
  function aplicarBrillo(p) {
    for (const m of p.mats) {
      const b = m.userData.base; if (!b.emissive) continue;
      m.emissive.copy(b.emissive);
      if (p.glow > 0) m.emissive.add(tinte.copy(p.glowColor).multiplyScalar(.07 * p.glow));
    }
  }

  const modoRgb = rgb && typeof crearModoRgb === 'function'
    ? crearModoRgb(T, {scene, rgb, parts, copias, estudio, quieto, aplicarBrillo, giraOtro: () => !!(modoAire && modoAire.gira)}) : null;
  const modoAire = typeof crearModoAire === 'function' ? crearModoAire(T, {scene, parts, alCambio: d => emitir('aire', d), rotores: rgb ? rgb.rotores : [], quieto}) : null;
  if (/[?&]depurar/.test(location.search)) { window.__aire = modoAire; window.__escena = {T, imagen, root, pieces, scene, camera, renderer}; }

  // ── Vistas ─────────────────────────────────────────────────────────────────────────────────────
  // t: punto al que mira la cámara · a: giro (yaw) · b: elevación · f/w: alto y ancho que deben caber.
  const ventiladores = ['techo0','techo1','techo2','lado0','lado1','trasero','rojoInf'];
  const vistas = {
    closed: {t: [0, 245, 0], a: .70, b: .102, f: 600, w: 595},
    open: {t: [-8, 250, 8], a: .59, b: .12, f: 545, w: 600, ocultar: ['glassSide', 'glassFront']},
    service: {t: [-9, 245, -60], a: -2.96, b: .13, f: 550, w: 590, ocultar: ['service']},
    rear: {t: [-212, 245, 0], a: -Math.PI / 2, b: .045, f: 600, w: 300},
    // Perfil: de frente al cristal lateral y a la altura del equipo, como un plano de elevación.
    perfil: {t: [0, 245, 0], a: 0, b: .02, f: 560, w: 560},
    // Contrapicado: la toma de producto, baja y por la esquina de los cristales.
    contrapicado: {t: [10, 262, 8], a: .5, b: -.3, f: 590, w: 590},
    // Sin chasis: las piezas flotan en su sitio, sin caja ni cristales.
    sinchasis: {t: [-5, 245, -5], a: .78, b: .2, f: 610, w: 640,
      solo: ['board','cpu','hyper1','hyper2','patriot','nvme','cooler','gpu','psu','wd','bx','mx','cablesTraseros',...ventiladores,'loom']},
    gpu: {t: [-66, 228, 1], a: .28, b: -.88, f: 214, w: 372, solo: ['gpu']},
    cooler: {t: [-66, 331.5, 17], a: 1.06, b: .33, f: 196, w: 210, solo: ['cooler']},
    placa: {t: [-84, 303, -57], a: .40, b: .14, f: 307, w: 310, solo: ['board','cpu','patriot','hyper1','hyper2','nvme']},
    cableado: {t: [0, 240, -10], a: .73, b: .16, f: 560, w: 610, solo: ['chassis','roofIO','dustTop','loom','psu',...ventiladores]},
    // Explosión: cada pieza se aparta de su sitio por donde saldría al desarmar el equipo.
    explosion: {t: [0, 240, 0], a: .82, b: .3, f: 880, w: 1000, explotar: true},
    // Rayos X: el material de bordes de la película, quieto y en menta.
    rayos: {t: [0, 245, 0], a: .98, b: .26, f: 640, w: 650, rayos: true}
  };
  // Hacia dónde (mm) se aparta cada pieza en la vista explosionada.
  const EXPLOSION = {
    glassSide: [0, 0, 170], glassFront: [170, 0, 0], service: [0, 0, -170],
    dustTop: [0, 172, 0], roofIO: [0, 69, -58],
    techo0: [0, 110, 0], techo1: [0, 110, 0], techo2: [0, 110, 0], lado0: [0, 0, 100], lado1: [0, 0, 100],
    trasero: [-90, 0, 0], rojoInf: [60, 0, 110], cablesTraseros: [-80, 0, 0],
    cooler: [0, 30, 100], cpu: [0, 0, 52], hyper1: [0, 48, 28], hyper2: [0, 48, 28], patriot: [0, 48, 28],
    nvme: [0, -8, 46], gpu: [0, -16, 122], psu: [0, -10, -140], wd: [0, 0, 130], bx: [0, -12, 105], mx: [0, 0, 85]
  };
  let explosion = 0, explosionMeta = 0, explosionE = 0;
  const cajaTmp = new T.Box3();
  // La caja de una pieza donde está ahora (desplazada si el equipo está explosionado).
  const cajaActual = p => p.off && explosionE ? cajaTmp.copy(p.box).translate(aux3.copy(p.off).multiplyScalar(explosionE)) : p.box;
  const aux3 = new T.Vector3();
  for (const p of parts) { p.base = p.group.position.clone(); p.off = EXPLOSION[p.key] ? new T.Vector3(...EXPLOSION[p.key]) : null; }
  function aplicarExplosion() {
    const e = explosionE = explosion < .5 ? 4 * explosion ** 3 : 1 - Math.pow(-2 * explosion + 2, 3) / 2;
    for (const p of parts) if (p.off) p.group.position.copy(p.base).addScaledVector(p.off, e);
  }
  const chasis = byKey.get('chassis');
  if (chasis) { // la trasera se encuadra con las medidas reales del chasis, por si cambia la geometría
    const c = chasis.box.getCenter(new T.Vector3()), s = chasis.box.getSize(new T.Vector3());
    Object.assign(vistas.rear, {t: [chasis.box.min.x, c.y, c.z], f: s.y * 1.24, w: s.z * 1.3});
  }

  const limitar = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ZMIN = .45, ZMAX = 4.2, BMAX = 1.48;
  const cam = {t: new T.Vector3(), a: 0, b: 0, f: 400, w: 400, z: 1};
  const foto = () => ({t: cam.t.clone(), a: cam.a, b: cam.b, f: cam.f, w: cam.w, z: cam.z});
  const deVista = v => ({t: new T.Vector3(...v.t), a: v.a, b: v.b, f: v.f, w: v.w, z: v.z ?? 1});
  const fijar = s => { cam.t.copy(s.t); cam.a = s.a; cam.b = s.b; cam.f = s.f; cam.w = s.w; cam.z = s.z; };
  const cercano = (desde, hacia) => desde + Math.atan2(Math.sin(hacia - desde), Math.cos(hacia - desde));
  const suave = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  let vuelo = null, vista = 'closed', auto = false, inercia = {a: 0, b: 0};
  // Giro con las flechas: mientras hay una flecha pulsada la velocidad sube suave hasta su tope;
  // al soltar, la inercia la frena. Así mantener la tecla gira parejo y un toque da un empujón corto.
  let teclas = {a: 0, b: 0};
  const GIRO_TECLA = {a: 1.55, b: .9};
  // Mientras corre, la película maneja la cámara y las piezas; el puntero y las vistas quedan quietos.
  const pelicula = typeof crearPelicula === 'function' ? crearPelicula(T, {parts, byKey, cam, encuadre, aplicarAlfa, modoRgb, renderer, scene, camera, quieto, compilar: () => imagen.compilar(),
    emitir: d => emitir('pelicula', d), alEstado: () => emitirEstado()}) : null;
  // Encendido de la entrada: a oscuras, los ventiladores parten uno por uno y el estudio aparece detrás.
  let encendido = null;
  const terminarEncendido = () => { if (encendido) { encendido = null; modoRgb.penumbra = 0; } };
  const depurar = /[?&]depurar/.test(location.search);
  // Paralaje: con el mouse, la cámara se inclina apenas hacia el puntero y los brillos corren por el vidrio.
  const par = {a: 0, b: 0, ma: 0, mb: 0};
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || quieto.matches || depurar || enPelicula()) return;
    par.ma = -(e.clientX / innerWidth - .5) * .11; par.mb = (e.clientY / innerHeight - .5) * .055; despertar();
  }, {passive: true});
  const enPelicula = () => !!(pelicula && pelicula.activa);

  function volar(destino, ms) {
    const to = {...destino, t: destino.t.clone(), a: cercano(cam.a, destino.a)};
    inercia = {a: 0, b: 0};
    if (quieto.matches || !ms) { fijar(to); vuelo = null; despertar(); emitir('reposo'); return; }
    const from = foto();
    const giro = Math.abs(to.a - from.a) + Math.abs(to.b - from.b), tramo = from.t.distanceTo(to.t);
    vuelo = {from, to, t0: performance.now(), ms, arco: Math.min(.2, giro * .06 + tramo / 2600)};
    despertar();
  }
  const duracion = destino => limitar(820 + 300 * (Math.abs(cercano(cam.a, destino.a) - cam.a) + Math.abs(destino.b - cam.b)) + cam.t.distanceTo(destino.t) * 1.3, 700, 1700);

  // Encuadre de un conjunto de piezas desde el ángulo actual, midiendo su caja en el plano de la cámara.
  function encuadre(keys, a = cam.a, b = cam.b) {
    const box = new T.Box3();
    for (const k of keys) { const p = byKey.get(k); if (p) box.union(cajaActual(p)); }
    if (box.isEmpty()) return null;
    const c = box.getCenter(new T.Vector3());
    const fwd = new T.Vector3(-Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b));
    const der = new T.Vector3().crossVectors(fwd, new T.Vector3(0, 1, 0)).normalize(), arr = new T.Vector3().crossVectors(der, fwd).normalize();
    let ancho = 0, alto = 0; const q = new T.Vector3();
    for (let i = 0; i < 8; i++) {
      q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c);
      ancho = Math.max(ancho, Math.abs(q.dot(der))); alto = Math.max(alto, Math.abs(q.dot(arr)));
    }
    return {t: c, a, b, f: Math.max(36, alto * 2.36), w: Math.max(36, ancho * 2.36), z: 1};
  }
  function encuadreDePieza(keys) {
    const {a, b}=destinoActual();
    if(keys.length===1&&keys[0]==='roofIO')return encuadre(keys,.29,1.10);
    if(keys.length===1&&keys[0]==='dustTop')return encuadre(keys,.59,1.12);
    return encuadre(keys,a,b);
  }

  // ── Visibilidad ────────────────────────────────────────────────────────────────────────────────
  const ocultas = new Set(); let ocultasVista = new Set(), aislado = null, camPrevia = null;
  function refrescar(instantaneo) {
    for (const p of parts) {
      p.goal = (ocultas.has(p.key) || ocultasVista.has(p.key) || (aislado && !aislado.has(p.key))) ? 0 : 1;
      if (instantaneo || quieto.matches) { p.alpha = p.goal; aplicarAlfa(p); }
    }
    renderer.shadowMap.needsUpdate = true; despertar(); emitirEstado();
  }
  let sobre = new Set(), elegida = null;
  // Brillo de pieza en el acento de la interfaz: más tenue al pasar, más firme al elegir.
  // Un menta lavado: aclara la pieza en vez de pintarla.
  const cSobre = new T.Color(0xb8f2e2).multiplyScalar(.65), cElegida = new T.Color(0xb8f2e2);
  function refrescarBrillo() {
    for (const p of parts) {
      const s = sobre.has(p.key), e = p.key === elegida;
      p.glowGoal = s || e ? 1 : 0;
      if (s) p.glowColor.copy(cSobre); else if (e) p.glowColor.copy(cElegida);
    }
    despertar();
  }

  // ── Márgenes: el modelo se centra en el área que dejan libre los paneles ────────────────────────
  const margen = {l: 0, r: 0, t: 0, b: 0}, margenMeta = {...margen};
  function encuadrar(W, H) {
    const fw = Math.max(60, W - margen.l - margen.r), fh = Math.max(60, H - margen.t - margen.b);
    const hLibre = Math.max(cam.f, cam.w * fh / fw) / cam.z, h = hLibre * H / fh;
    const r = h / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))), ca = cam.a + par.a, cb = limitar(cam.b + par.b, -BMAX, BMAX), ce = Math.cos(cb);
    camera.position.set(cam.t.x + r * Math.sin(ca) * ce, cam.t.y + r * Math.sin(cb), cam.t.z + r * Math.cos(ca) * ce);
    camera.lookAt(cam.t);
    camera.aspect = W / H; camera.near = Math.max(4, r - 900); camera.far = r + 1500;
    camera.setViewOffset(W, H, (margen.r - margen.l) / 2, (margen.b - margen.t) / 2, W, H);
    camera.updateProjectionMatrix();
  }
  let medida = '';
  // Lo que imagen.js necesita saber del momento: cuánto piso y halo hay, y si es una radiografía (sin revelar).
  const ambiente = () => {
    const rx = !!(pelicula && pelicula.radiografia);
    return {piso: rx ? 0 : (chasis ? chasis.alpha : 1) * (pelicula ? pelicula.piso : 1), halo: .16 + (modoRgb ? modoRgb.halo : 0), led: modoRgb ? modoRgb.nivel : 0, crudo: rx, contacto: shadow, anima: !muestra};
  };
  let muestra = 0, refinando = false; // muestras acumuladas con todo quieto
  function render() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const dpr = imagen.dpr(window.devicePixelRatio || 1), m = W + 'x' + H + '@' + dpr;
    if (m !== medida) { renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); medida = m; }
    encuadrar(W, H); imagen.pintar(muestra, ambiente());
  }

  // ── Bucle: solo anima mientras hay algo en movimiento ──────────────────────────────────────────
  let raf = 0, ultimo = 0, arrastrando = false, primero = true;
  function despertar() { refinando = false; if (!raf) raf = requestAnimationFrame(tick); }
  let compilado = depurar; // los shaders se compilan antes del primer cuadro, para que la entrada no salte
  function tick(now) {
    raf = 0; if (!compilado) return;
    const transcurrido = ultimo ? (now - ultimo) / 1000 : 1 / 60;
    const dt = Math.min(.05, transcurrido);
    ultimo = now;
    let activo = false;
    if (enPelicula()) { if (pelicula.paso(dt)) activo = true; }
    else if (vuelo) {
      const k = Math.min(1, (now - vuelo.t0) / vuelo.ms), e = suave(k), {from, to} = vuelo;
      cam.t.lerpVectors(from.t, to.t, e);
      cam.a = from.a + (to.a - from.a) * e; cam.b = from.b + (to.b - from.b) * e;
      cam.f = from.f + (to.f - from.f) * e; cam.w = from.w + (to.w - from.w) * e;
      cam.z = (from.z + (to.z - from.z) * e) * (1 - vuelo.arco * Math.sin(Math.PI * k));
      if (k >= 1) { vuelo = null; emitir('reposo'); } else activo = true;
    } else if (!arrastrando) {
      if (teclas.a || teclas.b) {
        const k = 1 - Math.exp(-dt * 8);
        inercia.a += (teclas.a * GIRO_TECLA.a - inercia.a) * k; inercia.b += (teclas.b * GIRO_TECLA.b - inercia.b) * k;
        cam.a += inercia.a * dt; cam.b = limitar(cam.b + inercia.b * dt, -BMAX, BMAX); activo = true;
      } else if (Math.abs(inercia.a) + Math.abs(inercia.b) > .004) {
        cam.a += inercia.a * dt; cam.b = limitar(cam.b + inercia.b * dt, -BMAX, BMAX);
        const d = Math.exp(-dt * 5.2); inercia.a *= d; inercia.b *= d; activo = true;
        if (Math.abs(inercia.a) + Math.abs(inercia.b) <= .004) emitir('reposo');
      }
      if (auto) { cam.a += dt * .2; activo = true; }
    }
    if (enPelicula()) par.ma = par.mb = 0;
    for (const [v, m] of [['a', 'ma'], ['b', 'mb']]) {
      const d = par[m] - par[v]; if (!d) continue;
      if (Math.abs(d) < .0004) par[v] = par[m]; else { par[v] += d * (1 - Math.exp(-dt * 4)); activo = true; }
    }
    if (encendido) {
      encendido.t += dt; activo = true;
      modoRgb.penumbra = 1 - suave(limitar((encendido.t - 1.9) / 2.6, 0, 1));
      if (encendido.t > 4.6) terminarEncendido();
    }
    let sombras = false;
    for (const p of parts) {
      if (p.alpha !== p.goal) {
        const paso = dt / .42;
        p.alpha = p.goal > p.alpha ? Math.min(p.goal, p.alpha + paso) : Math.max(p.goal, p.alpha - paso);
        aplicarAlfa(p); sombras = true; if (p.alpha !== p.goal) activo = true;
      }
      if (p.glow !== p.glowGoal) {
        const paso = dt / (quieto.matches ? .001 : .2);
        p.glow = p.glowGoal > p.glow ? Math.min(p.glowGoal, p.glow + paso) : Math.max(p.glowGoal, p.glow - paso);
        aplicarBrillo(p); if (p.glow !== p.glowGoal) activo = true;
      }
    }
    if (explosion !== explosionMeta && !enPelicula()) {
      const paso = dt / 1.25;
      explosion = quieto.matches ? explosionMeta : explosionMeta > explosion ? Math.min(explosionMeta, explosion + paso) : Math.max(explosionMeta, explosion - paso);
      aplicarExplosion(); sombras = true; if (explosion !== explosionMeta) activo = true;
    }
    const rx = !!(pelicula && pelicula.rayos && !enPelicula());
    if (rx) pelicula.alfasRayos();
    const base = chasis ? chasis.alpha : (aislado ? 0 : 1);
    shadow.material.opacity = base * (pelicula ? pelicula.piso : 1); shadow.visible = base > .003 && !rx;
    if (sombras) renderer.shadowMap.needsUpdate = true;
    if (modoRgb && modoRgb.paso(dt, Math.min(.75, transcurrido))) activo = true;
    if (modoAire && modoAire.paso(dt)) activo = true;
    for (const k in margen) {
      const d = margenMeta[k] - margen[k];
      if (!d) continue;
      if (Math.abs(d) < .5 || quieto.matches) margen[k] = margenMeta[k];
      else { margen[k] += d * (1 - Math.exp(-dt * 7.5)); activo = true; }
    }
    muestra = activo || !refinando ? 0 : muestra + 1;
    if (activo && imagen.medir(transcurrido)) medida = '';
    render(); emitir('cuadro');
    if (primero) { primero = false; emitir('listo'); }
    if (activo) despertar();
    else if (muestra < imagen.muestras) { refinando = true; if (!raf) raf = requestAnimationFrame(tick); }
    else ultimo = 0;
  }

  // ── Eventos hacia la interfaz ──────────────────────────────────────────────────────────────────
  const oyentes = {};
  function emitir(n, d) { for (const f of oyentes[n] || []) f(d); }
  function emitirEstado() { emitir('estado', api.estado); }

  // ── Puntero: arrastrar gira, dos dedos o la rueda acercan, un toque elige y el doble clic aísla ─
  const rayo = new T.Raycaster(), ndc = new T.Vector2();
  function elegirEn(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
    rayo.setFromCamera(ndc, camera);
    const visibles = pickables.filter(o => { const p = byKey.get(o.userData.pieza); return p.goal === 1 && p.alpha > .5; });
    for (const h of rayo.intersectObjects(visibles, false)) {
      const b = h.object.material.userData && h.object.material.userData.base;
      if (b && b.transparent && b.opacity < .5) continue; // se mira a través del cristal
      return h.object.userData.pieza;
    }
    return null;
  }
  const punteros = new Map(); let pellizco = 0, inicio = null, movido = false, ultimoMov = 0;
  const separacion = () => { const [a, b] = Array.from(punteros.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
  let pasarPend = null, pasarRaf = 0;
  function pasar(x, y) {
    pasarPend = x == null ? null : {x, y};
    if (!pasarRaf) pasarRaf = requestAnimationFrame(() => {
      pasarRaf = 0; const p = pasarPend;
      emitir('sobre', p ? {key: elegirEn(p.x, p.y), x: p.x, y: p.y} : {key: null});
    });
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button > 0 || enPelicula()) return;
    canvas.setPointerCapture(e.pointerId);
    punteros.set(e.pointerId, {x: e.clientX, y: e.clientY, t: performance.now()});
    if (punteros.size === 1) { inicio = {x: e.clientX, y: e.clientY}; movido = false; }
    else { movido = true; pellizco = separacion(); }
    arrastrando = true; inercia = {a: 0, b: 0};
  });
  canvas.addEventListener('pointermove', e => {
    const p = punteros.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') pasar(e.clientX, e.clientY); return; }
    const ahora = performance.now(), dx = e.clientX - p.x, dy = e.clientY - p.y, dtm = Math.max(8, ahora - p.t);
    if (!movido && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) return;
    p.x = e.clientX; p.y = e.clientY; p.t = ahora;
    if (!movido) { movido = true; emitir('interaccion'); }
    vuelo = null; canvas.classList.add('agarrando');
    if (punteros.size === 2) {
      const d = separacion(); if (pellizco > 2 && d > 2) cam.z = limitar(cam.z * d / pellizco, ZMIN, ZMAX); pellizco = d;
    } else {
      const da = -dx * .009, db = dy * .008;
      cam.a += da; cam.b = limitar(cam.b + db, -BMAX, BMAX);
      inercia.a = inercia.a * .5 + da / dtm * 1000 * .5; inercia.b = inercia.b * .5 + db / dtm * 1000 * .5;
      ultimoMov = ahora;
    }
    pasar(null); despertar();
  });
  function soltar(e) {
    if (!punteros.delete(e.pointerId)) return;
    pellizco = 0;
    if (punteros.size) return;
    arrastrando = false; canvas.classList.remove('agarrando');
    if (!movido && e.type === 'pointerup') emitir('toque', {key: elegirEn(e.clientX, e.clientY), tipo: e.pointerType});
    else {
      if (quieto.matches || performance.now() - ultimoMov > 90) inercia = {a: 0, b: 0};
      inercia.a = limitar(inercia.a, -6, 6); inercia.b = limitar(inercia.b, -4, 4);
      emitir('reposo');
    }
    despertar();
  }
  canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('pointerleave', e => { if (!punteros.size && e.pointerType === 'mouse') pasar(null); });
  canvas.addEventListener('dblclick', e => emitir('doble', {key: elegirEn(e.clientX, e.clientY)}));
  let ruedaTimer;
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); if (enPelicula()) return; vuelo = null;
    cam.z = limitar(cam.z * Math.exp(-e.deltaY * .00115), ZMIN, ZMAX);
    emitir('interaccion'); despertar();
    clearTimeout(ruedaTimer); ruedaTimer = setTimeout(() => emitir('reposo'), 240);
  }, {passive: false});
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); emitir('perdido'); });
  new ResizeObserver(() => { despertar(); }).observe(stage);

  // ── API ────────────────────────────────────────────────────────────────────────────────────────
  const destinoActual = () => vuelo ? {...vuelo.to, t: vuelo.to.t.clone()} : foto();
  const api = {
    parts: parts.map(p => ({key: p.key, name: p.name})),
    vistas: Object.keys(vistas),
    tieneRgb: !!modoRgb,
    tieneAire: !!modoAire,
    get estado() {
      return {vista, ocultas: new Set(ocultas), aislado: aislado ? new Set(aislado) : null,
        aisladoPorVista: !!(aislado && vistas[vista].solo && camPrevia === null), elegida, auto, rgb: !!(modoRgb && modoRgb.activo), aire: !!(modoAire && modoAire.activo)};
    },
    get camara() { return {vista, a: cam.a, b: cam.b, z: cam.z}; },
    on(n, f) { (oyentes[n] = oyentes[n] || []).push(f); },
    irA(id, ms) {
      if (!vistas[id]) id = 'closed';
      vista = id; const v = vistas[id];
      ocultasVista = new Set(v.ocultar || []);
      const solo = (v.solo || []).filter(k => byKey.has(k));
      aislado = solo.length ? new Set(solo) : null; camPrevia = null;
      for (const k of solo) ocultas.delete(k);
      explosionMeta = v.explotar ? 1 : 0;
      if (pelicula) pelicula.rayosX(!!v.rayos);
      refrescar();
      const d = deVista(v); volar(d, ms ?? duracion(d));
    },
    fijarCamara({a, b, z}) {
      vuelo = null;
      if (Number.isFinite(a)) cam.a = a; if (Number.isFinite(b)) cam.b = limitar(b, -BMAX, BMAX);
      if (Number.isFinite(z)) cam.z = limitar(z, ZMIN, ZMAX); despertar();
    },
    // Compila los shaders sin congelar la página; hasta entonces no se pinta nada.
    async preparar() {
      if (compilado) return;
      if (modoRgb) modoRgb.prepararLuces();
      renderer.setSize(stage.clientWidth || 1, stage.clientHeight || 1, false);
      try { await imagen.compilar(); } catch (err) {}
      compilado = true; despertar();
    },
    intro() {
      if (quieto.matches) return;
      const v = deVista(vistas[vista]);
      if (modoRgb && !depurar) {
        // Parte cerca de los ventiladores laterales, a oscuras, y retrocede hasta ver el equipo entero.
        encendido = {t: 0}; modoRgb.penumbra = 1;
        modoRgb.set(true, {tiempos: [.35, .8, 1.15, 1.45, 1.7, 1.9, 2.08, 2.22], rampa: .35, subida: .01}); emitirEstado();
        fijar({...v, t: v.t.clone().add(aux3.set(40, 45, 0)), a: v.a - .62, b: .015, z: v.z * 1.9});
        vuelo = {from: foto(), to: v, t0: performance.now() + 250, ms: 5200, arco: 0}; despertar(); return;
      }
      fijar({...v, a: v.a - 1.05, b: v.b + .32, z: v.z * .74});
      vuelo = {from: foto(), to: v, t0: performance.now() + 120, ms: 2300, arco: 0}; despertar();
    },
    girar(da, db = 0) {
      const d = destinoActual(); d.a += da; d.b = limitar(d.b + db, -BMAX, BMAX);
      if (vuelo) { vuelo = null; }
      volar(d, 520);
    },
    // a: −1 izquierda, 1 derecha; b: 1 arriba, −1 abajo; ambos 0 al soltar.
    giroTeclas(a, b) {
      if (enPelicula()) return;
      if (quieto.matches) { if (a || b) api.girar(a * Math.PI / 12, b * .14); return; }
      if ((a || b) && !teclas.a && !teclas.b) {
        if (vuelo) vuelo = null;
        // Empujón inicial para que un toque corto también mueva la cámara.
        if (a && Math.sign(inercia.a) !== a) inercia.a = a * .9;
        if (b && Math.sign(inercia.b) !== b) inercia.b = b * .5;
      }
      teclas = {a, b}; despertar();
    },
    acercar(f) { const d = destinoActual(); d.z = limitar(d.z * f, ZMIN, ZMAX); volar(d, 380); },
    restablecer() { ocultas.clear(); elegida = null; refrescarBrillo(); api.irA(vista); },
    alternarOculta(k, valor) {
      if (!byKey.has(k)) return;
      const ocultar = valor ?? !ocultas.has(k);
      if (ocultar) ocultas.add(k); else ocultas.delete(k);
      if (!ocultar && aislado && !aislado.has(k)) aislado.add(k);
      if (ocultar && elegida === k) { elegida = null; refrescarBrillo(); }
      refrescar();
    },
    mostrarTodo() { ocultas.clear(); ocultasVista = new Set(); api.aislar(null); refrescar(); },
    aislar(keys) {
      const set = keys && keys.length ? new Set(keys.filter(k => byKey.has(k))) : null;
      const mismo = set && aislado && set.size === aislado.size && [...set].every(k => aislado.has(k));
      if (!set || mismo) { // salir del aislamiento y volver a la cámara de antes
        if (!aislado) return;
        aislado = null; refrescar();
        if (camPrevia) { volar(camPrevia, duracion(camPrevia)); camPrevia = null; }
        return;
      }
      if (camPrevia === null) camPrevia = destinoActual();
      aislado = set; for (const k of set) { ocultas.delete(k); ocultasVista.delete(k); }
      refrescar();
      const d = encuadreDePieza([...set]); if (d) volar(d, duracion(d));
    },
    enfocar(keys) { const d = encuadreDePieza(keys); if (d) volar(d, duracion(d)); },
    resaltar(keys) { sobre = new Set((keys || []).filter(k => byKey.has(k))); refrescarBrillo(); },
    elegir(k) { elegida = k && byKey.has(k) ? k : null; refrescarBrillo(); emitirEstado(); },
    setAuto(v) { auto = !!v; if (auto) inercia = {a: 0, b: 0}; despertar(); emitirEstado(); },
    setRgb(v) { if (!modoRgb) return; terminarEncendido(); modoRgb.set(v); despertar(); emitirEstado(); },
    setAire(v) { if (!modoAire) return; modoAire.set(v); despertar(); emitirEstado(); },
    aire: modoAire && {
      get ventiladores() { return modoAire.ventiladores; },
      get carga() { return modoAire.carga; },
      get estadisticas() { return modoAire.estadisticas; },
      get configuraciones() { return modoAire.configuraciones; },
      get ambiente() { return modoAire.ambiente; },
      setModo(id, modo) { modoAire.setModo(id, modo); despertar(); },
      usarConfiguracion(id) { modoAire.usarConfiguracion(id); despertar(); },
      setCarga(c) { modoAire.setCarga(c); despertar(); },
      setAmbiente(t) { modoAire.setAmbiente(t); },
      setCorte(cual, pos) { modoAire.setCorte(cual, pos); despertar(); },
      comparar() { modoAire.comparar(); despertar(); }
    },
    pelicula: pelicula && {
      get activa() { return pelicula.activa; },
      get pausada() { return pelicula.pausada; },
      get progreso() { return pelicula.progreso; },
      get guion() { return pelicula.guion; },
      get cortina() { return pelicula.cortina; },
      get tiempo() { return pelicula.tiempo; },
      marco(keys) { return pelicula.marco(keys); },
      preparar() { return pelicula.preparar(); },
      iniciar(reloj) {
        ocultas.clear(); ocultasVista = new Set(); aislado = null; camPrevia = null; elegida = null; sobre = new Set();
        vuelo = null; inercia = {a: 0, b: 0}; auto = false; vista = 'closed'; teclas = {a: 0, b: 0};
        // La película guarda las posiciones de reposo al empezar: el equipo tiene que estar armado.
        explosion = explosionMeta = 0; aplicarExplosion(); pelicula.rayosX(false);
        terminarEncendido(); if (modoRgb) modoRgb.set(false);
        if (modoAire) modoAire.set(false);
        refrescarBrillo(); pelicula.iniciar(reloj); despertar(); emitirEstado();
      },
      pausar(v) { pelicula.pausada = v; despertar(); },
      saltar(s) { pelicula.saltar(s); despertar(); },
      // Devuelve cada pieza a su sitio y la cámara a la vista exterior.
      salir() { pelicula.detener(); refrescar(true); api.irA('closed', 1500); }
    },
    setMargenes(m, instantaneo) { Object.assign(margenMeta, m); if (instantaneo) Object.assign(margen, margenMeta); despertar(); },
    piezasQue(re) { return parts.filter(p => re.test(p.name)).map(p => p.key); },
    proyectar(keys) {
      const box = new T.Box3();
      for (const k of keys) { const p = byKey.get(k); if (p && p.alpha > .05) box.union(cajaActual(p)); }
      if (box.isEmpty()) return null;
      const v = box.getCenter(new T.Vector3()).project(camera);
      if (v.z > 1 || v.z < -1) return null;
      return {x: (v.x + 1) / 2 * stage.clientWidth, y: (1 - v.y) / 2 * stage.clientHeight};
    },
    capturar(pintarFondo) {
      const W = stage.clientWidth, H = stage.clientHeight, escala = limitar(window.devicePixelRatio || 1, 2, 3);
      renderer.setPixelRatio(escala); renderer.setSize(W, H, false); 
      for (let i = 1; i <= 48; i++) { encuadrar(W, H); imagen.pintar(i, {...ambiente(), anima: false}); }
      const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height;
      const g = out.getContext('2d');
      pintarFondo(g, out.width, out.height, escala, (W - margen.r + margen.l) / 2 * escala);
      g.drawImage(canvas, 0, 0);
      medida = ''; muestra = 0; render(); despertar();
      return out;
    }
  };
  for (const p of parts) aplicarAlfa(p);
  fijar(deVista(vistas.closed));
  return api;
}
