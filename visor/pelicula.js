// Modo película, 50 segundos a 120 BPM, sin pausas:
//   Armado (4–28 s): cada pieza se escanea como holograma, se vuelve real y calza en un tiempo de la música.
//   Encendido (28–36 s): a oscuras, un corte por ventilador, cada uno prende justo con su golpe; se acelera.
//   Estallido (36–44 s): todo el color de una vez, el equipo se abre en el aire y se rearma pieza a pieza.
//   Título (44 s), con el último golpe. Corre sola; Espacio la pausa.
// crearPelicula (motor: piezas, luces y cámara en función del tiempo) vive dentro de view.js;
// montarPelicula (capa de cine, teclado y sonido) la monta ui.js. Cuando hay sonido, el reloj de la
// película es el del audio: así la imagen y la música no se desfasan, y la pausa detiene las dos.

// Textos del cierre: cámbialos a gusto.
const PELICULA = {
  titulo: 'PC 2027',
  bajada: 'Ryzen 5 5600X · Radeon RX 9070 GRE · 32 GB DDR4'
};
const PELICULA_BPM = 120;
// Marcas del guion, en segundos: todas son cabeza de compás (2 s). La imagen y el sonido usan las mismas.
const PELICULA_T = {
  rayos: 4,          // empieza el armado: seis escenas de dos compases
  ojo: 28,           // se apaga el estudio y en el mismo golpe prende la corona del GameMax
  aliento: 35.75,    // media negra en negro, para que la ignición pegue
  ignicion: 36,      // todo el color de una vez
  estalla: 40,       // las piezas se abren en el aire
  final: 44,         // calza el último cristal y entra el título
  negro: 48.5,
  fin: 50.5
};

function crearPelicula(T, {parts, byKey, cam, encuadre, aplicarAlfa, modoRgb, renderer, scene, camera, quieto, compilar, emitir, alEstado}) {
  const B = 60 / PELICULA_BPM, BAR = 4 * B, M = PELICULA_T;
  const LADO = [0, 0, 1], ATRAS = [0, 0, -1], ARRIBA = [0, 1, 0];
  const limitar = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const curvas = {
    suave: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
    sale: k => 1 - Math.pow(1 - k, 2.6),
    lineal: k => k,
    // Flota y se lanza: la velocidad es máxima al llegar, para que el calce se vea justo cuando suena.
    cae: k => Math.pow(k, 2.6)
  };
  const VENT = ['lado0', 'lado1', 'trasero', 'rojoInf', 'techo0', 'techo1', 'techo2'];
  const CIERRE = ['glassSide', 'glassFront', 'service', 'dustTop'];

  // Lo que se descifra en pantalla cuando aparece cada pieza. `grupo`: qué encierra la mira.
  const DATOS = {
    chassis: {lineas: ['GABINETE', 'XIGMATEK ALPHARD E-ATX', 'CRISTAL PANORÁMICO · CUBIERTA DE FUENTE']},
    board: {lineas: ['PLACA MADRE', 'ASUS PRIME B550M-A', 'MICRO-ATX · ZÓCALO AM4 · WI-FI']},
    cpu: {lineas: ['PROCESADOR', 'AMD RYZEN 5 5600X', '6 NÚCLEOS · 12 HILOS · 4,6 GHZ']},
    hyper1: {lineas: ['MEMORIA', '32 GB DDR4', '2 × KINGSTON HYPERX 8 GB · PATRIOT 16 GB'], grupo: ['hyper1', 'hyper2', 'patriot']},
    nvme: {lineas: ['ALMACENAMIENTO', 'KIOXIA BG6 · 512 GB', 'SSD M.2 NVME']},
    cooler: {lineas: ['DISIPACIÓN', 'GAMEMAX GAMMA 500 RGB', 'CINCO HEATPIPES DE COBRE']},
    gpu: {lineas: ['GRÁFICA', 'RADEON RX 9070 GRE', 'GIGABYTE GAMING OC · 12 GB']},
    psu: {lineas: ['ENERGÍA', 'XILENCE PERFORMANCE X+', '750 W']},
    wd: {lineas: ['DISCOS', 'WD BLUE · BX500 · MX100', '1 TB · 960 GB · 256 GB'], grupo: ['wd', 'bx', 'mx']},
    lado0: {lineas: ['FLUJO DE AIRE', '7 VENTILADORES', '6 XIGMATEK G20A ARGB · 1 DE ACRÍLICO'], grupo: VENT},
    glassSide: {lineas: ['CIERRE', 'CRISTAL TEMPLADO', 'PANEL DE ACERO · FILTRO ANTIPOLVO'], grupo: CIERRE}
  };

  // ── Acto I · Armado ──────────────────────────────────────────────────────────────────────────────
  // La cámara viaja de `de` a `a` ([giro, elevación, acercamiento]; giro 0 = lado del cristal, π/2 = frente).
  // `dur`: tiempos (negras) de la escena; dos compases cada una, igual que los acordes de la música.
  // `llega`: en qué tiempo calza cada pieza. Antes necesita su vuelo (VUELO segundos: escaneo y viaje).
  const VUELO = 2 * B;
  const ARMADO = [
    {dur: 8, keys: ['chassis', 'roofIO'], ver: ['chassis'], de: [1.05, .34, .9], a: [.66, .16, 1.08], llega: [4, 4], desde: ARRIBA},
    {dur: 8, keys: ['board', 'cpu'], ver: ['board'], de: [.62, .2, .92], a: [.2, .1, 1.22], llega: [3, 6], desde: LADO},
    {dur: 8, keys: ['hyper1', 'hyper2', 'patriot', 'nvme', 'cooler'], ver: ['board'], de: [.95, .26, 1.12], a: [.5, .14, 1.08], llega: [2, 2.5, 3, 4, 6], desde: LADO},
    // La fuente y los discos entran por el lado del panel de servicio: la cámara pasa atrás.
    {dur: 8, keys: ['psu', 'wd', 'bx', 'mx'], ver: ['chassis'], de: [-2.45, .2, .98], a: [-2.85, .12, 1.14], llega: [2, 4, 5, 6],
      desde: {psu: ATRAS, wd: LADO, bx: ATRAS, mx: ATRAS}},
    {dur: 8, keys: ['gpu', 'loom', 'cablesTraseros'], ver: ['gpu', 'cooler'], de: [.78, .2, .86], a: [.42, .1, 1.08], llega: [4, 6, 6], desde: {gpu: LADO, loom: ATRAS, cablesTraseros: [-1, 0, 0]}},
    {dur: 8, keys: [...VENT, 'dustTop', 'service', 'glassSide', 'glassFront'], ver: ['chassis'], de: [.4, .24, .84], a: [.86, .1, 1],
      llega: [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 5.5, 6, 7],
      desde: {lado0: LADO, lado1: LADO, trasero: [-1, 0, 0], rojoInf: LADO, techo0: ARRIBA, techo1: ARRIBA, techo2: ARRIBA,
        dustTop: ARRIBA, service: ATRAS, glassSide: LADO, glassFront: [1, 0, 0]}}
  ];
  // Desde qué distancia (mm) llega cada una; las grandes, desde más lejos.
  const LEJOS = {chassis: 46, roofIO: 46, board: 190, cpu: 80, cooler: 170, gpu: 165, psu: 240, wd: 190, nvme: 80, hyper1: 110, hyper2: 110, patriot: 110,
    glassSide: 210, glassFront: 210, service: 190, dustTop: 120, trasero: 120, loom: 90};
  // Las que además sacuden un poco la cámara al calzar.
  const PESO = {chassis: .7, board: .3, cpu: .12, cooler: .35, psu: .35, gpu: .7, glassSide: .25, glassFront: .4};
  // ── Acto II · Encendido ──────────────────────────────────────────────────────────────────────────
  // [tiempo desde el ojo, piezas que encuadra, de, a]. Cada plano entra en corte seco sobre un golpe.
  const PLANOS = [
    [0, ['cooler'], [.62, .06, 1.5], [.42, .03, 1.2]],
    [4, ['lado0', 'lado1'], [.72, .08, 1.12], [.5, .05, 1.28]],
    [6, ['trasero'], [.86, .1, .95], [.7, .07, 1.15]],
    [8, ['techo0', 'techo1', 'techo2'], [.75, -.42, 1.05], [.4, -.3, 1.2]],
    [10, ['gpu'], [.6, .14, 1.25], [.36, .08, 1.45]],
    [12, ['hyper1', 'hyper2', 'patriot'], [.7, .16, .9], [.62, .14, 1]],
    [13, ['cooler'], [.3, .02, 1.7], [.34, .02, 1.85]],
    [14, ['lado0'], [.55, .06, 1.2], [.5, .05, 1.32]],
    [15, ['chassis'], [.72, -.05, 1.05], [.7, -.05, 1.14]]
  ];
  // En qué tiempo prende cada uno (desde el ojo): el mismo del corte que lo muestra.
  const PRENDE = {cooler: 0, lado0: 4, lado1: 5, trasero: 6, techo0: 8, techo1: 8.5, techo2: 9, gpu: 10};
  // ── Acto III · Estallido: cuándo vuelve a calzar cada grupo (tiempos desde que estalla) ────────────
  const REARME = [[5, ['cpu', 'nvme', 'hyper1', 'hyper2', 'patriot']], [6, ['cooler', 'psu', 'wd', 'bx', 'mx']], [6.5, ['gpu']],
    [7, VENT], [7.5, ['roofIO', 'dustTop', 'service', 'cablesTraseros']], [8, ['glassSide', 'glassFront']]];

  const cercano = (desde, hacia) => desde + Math.atan2(Math.sin(hacia - desde), Math.cos(hacia - desde));
  const tomas = [], vuelos = new Map(), impactos = [], eventos = [];
  const ev = (t, tipo, extra) => eventos.push({t, tipo, ...extra});
  const poseVer = (ver, [a, b, z]) => { const e = encuadre(ver.filter(k => byKey.has(k)), a, b); return e && {t: e.t, a, b, f: e.f, w: e.w, z}; };
  function toma(T0, dur, p0, p1, curva = 'sale') { if (p0 && p1) tomas.push({T: T0, dur, p0, p1, curva: curvas[curva]}); }
  const centro = keys => { const b = new T.Box3(); for (const k of keys) { const p = byKey.get(k); if (p) b.union(p.box); } return b.isEmpty() ? null : b.getCenter(new T.Vector3()); };
  const num = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1).padStart(5, '0');

  // Intro: negro, dos textos que se descifran y un golpe grave.
  ev(0, 'aclarar');
  ev(.5, 'intro', {texto: 'PROYECTO PC-2027'}); ev(2, 'boom', {f: .8});
  ev(2, 'intro', {texto: 'SECUENCIA DE ARMADO', segunda: true}); ev(2, 'subida', {dur: 2, f: .5});
  ev(M.rayos - .2, 'intro', {texto: null});

  const total = Object.keys(DATOS).filter(k => byKey.has(k)).length;
  let n = 0;
  let inicioEscena = M.rayos;
  ARMADO.forEach((s, i) => {
    const t0 = inicioEscena; inicioEscena += s.dur * B;
    toma(t0, s.dur * B, poseVer(s.ver, s.de), poseVer(s.ver, s.a), i ? 'sale' : 'suave');
    s.keys.forEach((k, j) => {
      if (!byKey.has(k) || vuelos.has(k)) return;
      const llegada = t0 + s.llega[Math.min(j, s.llega.length - 1)] * B, grande = k === 'chassis' || k === 'roofIO';
      const dur = grande ? 4 * B : k === 'gpu' || k === 'board' ? 3 * B : VUELO, inicio = llegada - dur;
      const dir = Array.isArray(s.desde) ? s.desde : s.desde && s.desde[k];
      const off = dir && !quieto.matches ? new T.Vector3(...dir).normalize().multiplyScalar(LEJOS[k] ?? 130) : null;
      // solida: cuándo deja de ser holograma; desde ahí viaja hasta `llegada`.
      vuelos.set(k, {inicio, solida: inicio + dur * (grande ? .78 : .4), llegada, off, semilla: (j * 37 + i * 11) % 17});
      if (k !== 'roofIO' && k !== 'service' && k !== 'cablesTraseros') ev(llegada, 'pieza', {f: grande ? 1 : k === 'gpu' ? .95 : s.keys.length > 5 ? .45 : .75});
      if (PESO[k]) { impactos.push({t: llegada, f: PESO[k]}); ev(llegada - 2 * B, 'vuela', {dur: 2 * B, f: PESO[k]}); }
      const d = DATOS[k];
      if (d) {
        const keys = (d.grupo || [k]).filter(x => byKey.has(x)), c = centro(keys);
        ev(inicio + .02, 'escaneo', {dur: dur * .4});
        ev(inicio + .02, 'dato', {n: ++n, total, lineas: d.lineas, coords: c ? `X ${num(c.x)}  Y ${num(c.y)}  Z ${num(c.z)}` : ''});
        ev(inicio + .02, 'mira', {keys});
      }
    });
  });
  // Lo que no está en el guion aparece con el gabinete.
  const conChasis = vuelos.get('chassis');
  for (const p of parts) if (!vuelos.has(p.key)) vuelos.set(p.key, {...(conChasis || {inicio: M.rayos, solida: M.rayos, llegada: M.rayos}), off: null, semilla: 3});
  ev(M.ojo - 4 * B, 'subida', {dur: 4 * B, f: .8});

  // Acto II: el estudio se apaga y en el mismo golpe prende la corona; después, un corte por ventilador.
  ev(M.ojo, 'dato', {ocultar: true}); ev(M.ojo, 'mira', {keys: null}); ev(M.ojo, 'ojo');
  const planos = PLANOS.map(([b, ver, de, a]) => [b, poseVer(ver, de), poseVer(ver, a)]).filter(p => p[1]);
  planos.forEach(([b, de, a], i) => {
    const fin = i + 1 < planos.length ? planos[i + 1][0] : (M.ignicion - M.ojo) / B;
    toma(M.ojo + b * B, (fin - b) * B, de, a, 'sale');
    impactos.push({t: M.ojo + b * B, f: .3});
    if (b >= 12) ev(M.ojo + b * B, 'tajo', {i: b - 12});
  });
  const prende = {}, golpes = [...new Set(Object.values(PRENDE))].sort((a, b) => a - b);
  for (const [k, b] of Object.entries(PRENDE)) prende[k] = b * B;
  golpes.forEach((b, i) => { if (b) ev(M.ojo + b * B, 'led', {i}); });
  ev(M.ojo + 8 * B, 'subida', {dur: M.aliento - M.ojo - 8 * B, f: 1});

  // Acto III: ignición, dos planos de un compás a todo color, el estallido y el rearme.
  toma(M.ignicion, BAR, poseVer(['chassis'], [1.5, .1, 1.24]), poseVer(['chassis'], [.72, .05, 1.06]), 'sale');
  toma(M.ignicion + BAR, BAR, poseVer(['chassis'], [.12, -.03, 1.55]), poseVer(['chassis'], [.5, .02, 1.3]), 'sale');
  toma(M.estalla, M.final - M.estalla, poseVer(['chassis'], [.36, .16, .98]), poseVer(['chassis'], [.92, .12, .9]), 'lineal');
  ev(M.ignicion, 'ignicion'); impactos.push({t: M.ignicion, f: 1.5});
  ev(M.estalla, 'estalla'); impactos.push({t: M.estalla, f: 1});
  const vuelve = new Map();
  REARME.forEach(([b, keys], i) => {
    const t = M.estalla + b * B; for (const k of keys) vuelve.set(k, t);
    if (t < M.final) { ev(t, 'encaje', {f: .6 + i * .08}); impactos.push({t, f: .25 + i * .05}); }
  });
  ev(M.estalla + 4 * B, 'subida', {dur: 4 * B, f: .8});
  // Título: el equipo sube un poco y deja libre el tercio inferior.
  const cierre1 = poseVer(['chassis'], [.62, .12, .98]), cierre2 = poseVer(['chassis'], [.84, .1, .8]);
  if (cierre1) cierre1.t.y -= 60;
  if (cierre2) cierre2.t.y -= 108;
  toma(M.final, M.fin - M.final, cierre1, cierre2, 'sale');
  ev(M.final, 'final'); impactos.push({t: M.final, f: 1.1});
  ev(M.negro, 'negro'); ev(M.fin, 'fin');
  // Cuánto se abre una pieza en el estallido: sale disparada, flota y vuelve acelerando hasta calzar.
  const abre = new Map(parts.filter(p => p.off).map(p => [p.key, p.off.clone().multiply(new T.Vector3(1.3, .6, 1.3))])); // hacia arriba, menos: que no salga de cuadro
  function apertura(k, t) {
    const hasta = vuelve.get(k), d = t - M.estalla; if (d <= 0 || !hasta || t >= hasta || quieto.matches) return 0;
    return (1.15 * (1 - Math.exp(-d * 7)) + d * .07) * (1 - Math.pow(limitar(1 - (hasta - t) / (1.5 * B), 0, 1), 2.6));
  }
  eventos.sort((x, y) => x.t - y.t); impactos.sort((x, y) => x.t - y.t);

  // El único negro después de la entrada es el aliento antes de la ignición (lo pinta la capa de cine).
  const cortina = t => t < M.rayos || (t >= M.aliento && t < M.ignicion) || t >= M.fin ? 1 : 0;

  // ── Rayos X: cada pieza recibe un material propio que solo dibuja sus bordes (fresnel aditivo) ─────
  // y una línea de escaneo que la recorre de arriba abajo al materializarse.
  const azulRx = new T.Color(.62, .8, 1), mentaRx = new T.Color(.42, .95, .8);
  // lineal: 0 en la vista «Rayos X» (valores de pantalla) y 1 en la película, donde convive con piezas reales y se revela.
  const uRx = {lineal: {value: 0}, color: {value: azulRx.clone()}, fuerza: {value: .3}};
  const vertRx = `varying vec3 vN, vV; varying float vY;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; vec4 mv = viewMatrix * w;
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
  const fragRx = `uniform vec3 color; uniform float lineal, fuerza, alfa, corte, banda, densidad; varying vec3 vN, vV; varying float vY;
void main(){
  float d = vY - corte; if (d < 0.) discard;
  float f = 1. - abs(dot(normalize(vN), normalize(vV)));
  float r = (pow(f, 2.2) * .6 + .03) * fuerza * densidad * alfa + exp(-d / banda) * .9 * densidad * alfa;
  vec3 c = color * r; gl_FragColor = vec4(mix(c, pow(c, vec3(1.7)) * 2.2, lineal), 0.);
}`;
  // Piezas con muchas capas una detrás de otra (aletas, cables, rejillas): sumadas se quemarían en blanco.
  const DENSAS = {cooler: .3, gpu: .2, loom: .4, psu: .5, wd: .6, cablesTraseros: .55, patriot: .8};
  const rayos = new Map();
  for (const p of parts) {
    const u = {lineal: uRx.lineal, color: uRx.color, fuerza: uRx.fuerza, alfa: {value: 0}, corte: {value: -1e5}, banda: {value: 5},
      densidad: {value: DENSAS[p.key] ?? 1}};
    const holograma = (uniforms, extra) => new T.ShaderMaterial({uniforms, vertexShader: vertRx, fragmentShader: fragRx, side: T.DoubleSide,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...extra});
    const mat = holograma(u), uG = {...u, alfa: {value: 0}, corte: {value: -1e5}};
    // Gemelas: la misma malla con el holograma encima, para el destello con que la pieza se vuelve real y calza.
    const matG = holograma(uG, {depthTest: true, side: T.FrontSide});
    const mallas = [], gemelas = []; p.group.traverse(o => { if (o.isMesh) mallas.push([o, o.material, o.castShadow]); });
    for (const [o] of mallas) { const g = new T.Mesh(o.geometry, matG); g.visible = false; g.renderOrder = 5; o.add(g); gemelas.push(g); }
    rayos.set(p.key, {u, uG, mat, mallas, gemelas, holo: false, verGemelas: false});
  }
  let enRayos = false;
  function ponerRayos(r, v) {
    r.holo = v; for (const [o, m, sombra] of r.mallas) { o.material = v ? r.mat : m; o.castShadow = sombra && !v; }
  }
  function modoRayos(v) {
    if (v === enRayos) return; enRayos = v;
    uRx.lineal.value = 0;
    for (const r of rayos.values()) ponerRayos(r, v);
    renderer.shadowMap.needsUpdate = true;
  }

  // ── Luz propia: un contraluz que sigue a la cámara ───────────────────────────────────────────────
  const contra = new T.DirectionalLight(0xd6e4ff, 0);
  // Polvo suspendido: brilla apenas en la oscuridad.
  const NP = 1500, posP = new Float32Array(NP * 3), semP = new Float32Array(NP);
  for (let i = 0; i < NP; i++) {
    posP.set([-330 + Math.random() * 660, -40 + Math.random() * 640, -260 + Math.random() * 520], i * 3); semP[i] = Math.random();
  }
  const geoP = new T.BufferGeometry();
  geoP.setAttribute('position', new T.BufferAttribute(posP, 3)); geoP.setAttribute('semilla', new T.BufferAttribute(semP, 1));
  const uP = {tiempo: {value: 0}, escala: {value: 800}, ambiente: {value: 0}, color: {value: new T.Color(.82, .87, 1)}};
  const polvo = new T.Points(geoP, new T.ShaderMaterial({uniforms: uP, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `uniform float tiempo, escala; attribute float semilla; varying float vS;
void main(){
  vec3 p = position;
  p.y = mod(p.y + tiempo * (2. + semilla * 5.) + 40., 640.) - 40.;
  p.x += sin(tiempo * .23 + semilla * 40.) * 9.; p.z += cos(tiempo * .19 + semilla * 23.) * 9.;
  vS = semilla; vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = clamp((.8 + semilla * 1.9) * escala / -mv.z, 1., 14.);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform float ambiente; uniform vec3 color; varying float vS;
void main(){ float b = ambiente * (.3 + vS) * smoothstep(.5, 0., length(gl_PointCoord - .5));
  if (b < .002) discard; gl_FragColor = vec4(pow(color * b, vec3(2.2)), 1.); }`}));
  polvo.frustumCulled = false; polvo.visible = false;
  let lucesPuestas = false;
  const tam = new T.Vector2(), adelante = new T.Vector3(), aux = new T.Vector3(), violeta = new T.Color(.78, .66, 1), frio = new T.Color(.82, .87, 1);

  function iluminar(t) {
    let pen = 1, rim = 0, amb = .09, br = 1;
    if (t < M.ojo) {
      // A oscuras mientras el gabinete es un holograma; al volverse sólido entra la luz de estudio.
      const k = curvas.suave(limitar((t - vuelos.get('chassis').solida + .15) / .8, 0, 1));
      pen = 1 - .92 * k; rim = 1.7 * k; amb = .1 + .06 * k;
    } else if (t < M.ignicion) {
      // Solo LED y un contraluz que crece; en los cortes rápidos todo el equipo parpadea con el golpe.
      const b = (t - M.ojo) / B;
      rim = .7 + b * .07; amb = .05; br = .9 + (b >= 12 ? .8 * Math.exp(-(b % 1) * B / .12) : 0);
    } else {
      const d = t - M.ignicion, e = t - M.estalla, f = t - M.final, golpe = (x, v, c) => x >= 0 ? v * Math.exp(-x / c) : 0;
      pen = 1 - curvas.sale(limitar(d / .9, 0, 1)); rim = .7 + (e >= 0 ? 1.7 * Math.min(1, e / .15) * (1 - limitar(f / 1.2, 0, 1)) : 0); amb = .22;
      // Los LED laten con el bombo hasta el estallido.
      br = 1 + golpe(d, 1.3, .3) + golpe(e, 1, .3) + golpe(f, 1.2, .5) + (e < 0 ? .4 * Math.exp(-(d % B) / .13) : 0);
    }
    if (modoRgb) { modoRgb.penumbra = pen; modoRgb.brillo = br; }
    // El contraluz viene de detrás del gabinete, siempre opuesto a la cámara y un poco desde arriba.
    adelante.set(Math.sin(cam.a) * Math.cos(cam.b), Math.sin(cam.b), Math.cos(cam.a) * Math.cos(cam.b));
    contra.target.position.copy(cam.t); contra.position.copy(cam.t).addScaledVector(adelante, -900).add(aux.set(0, 520, 0));
    contra.intensity = rim;
    renderer.getDrawingBufferSize(tam);
    uP.escala.value = tam.y / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    uP.tiempo.value = t; uP.ambiente.value = amb;
    uP.color.value.copy(t >= M.ignicion ? violeta : frio);
  }

  // ── Estado en el tiempo t ────────────────────────────────────────────────────────────────────────
  function pose(s, local) {
    const k = s.curva(limitar(local / s.dur, 0, 1)), {p0, p1} = s;
    return {t: p0.t.clone().lerp(p1.t, k), a: p0.a + (p1.a - p0.a) * k, b: p0.b + (p1.b - p0.b) * k,
      f: p0.f + (p1.f - p0.f) * k, w: p0.w + (p1.w - p0.w) * k, z: p0.z + (p1.z - p0.z) * k};
  }
  function camara(t) {
    let i = tomas.length - 1; while (i > 0 && tomas[i].T > t) i--;
    const s = tomas[i], P = pose(s, t - s.T);
    // Sacudida breve en cada golpe, proporcional al encuadre.
    let s2 = 0;
    if (!quieto.matches) for (const im of impactos) {
      const d = t - im.t; if (d < 0) break; if (d > .6) continue;
      s2 += im.f * Math.exp(-d / .11) * Math.sin(d * 62);
    }
    const escala = P.f / 420;
    cam.t.copy(P.t); cam.t.y += s2 * 3 * escala; cam.t.x += s2 * 1.3 * escala;
    cam.a = P.a; cam.b = P.b; cam.f = P.f; cam.w = P.w; cam.z = P.z * (1 + Math.abs(s2) * .015);
  }
  const bases = new Map(), parpadeo = (t, s) => (Math.sin(t * 97 + s * 3.1) + Math.sin(t * 61 + s * 7.7)) > -.3 ? 1 : .15;
  function piezas(t) {
    let mueve = false; uRx.fuerza.value = .42; uRx.lineal.value = 1;
    for (const p of parts) {
      const v = vuelos.get(p.key), r = rayos.get(p.key);
      const alfa = t >= v.inicio ? 1 : 0, holo = t < v.solida;
      if (alfa !== p.alpha) { p.alpha = p.goal = alfa; aplicarAlfa(p); mueve = true; }
      if (r.holo !== holo) { ponerRayos(r, holo); mueve = true; }
      if (holo && alfa) {
        // Parpadea al encenderse, y la línea de escaneo baja de la tapa al fondo de su caja.
        const k = limitar((t - v.inicio) / Math.max(.01, v.solida - v.inicio), 0, 1), alto = p.box.max.y - p.box.min.y, dy = v.off ? v.off.y : 0;
        r.u.alfa.value = k < .4 ? parpadeo(t, v.semilla) * (.4 + k * 1.5) : 1;
        r.u.corte.value = k < .85 ? p.box.max.y + dy + 2 - (alto + 14) * curvas.sale(k / .85) : -1e5;
        r.u.banda.value = Math.max(3, alto * .05);
      }
      // Al volverse real queda envuelta en luz, que se apaga en el viaje y vuelve en un pulso al calzar.
      let brillo = 0;
      if (!holo && t < v.llegada + 1) brillo = 1.5 * Math.exp(-(t - v.solida) / .2) + (t >= v.llegada ? 1.1 * Math.exp(-(t - v.llegada) / .16) : 0);
      const calce = vuelve.get(p.key); if (t >= calce && t < calce + .6) brillo = .5 * Math.exp(-(t - calce) / .12);
      const ver = brillo > .02;
      if (ver !== r.verGemelas) { r.verGemelas = ver; for (const g of r.gemelas) g.visible = ver; }
      r.uG.alfa.value = brillo;
      const base = bases.get(p.key), pos = p.group.position;
      if (v.off && t < v.llegada) {
        const e = curvas.cae(limitar((t - v.solida) / (v.llegada - v.solida), 0, 1));
        pos.copy(base).addScaledVector(v.off, 1 - e); mueve = true;
      } else {
        const e = p.off ? apertura(p.key, t) : 0;
        if (e) { pos.copy(base).addScaledVector(abre.get(p.key), e); mueve = true; } else if (!pos.equals(base)) { pos.copy(base); mueve = true; }
      }
    }
    if (mueve) renderer.shadowMap.needsUpdate = true;
  }

  // El rectángulo en pantalla (0–1) que ocupan unas piezas, para la mira.
  const esquina = new T.Vector3(), cajaVuelo = new T.Box3();
  function marco(keys) {
    const b = new T.Box3(); for (const k of keys || []) { const p = byKey.get(k); if (p) b.union(keys.length > 1 ? p.box : cajaVuelo.copy(p.box).translate(esquina.copy(p.group.position).sub(bases.get(k) || p.group.position))); }
    if (b.isEmpty()) return null;
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (let i = 0; i < 8; i++) {
      esquina.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
      if (esquina.z > 1) return null;
      const x = (esquina.x + 1) / 2, y = (1 - esquina.y) / 2;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return {x0, y0, x1, y1};
  }

  let t = 0, activa = false, pausada = false, reloj = null, ultimoReloj = null, relojQuieto = 0;
  function restaurar() {
    for (const r of rayos.values()) { ponerRayos(r, false); r.verGemelas = false; for (const g of r.gemelas) g.visible = false; }
    for (const p of parts) { const b = bases.get(p.key); if (b) p.group.position.copy(b); }
    contra.intensity = 0; polvo.visible = false;
    if (modoRgb) { modoRgb.penumbra = 0; modoRgb.brillo = 1; }
    renderer.shadowMap.needsUpdate = true;
  }
  return {
    get activa() { return activa; },
    get pausada() { return pausada; },
    set pausada(v) { pausada = !!v; },
    get progreso() { return limitar(t / M.fin, 0, 1); },
    get tiempo() { return t; },
    get cortina() { return cortina(t); },
    guion: eventos, marco,
    // reloj: función que da los segundos de la banda sonora (el audio); sin ella, la película cuenta sola.
    // Las luces nuevas cambian los shaders de todo el modelo, y compilarlos puede tardar varios segundos.
    // Se hace antes de empezar, en paralelo y con la pantalla en negro, para que la película no salte.
    async preparar() {
      if (!lucesPuestas) { lucesPuestas = true; scene.add(contra, contra.target, polvo); }
      if (modoRgb) modoRgb.prepararLuces();
      polvo.visible = true;
      const gemelas = v => { for (const r of rayos.values()) for (const g of r.gemelas) g.visible = v; };
      try { gemelas(true); await compilar(); modoRayos(true); await compilar(); } catch (err) {}
      gemelas(false); modoRayos(false); polvo.visible = false;
    },
    iniciar(r) {
      bases.clear(); for (const p of parts) bases.set(p.key, p.group.position.clone());
      polvo.visible = true;
      t = -.7; activa = true; pausada = false; reloj = r || null; ultimoReloj = null; relojQuieto = 0;
    },
    saltar(s) { reloj = null; t = s; }, // para revisar planos sueltos
    // Vista «Rayos X» del visor: el mismo material de bordes, quieto, en el acento de la interfaz.
    get rayos() { return enRayos && !activa; },
    get radiografia() { return enRayos && !activa; },
    // Cuánto piso se ve: aparece cuando el gabinete se vuelve sólido.
    get piso() { return activa ? limitar((t - vuelos.get('chassis').solida) / .8, 0, 1) : 1; },
    rayosX(v) {
      if (activa) return;
      uRx.color.value.copy(v ? mentaRx : azulRx); uRx.fuerza.value = .3;
      for (const r of rayos.values()) { r.u.corte.value = -1e5; r.u.alfa.value = 1; }
      modoRayos(!!v);
    },
    // Las piezas ocultas o aisladas también se apagan en rayos X.
    alfasRayos() { for (const p of parts) { const r = rayos.get(p.key); if (r) r.u.alfa.value = p.alpha; } },
    detener() { if (!activa) return; activa = false; restaurar(); },
    paso(dt) {
      if (!activa || pausada) return false;
      const antes = t;
      if (reloj) {
        const r = reloj();
        // Si el audio no avanza (el navegador lo frenó), la película sigue con su propio reloj.
        if (r === ultimoReloj) relojQuieto += dt; else { relojQuieto = 0; ultimoReloj = r; }
        if (relojQuieto > .6) reloj = null;
        else if (relojQuieto > .06) return true;
        // El reloj del audio avanza a saltitos: la imagen corre pareja y se corrige de a poco hacia él.
        else { const falta = r - t - dt; t = Math.abs(falta) > .07 ? r : Math.max(antes, t + dt + falta * .12); }
      }
      if (!reloj) t += dt;
      const tv = Math.max(0, t);
      for (const e of eventos) {
        if (e.t <= antes) continue; if (e.t > t) break;
        if (e.tipo === 'ojo' && modoRgb) { modoRgb.set(true, {tiempos: prende, rampa: .04, subida: .01, golpe: 1.4}); alEstado(); }
        emitir(e);
        if (!activa) return false; // 'fin' cierra la película
      }
      if (modoRgb && tv >= M.ojo) modoRgb.escalon = tv - M.ojo; // los LED siguen este reloj, no el suyo
      camara(tv); piezas(tv); iluminar(tv);
      return true;
    }
  };
}

// ── Capa de cine: franjas, negro, datos que se descifran, mira, destello, pausa, teclado y sonido ─────
function montarPelicula(viewer, app, h) {
  const fondo = document.createElement('div'); fondo.className = 'pelicula-fondo'; app.prepend(fondo);
  const capa = document.createElement('div');
  capa.className = 'pelicula'; capa.hidden = true;
  capa.innerHTML = `
    <div class="pelicula-corte"></div>
    <div class="pelicula-destello"></div>
    <div class="pelicula-mira"><i></i><i></i><i></i><i></i><span></span></div>
    <div class="pelicula-barra arriba"></div>
    <div class="pelicula-barra abajo"><div class="pelicula-progreso"><i></i></div></div>
    <div class="pelicula-intro"><p></p><p></p></div>
    <div class="pelicula-escaneo"><span>ARMADO</span><b>000%</b></div>
    <div class="pelicula-dato" aria-live="polite"><span class="pd-num"></span><p class="pd-tipo"></p><h3></h3><p class="pd-detalle"></p><p class="pd-coords"></p></div>
    <div class="pelicula-final"><h2></h2><p class="pf-bajada"></p></div>
    <div class="pelicula-pausa" aria-hidden="true"><i></i><i></i><span>Pausa</span></div>
    <div class="pelicula-ayuda"><kbd>Espacio</kbd> pausa <span>·</span> <kbd>M</kbd> sonido <span>·</span> <kbd>Esc</kbd> salir</div>
    <div class="pelicula-negro"></div>`;
  app.append(capa);
  const $ = s => capa.querySelector(s);
  $('.pelicula-final h2').textContent = PELICULA.titulo;
  $('.pf-bajada').textContent = PELICULA.bajada;
  const M = PELICULA_T;

  // Texto que se "descifra": caracteres al azar que se van fijando de izquierda a derecha.
  const GLIFOS = '#%&*+=<>/\\|01ABCDEFHKMNXZ', animando = new WeakMap();
  function descifrar(el, texto, ms = 560) {
    cancelAnimationFrame(animando.get(el) || 0);
    if (!texto) { el.textContent = ''; return; }
    const t0 = performance.now();
    const paso = () => {
      const k = Math.min(1, (performance.now() - t0) / ms), fijos = Math.floor(k * texto.length);
      let s = texto.slice(0, fijos);
      for (let i = fijos; i < Math.min(texto.length, fijos + 7); i++) s += texto[i] === ' ' ? ' ' : GLIFOS[Math.random() * GLIFOS.length | 0];
      el.textContent = s;
      if (k < 1) animando.set(el, requestAnimationFrame(paso)); else el.textContent = texto;
    };
    paso();
  }

  let activa = false, sonido = null, mudo = false, entroCompleta = false, ayudaTimer, programador, miraKeys = null, miraTimer;
  const limitarP = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Mientras hay datos en pantalla el equipo se corre a la derecha, para que el texto no lo tape.
  let conTexto = false;
  function barras(instantaneo) {
    const W = app.clientWidth, H = app.clientHeight;
    const b = Math.round(limitarP((H - W / 2.39) / 2, H * .08, H * .15));
    capa.style.setProperty('--barra', b + 'px');
    viewer.setMargenes({l: conTexto && W > 900 ? W * .2 : 0, r: 0, t: b + H * .03, b: b + H * .03}, instantaneo);
  }
  function mostrarAyuda() {
    capa.classList.add('mueve'); clearTimeout(ayudaTimer);
    ayudaTimer = setTimeout(() => capa.classList.remove('mueve'), 2600);
  }
  function pausar(v) {
    if (!activa) return;
    viewer.pelicula.pausar(v); capa.classList.toggle('pausada', v);
    if (sonido) v ? sonido.pausar() : sonido.seguir();
  }
  async function iniciar() {
    if (activa) return; activa = true; conTexto = false;
    h.antes();
    app.classList.add('en-pelicula');
    capa.hidden = false; capa.className = 'pelicula'; void capa.offsetWidth; capa.classList.add('activa');
    for (const s of ['.pelicula-intro p', '.pelicula-intro p + p', '.pd-num', '.pd-tipo', '.pelicula-dato h3', '.pd-detalle', '.pd-coords']) $(s).textContent = '';
    barras();
    if (h.completa.puede && !h.completa.activa()) { entroCompleta = true; h.completa.alternar(); }
    capa.classList.add('preparando');
    // El audio se crea ya, dentro del clic (si se creara después de esperar, el navegador podría
    // bloquearlo); queda en silencio hasta arrancar.
    sonido = crearSonido(viewer.pelicula.guion);
    await viewer.pelicula.preparar();
    capa.classList.remove('preparando');
    if (!activa) return; // salió (Esc) mientras se preparaba
    let reloj = null;
    if (sonido) {
      reloj = sonido.arrancar(.7); sonido.mudo(mudo);
      programador = setInterval(() => sonido && sonido.programar(), 40); sonido.programar();
    }
    viewer.pelicula.iniciar(reloj);
    mostrarAyuda();
  }
  function terminar(natural) {
    if (!activa) return; activa = false;
    clearInterval(programador); clearTimeout(miraTimer); miraKeys = null;
    viewer.pelicula.salir();
    if (sonido) { sonido.cerrar(); sonido = null; }
    capa.classList.remove('activa', 'preparando', 'pausada', 'aclarada', 'mueve', 'a-negro', 'escaneando', 'con-dato', 'con-mira', 'intro-visible');
    $('.pelicula-final').classList.remove('visible');
    $('.pelicula-corte').style.opacity = 0;
    setTimeout(() => { if (!activa) capa.hidden = true; }, 1300);
    app.classList.remove('en-pelicula');
    if (entroCompleta && h.completa.activa()) h.completa.alternar();
    entroCompleta = false;
    h.despues(natural);
  }

  viewer.on('pelicula', e => {
    if (!activa) return;
    switch (e.tipo) {
      case 'aclarar': capa.classList.add('aclarada'); break;
      case 'intro': {
        if (!e.texto) { conTexto = true; barras(true); }
        const [a, b] = capa.querySelectorAll('.pelicula-intro p');
        if (!e.texto) { capa.classList.remove('intro-visible'); break; }
        capa.classList.add('intro-visible'); descifrar(e.segunda ? b : a, e.texto, 700);
        break;
      }
      case 'dato': {
        if (e.ocultar) { capa.classList.add('seco'); capa.classList.remove('con-dato', 'escaneando'); conTexto = false; barras(true); break; }
        capa.classList.remove('seco'); capa.classList.add('con-dato', 'escaneando');
        descifrar($('.pd-num'), String(e.n).padStart(2, '0') + ' / ' + String(e.total).padStart(2, '0'), 300);
        descifrar($('.pd-tipo'), e.lineas[0], 380);
        descifrar($('.pelicula-dato h3'), e.lineas[1], 620);
        descifrar($('.pd-detalle'), e.lineas[2] || '', 760);
        descifrar($('.pd-coords'), e.coords, 900);
        break;
      }
      case 'mira': {
        const m = $('.pelicula-mira');
        miraKeys = e.keys; clearTimeout(miraTimer);
        if (!e.keys) { capa.classList.remove('con-mira'); break; }
        m.querySelector('span').textContent = '[' + e.keys.length + ']';
        capa.classList.remove('con-mira'); void m.offsetWidth; capa.classList.add('con-mira');
        miraTimer = setTimeout(() => capa.classList.remove('con-mira'), 2100);
        break;
      }
      case 'ignicion': {
        const d = $('.pelicula-destello'); d.classList.remove('activo'); void d.offsetWidth; d.classList.add('activo');
        break;
      }
      case 'final': $('.pelicula-final').classList.add('visible'); break;
      case 'negro': capa.classList.add('a-negro'); break;
      case 'fin': terminar(true); break;
    }
  });
  viewer.on('cuadro', () => {
    if (!activa) return;
    const p = viewer.pelicula;
    $('.pelicula-progreso i').style.transform = 'scaleX(' + p.progreso + ')';
    $('.pelicula-corte').style.opacity = p.cortina;
    if (capa.classList.contains('escaneando')) {
      const k = limitarP((p.tiempo - M.rayos) / (M.ojo - M.rayos), 0, 1);
      $('.pelicula-escaneo b').textContent = String(Math.round(k * 100)).padStart(3, '0') + '%';
    }
    if (miraKeys) {
      const r = p.marco(miraKeys), m = $('.pelicula-mira');
      if (r) {
        const W = app.clientWidth, H = app.clientHeight, pad = 10;
        m.style.left = (r.x0 * W - pad) + 'px'; m.style.top = (r.y0 * H - pad) + 'px';
        m.style.width = ((r.x1 - r.x0) * W + 2 * pad) + 'px'; m.style.height = ((r.y1 - r.y0) * H + 2 * pad) + 'px';
      }
    }
  });
  window.addEventListener('resize', () => { if (activa) barras(); });
  capa.addEventListener('click', () => pausar(!viewer.pelicula.pausada));
  capa.addEventListener('pointermove', mostrarAyuda);
  // Durante la película el teclado es solo suyo: ningún otro atajo del visor responde.
  window.addEventListener('keydown', e => {
    if (!activa) return;
    e.stopPropagation();
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') pausar(!viewer.pelicula.pausada);
    else if (k === 'escape') terminar(false);
    else if (k === 'm') { mudo = !mudo; if (sonido) sonido.mudo(mudo); }
    else if (k === 'f') h.completa.alternar();
    else return;
    e.preventDefault(); mostrarAyuda();
  }, true);

  // Con ?depurar en la dirección queda a mano para revisar planos: __pelicula.saltar(segundos).
  if (/[?&]depurar/.test(location.search)) window.__pelicula = viewer.pelicula;
  return {iniciar, terminar, get activa() { return activa; }};
}

// ── Banda sonora sintetizada con Web Audio (sin archivos) ──────────────────────────────────────────
// Re menor, 120 BPM. En el armado, cada escena trae un acorde nuevo y suma una capa (pulso, bajo, platillos,
// arpegio); los golpes de las piezas son parte de la batería y van afinados al acorde. En el encendido la
// base se vacía y vuelve a crecer; en la ignición entra completa; el estallido la suspende y el rearme la
// devuelve hasta el golpe del título. Todo se programa por adelantado en ventanas cortas (programar) sobre
// el reloj del audio, con las mismas marcas y eventos del guion que mueven la imagen.
function crearSonido(guion) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  let ctx;
  try { ctx = new AC(); } catch (err) { return null; }
  const B = 60 / PELICULA_BPM, BAR = 4 * B, M = PELICULA_T;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const ganancia = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const compresor = (umbral, razon, ataque, suelta) => {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = umbral; c.ratio.value = razon; c.attack.value = ataque; c.release.value = suelta; return c;
  };
  // Mezcla: música (se agacha con cada golpe) y golpes → compresor → limitador → volumen final.
  const master = ganancia(0), limite = compresor(-4, 20, .001, .09), comp = compresor(-14, 2.5, .006, .16);
  const salida = ganancia(1), corte = ganancia(1), previo = ganancia(.55); // salida: silencio (M) · corte: el aliento
  // El tope redondea los picos que se le escapan al limitador: nunca satura.
  const tope = ctx.createWaveShaper(), curva = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curva[i] = Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); }
  tope.curve = curva; const mitad = ganancia(.5);
  corte.connect(salida).connect(previo).connect(comp).connect(limite).connect(mitad).connect(tope).connect(master).connect(ctx.destination);
  const golpes = ganancia(1), agacha = ganancia(1), musica = ganancia(1); golpes.connect(corte); musica.connect(agacha).connect(corte);
  const sala = ctx.createConvolver(), largo = Math.round(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, largo, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 4); }
  sala.buffer = ir;
  const grave = ctx.createBiquadFilter(); grave.type = 'highpass'; grave.frequency.value = 220; // la sala no embarra los bajos
  const salaGan = ganancia(.3); grave.connect(sala).connect(salaGan).connect(corte);
  golpes.connect(grave); musica.connect(grave);
  const sat = ctx.createWaveShaper(); {
    const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 2.4) / Math.tanh(2.4); }
    sat.curve = c; sat.oversample = '2x';
  }
  sat.connect(ganancia(.5)).connect(golpes);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // ── Piezas básicas (t en segundos del reloj de audio) ──
  const env = (g, t, ataque, pico, caida) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + ataque + caida);
  };
  const filtro = (tipo, f, q = .7) => { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; return x; };
  const unir = (nodos, destinos) => { for (let i = 1; i < nodos.length; i++) nodos[i - 1].connect(nodos[i]); for (const d of destinos) nodos[nodos.length - 1].connect(d); };
  // Un oscilador con envolvente: de f0 a f1 en `baja` segundos.
  function tono(t, tipo, f0, f1, baja, ataque, pico, caida, destinos, medio) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + baja);
    env(g, t, ataque, pico, caida); unir(medio ? [o, medio, g] : [o, g], destinos); o.start(t); o.stop(t + ataque + caida + .02);
  }
  function soplo(t, filtros, ataque, pico, caida, destino) {
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = ruido; n.loop = true;
    env(g, t, ataque, pico, caida); unir([n, ...filtros, g], [destino]); n.start(t, Math.random()); n.stop(t + ataque + caida + .02);
  }
  // La música baja un instante y vuelve: hace sitio al golpe y da el bombeo.
  function agachar(t, hondo, vuelve = .22) {
    agacha.gain.setTargetAtTime(1 - hondo, t, .004); agacha.gain.setTargetAtTime(1, t + .04, vuelve / 2.5);
  }

  // ── Armonía: bajo y acorde de cada compás ──
  const ACORDES = {Dm: [38, 62, 65, 69], Bb: [34, 62, 65, 70], F: [41, 60, 65, 69], Gm: [31, 62, 67, 70], A: [33, 61, 64, 69]};
  const PROG = ['Dm', 'Dm', 'Dm', 'Dm', 'Bb', 'Bb', 'F', 'F', 'Gm', 'Gm', 'Dm', 'Dm', 'A', 'A', 'Dm', 'Dm', 'Bb', 'A', 'Dm', 'Bb', 'Gm', 'A', 'Dm'];
  const acorde = s => ACORDES[PROG[Math.min(PROG.length - 1, Math.max(0, Math.floor(s / BAR + .001)))]];

  // ── Batería y notas ──
  function bombo(t, v = 1) {
    tono(t, 'sine', 165, 46, .09, .001, .95 * v, .34, [golpes]); soplo(t, [filtro('highpass', 3000)], .001, .1 * v, .012, golpes); agachar(t, .6 * v);
  }
  function palma(t, v = 1) {
    soplo(t, [filtro('bandpass', 1700, .9)], .001, .5 * v, .17, golpes); tono(t, 'triangle', 210, 160, .06, .001, .28 * v, .1, [golpes]);
  }
  const plato = (t, v, caida = .035) => soplo(t, [filtro('highpass', 8200)], .001, .16 * v, caida, musica);
  const redoble = (t, v) => soplo(t, [filtro('bandpass', 1200 + 2200 * v, 1)], .001, .3 * v, .07, golpes);
  function bajo(t, nota, v, brillo) {
    const f = mtof(nota), lp = filtro('lowpass', 300, 4); lp.frequency.setValueAtTime(180 + 1500 * brillo, t); lp.frequency.exponentialRampToValueAtTime(140, t + .2);
    tono(t, 'sawtooth', f, f, 1, .003, .3 * v, .2, [musica], lp); tono(t, 'sine', f, f, 1, .003, .34 * v, .2, [musica]);
  }
  function arpa(t, nota, v, brillo) {
    const lp = filtro('lowpass', 1600, 3); lp.frequency.setValueAtTime(900 + 4200 * brillo, t); lp.frequency.exponentialRampToValueAtTime(500, t + .13);
    tono(t, 'sawtooth', mtof(nota), mtof(nota), 1, .002, .075 * v, .15, [musica], lp);
  }
  function acordeGrande(t, notas, v, dur) { // sierras abiertas: el tema de la ignición
    for (const m of notas) for (const d of [-11, 0, 11]) {
      const f = mtof(m) * Math.pow(2, d / 1200), lp = filtro('lowpass', 4200, .8); lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(900, t + dur);
      tono(t, 'sawtooth', f, f, 1, .004, .045 * v, dur, [musica], lp);
    }
  }

  // ── Efectos ──
  function boom(t, f = 1) {
    tono(t, 'sine', 92, 30, .5, .002, .95 * f, 1.5, [golpes, sat]); soplo(t, [filtro('lowpass', 420)], .001, .6 * f, .5, golpes); agachar(t, .7, .5);
  }
  function choque(t, v = 1) { soplo(t, [filtro('highpass', 3200)], .001, .34 * v, 2.2, golpes); }
  function calce(t, f, n) { // una pieza que calza: golpe, chasquido metálico y la nota del acorde
    f = .35 + f * .95;
    const a = acorde(t - inicio), nota = a[1 + n % 3] + 12;
    tono(t, 'sine', 190, 52, .07, .001, .8 * f, .22, [golpes, sat]);
    soplo(t, [filtro('bandpass', 2600, 1.2)], .0005, .75 * f, .045, golpes);
    for (const [m, v, c] of [[1, .13, .5], [2.76, .07, .16], [5.4, .045, .07]]) tono(t, 'triangle', mtof(nota) * m, mtof(nota) * m, 1, .001, v * (.5 + f * .5), c, [golpes]);
    agachar(t, .45 * f);
  }
  function escaneo(t, dur) { // el holograma: dos tonos finos que trepan y titilan
    const base = mtof(acorde(t - inicio)[1] + 24);
    for (let i = 0; i < 4; i++) tono(t + i * dur / 4, 'sine', base * (1 + i * .25), base * (1.12 + i * .25), dur / 4, .004, .035, dur / 3, [musica]);
  }
  function vuelo(t, dur, v) { // aire que crece hasta el calce y se corta ahí
    const n = ctx.createBufferSource(), bp = filtro('bandpass', 300, 1.4), g = ctx.createGain(); n.buffer = ruido; n.loop = true;
    bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(2600, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.12 + .22 * v, t + dur - .008); g.gain.linearRampToValueAtTime(0, t + dur);
    unir([n, bp, g], [golpes]); n.start(t, Math.random()); n.stop(t + dur + .02);
  }
  function subida(t, dur, v = 1) { // ruido y un tono que trepan, y se cortan justo en la marca
    const n = ctx.createBufferSource(), bp = filtro('bandpass', 300, 1.6), g = ctx.createGain(); n.buffer = ruido; n.loop = true;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(7500, t + dur);
    g.gain.setValueAtTime(.002, t); g.gain.exponentialRampToValueAtTime(.3 * v, t + dur - .01); g.gain.linearRampToValueAtTime(0, t + dur);
    unir([n, bp, g], [musica]); n.start(t); n.stop(t + dur + .02);
    for (const d of [-9, 9]) {
      const o = ctx.createOscillator(), lp = filtro('lowpass', 2400), go = ctx.createGain(); o.type = 'sawtooth'; o.detune.value = d;
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + dur);
      go.gain.setValueAtTime(.001, t); go.gain.exponentialRampToValueAtTime(.06 * v, t + dur - .01); go.gain.linearRampToValueAtTime(0, t + dur);
      unir([o, lp, go], [musica]); o.start(t); o.stop(t + dur + .02);
    }
  }
  function prende(t, i) { // un ventilador: chispa eléctrica, golpe y campana; cada uno más agudo
    const nota = [62, 65, 69, 72, 74, 77, 81][i % 7];
    tono(t, 'sine', 130, 44, .1, .001, .85, .4, [golpes, sat]);
    tono(t, 'square', 120, 60, .12, .001, .16, .1, [golpes], filtro('bandpass', 2400, 1)); soplo(t, [filtro('highpass', 4800)], .0005, .4, .05, golpes);
    for (const [m, v, c] of [[1, .2, 1.4], [2, .08, .8], [2.76, .06, .4]]) tono(t, 'sine', mtof(nota) * m, mtof(nota) * m, 1, .002, v, c, [golpes]);
    agachar(t, .6);
  }
  const tajo = (t, i) => { tono(t, 'sine', 170 + i * 45, 70 + i * 20, .12, .001, .9, .26, [golpes, sat]); palma(t, .45 + i * .1); agachar(t, .5); };
  const brillo = t => [74, 81, 86, 89, 93].forEach((m, i) => tono(t + i * B / 4, 'sine', mtof(m), mtof(m), 1, .004, .06, 2.2, [golpes]));

  // ── Colchón: seis voces que siempre suenan y cambian de nota con el acorde ──
  const colF = filtro('lowpass', 300, .7), colG = ganancia(0); colF.connect(colG).connect(musica);
  const voces = [0, 1, 2, 3, 1, 3].map((v, i) => {
    const o = ctx.createOscillator(), g = ganancia(i ? .07 : .2); o.type = 'sawtooth'; o.detune.value = i % 2 ? 7 : -7; o.connect(g).connect(colF);
    return {o, nota: a => a[v] + (i > 3 ? -12 : 0)};
  });

  let inicio = 0, siguiente = 0, proximo = 0, calces = 0;
  // La base, semicorchea a semicorchea. `pos`: lugar dentro del compás.
  const ARP = [1, 2, 3, 2, 1, 3, 2, 3];
  function semicorchea(n) {
    const s = n * B / 4, t = inicio + s, pos = n % 16, negra = pos % 4 === 0, a = acorde(s);
    if (pos === 0) for (const v of voces) v.o.frequency.setTargetAtTime(mtof(v.nota(a)), t, .012);
    if (s < M.rayos) return;
    if (s < M.ojo) { // armado: una capa más en cada escena
      const e = Math.floor((s - M.rayos) / (2 * BAR)), remate = s >= M.ojo - 2 * B;
      if (e < 2 ? pos % 4 === 0 : e < 4 ? pos % 2 === 0 : true) plato(t, (pos % 4 === 2 ? .9 : negra ? .55 : .3) * (.6 + e * .1));
      if (!remate && (e < 1 ? pos === 0 : e < 3 ? pos === 0 || pos === 10 : negra)) bombo(t, .5 + e * .08);
      if (e >= 2 && !remate && (e < 3 ? pos === 8 : pos === 4 || pos === 12)) palma(t, .3 + e * .05);
      if (e >= 1 && pos % 2 === 0) bajo(t, a[0] + (pos === 14 ? 12 : 0), .45 + e * .07, e * .1);
      if (e >= 3) arpa(t, a[ARP[n % 8]] + (pos >= 8 ? 12 : 0), .5 + (e - 3) * .2, (e - 3) * .25);
      if (remate) redoble(t, .3 + .6 * (s - M.ojo + 2 * B) / (2 * B));
    } else if (s < M.aliento - .01) { // encendido: vacío, y crece hasta el aliento
      const k = (s - M.ojo) / (M.aliento - M.ojo);
      if (pos % 2 === 0) bajo(t, a[0], .5 + k * .3, .08 + k * .5);
      if (pos % 4 === 2 || k > .5) plato(t, .25 + k * .5);
      if (k < .5 ? pos === 0 || pos === 8 : negra) bombo(t, .6 + k * .3);
      if (k > .5) arpa(t, a[ARP[n % 8]] + 12, k * .8, k * .7);
      if (s >= M.ignicion - BAR) redoble(t, .2 + .8 * (s - M.ignicion + BAR) / BAR);
    } else if (s >= M.ignicion && s < M.estalla) { // todo
      if (negra) bombo(t, 1); if (pos === 4 || pos === 12) palma(t, .9);
      plato(t, pos % 4 === 2 ? 1 : .45, pos % 4 === 2 ? .09 : .035);
      if (pos % 4) bajo(t, a[0] + (pos % 4 === 2 ? 12 : 0), .9, .7);
      arpa(t, a[ARP[n % 8]] + (pos % 8 >= 4 ? 24 : 12), 1, .9);
      if ([0, 3, 6, 10, 12].includes(pos)) acordeGrande(t, [a[1], a[2], a[3], a[1] + 12], 1, .3);
    } else if (s >= M.estalla && s < M.final) { // en el aire: solo el arpegio, y el rearme trae de vuelta la batería
      const k = (s - M.estalla) / (M.final - M.estalla);
      arpa(t, a[ARP[n % 8]] + 12, .8, .25 + k * .6);
      if (pos % 4 === 2) plato(t, .5);
      if (k >= .5) { if (pos % 2 === 0) bajo(t, a[0], .6, k * .6); redoble(t, .15 + 1.5 * (k - .5)); }
    } else if (s >= M.final && s < M.negro) { // título: la base se aleja
      const k = 1 - (s - M.final) / (M.negro - M.final);
      arpa(t, a[ARP[n % 8]] + 12, .7 * k, .5 * k); if (pos === 0 && s > M.final) bombo(t, .7 * k); if (pos % 4 === 2) plato(t, .4 * k);
    }
  }
  function marca(e) {
    const t = inicio + e.t;
    switch (e.tipo) {
      case 'boom': boom(t, e.f); break;
      case 'escaneo': escaneo(t, e.dur); break;
      case 'vuela': vuelo(t, e.dur, e.f); break;
      case 'pieza': if (e.f >= .9) boom(t, .6 * e.f); calce(t, e.f, calces++); break;
      case 'encaje': calce(t, e.f, calces++); break;
      case 'subida': subida(t, e.dur, e.f); break;
      case 'ojo': boom(t, .9); prende(t, 0); break;
      case 'led': prende(t, e.i); break;
      case 'tajo': tajo(t, e.i); break;
      case 'ignicion': boom(t, 1.1); choque(t); break;
      case 'estalla': boom(t, 1.1); choque(t, .9); acordeGrande(t, [50, 62, 67, 70, 74], 1.2, 2.4); break;
      case 'final': boom(t, 1.1); choque(t, .8); calce(t, .9, 0); acordeGrande(t, [50, 57, 62, 65, 69, 74], 1.2, 3.4); brillo(t + B); break;
    }
  }
  function automatizar() { // colchón, aliento y volumen
    const at = s => inicio + s, linea = (p, puntos) => puntos.forEach(([s, v], i) => i ? p.linearRampToValueAtTime(v, at(s)) : p.setValueAtTime(v, at(s)));
    linea(colG.gain, [[0, 0], [2, .5], [M.ojo - .02, .8], [M.ojo, .35], [M.aliento, .7], [M.ignicion, .75], [M.estalla, .75], [M.estalla + .3, 1.1], [M.final, .9], [M.fin - .4, 0]]);
    linea(colF.frequency, [[0, 160], [M.rayos, 260], [M.ojo - .02, 1100], [M.ojo, 200], [M.aliento, 1500], [M.ignicion, 2200], [M.estalla, 2000], [M.final - BAR, 700], [M.final, 2600], [M.fin, 200]]);
    const C = corte.gain; C.setValueAtTime(1, at(M.aliento) - .01); C.linearRampToValueAtTime(0, at(M.aliento)); C.setValueAtTime(0, at(M.ignicion) - .003); C.linearRampToValueAtTime(1, at(M.ignicion));
    master.gain.setValueAtTime(.9, at(M.negro)); master.gain.linearRampToValueAtTime(0, at(M.fin));
  }

  const ahora = () => ctx.currentTime;
  return {
    // Empieza la banda sonora dentro de `retardo` segundos y devuelve su reloj: los segundos de lo que se
    // está oyendo, es decir, descontando lo que el sonido tarda en salir (mucho con audífonos Bluetooth).
    arrancar(retardo = .7) {
      inicio = ahora() + retardo; siguiente = 0; proximo = 0; calces = 0;
      master.gain.setValueAtTime(.9, ahora());
      for (const v of voces) { v.o.frequency.setValueAtTime(mtof(v.nota(ACORDES.Dm)), inicio); v.o.start(inicio); }
      automatizar();
      let retraso = null;
      return () => {
        const r = Math.min(.5, Math.max(0, ctx.outputLatency || ctx.baseLatency || 0));
        retraso = retraso === null || Math.abs(r - retraso) > .08 ? r : retraso + (r - retraso) * .02;
        return ctx.currentTime - inicio - retraso;
      };
    },
    programar(hasta = ahora() - inicio + .3) {
      while (siguiente * B / 4 <= hasta) { semicorchea(siguiente); siguiente++; }
      while (proximo < guion.length && guion[proximo].t <= hasta) { if (guion[proximo].t >= 0) marca(guion[proximo]); proximo++; }
    },
    mudo(v) { salida.gain.setTargetAtTime(v ? 0 : 1, ahora(), .05); },
    pausar() { ctx.suspend(); },
    seguir() { ctx.resume(); },
    cerrar() {
      const t = ahora(); master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + .5);
      setTimeout(() => { try { ctx.close(); } catch (err) {} }, 900);
    }
  };
}
