// Modo película: el armado. Cada pieza se escanea como holograma fuera del gabinete, se vuelve real y vuela a
// su sitio para calzar justo en un tiempo de la música, mientras sus datos se descifran en pantalla. Corte a
// negro y silencio. Después, en blanco y negro, una luz rasante recorre fragmentos sueltos. Por último
// despierta: se enciende la corona RGB del GameMax como un ojo, luego un ventilador tras otro, y todo estalla
// en color. Corre sola; Espacio la pausa.
// crearPelicula (motor: piezas, luces y cámara en función del tiempo) vive dentro de view.js;
// montarPelicula (capa de cine, teclado y sonido) la monta ui.js. Cuando hay sonido, el reloj de la
// película es el del audio: así la imagen y la música no se desfasan, y la pausa detiene las dos.

// Textos del cierre: cámbialos a gusto.
const PELICULA = {
  titulo: 'PC 2027',
  bajada: 'Ryzen 5 5600X · Radeon RX 9070 GRE · 32 GB DDR4'
};
const PELICULA_BPM = 100;
// Marcas del guion, en segundos. La imagen y el sonido se arman sobre las mismas, y todas caen en la
// grilla de 100 BPM (negra = 0,6 s, compás = 2,4 s) para que la segunda mitad no pierda el pulso.
const PELICULA_T = {
  rayos: 4.8,        // empieza el armado (seis escenas, 40 negras)
  corte: 28.8,       // negro y silencio, una negra
  fragmentos: 29.4,  // cuatro planos de un compás con luz rasante; el tic-tac sigue, apagado
  sombra: 39,        // negro otra vez, dos negras
  despierta: 40.2,   // la silueta en la oscuridad, tres latidos en la grilla
  ojo: 43.2,         // se enciende la corona del GameMax (cabeza de compás)
  hueco: 49.8,       // una negra de negro y silencio antes de la ignición
  ignicion: 50.4,    // todo a la vez (cabeza de compás)
  final: 57.6,       // título, tras tres compases de color pleno
  negro: 62.4,
  fin: 64
};
// Segundos (desde el ojo) en que se enciende cada ventilador: en negras y corcheas, cada vez más juntos.
const PELICULA_LED = [0, 1.8, 3, 3.6, 4.2, 4.5, 4.8, 5.4];
// Latidos (desde que despierta): negras 1, 3 y 4 del compás que lleva al ojo.
const PELICULA_LATIDOS = [.6, 1.8, 2.4];

function crearPelicula(T, {parts, byKey, cam, encuadre, aplicarAlfa, modoRgb, renderer, scene, camera, quieto, compilar, emitir, alEstado}) {
  const B = 60 / PELICULA_BPM, BAR = 4 * B, M = PELICULA_T;
  const LADO = [0, 0, 1], ATRAS = [0, 0, -1], ARRIBA = [0, 1, 0];
  const limitar = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const curvas = {
    suave: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
    sale: k => 1 - Math.pow(1 - k, 2.6),
    lineal: k => k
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
  // `dur`: tiempos (negras) de la escena; entre todas suman los 40 que van de `rayos` a `corte`.
  // `llega`: en qué tiempo calza cada pieza. Antes necesita su vuelo (VUELO segundos: escaneo y viaje).
  const VUELO = 1.2;
  const ARMADO = [
    {dur: 6, keys: ['chassis', 'roofIO'], ver: ['chassis'], de: [1.05, .34, .9], a: [.66, .16, 1.08], llega: [4, 4], desde: ARRIBA},
    {dur: 8, keys: ['board', 'cpu'], ver: ['board'], de: [.62, .2, .92], a: [.2, .1, 1.22], llega: [2.5, 5.5], desde: LADO},
    {dur: 8, keys: ['hyper1', 'hyper2', 'patriot', 'nvme', 'cooler'], ver: ['board'], de: [.95, .26, 1.12], a: [.5, .14, 1.08], llega: [2, 2.5, 3, 4.5, 7], desde: LADO},
    // La fuente y los discos entran por el lado del panel de servicio: la cámara pasa atrás.
    {dur: 6, keys: ['psu', 'wd', 'bx', 'mx'], ver: ['chassis'], de: [-2.45, .2, .98], a: [-2.85, .12, 1.12], llega: [2, 4.5, 4.9, 5.3],
      desde: {psu: ATRAS, wd: LADO, bx: ATRAS, mx: ATRAS}},
    {dur: 5, keys: ['gpu'], ver: ['gpu', 'cooler'], de: [.78, .2, .86], a: [.42, .1, 1.04], llega: [3.5], desde: LADO},
    {dur: 7, keys: [...VENT, 'loom', 'cablesTraseros', 'dustTop', 'service', 'glassSide', 'glassFront'], ver: ['chassis'], de: [.4, .24, .82], a: [.86, .1, .98],
      llega: [2, 2.5, 3, 3.5, 4, 4.25, 4.5, 3, 3, 5.25, 5.25, 5.75, 6.25],
      desde: {lado0: LADO, lado1: LADO, trasero: [-1, 0, 0], rojoInf: LADO, techo0: ARRIBA, techo1: ARRIBA, techo2: ARRIBA,
        loom: ATRAS, cablesTraseros: [-1, 0, 0], dustTop: ARRIBA, service: ATRAS, glassSide: LADO, glassFront: [1, 0, 0]}}
  ];
  // Desde qué distancia (mm) llega cada una; las grandes, desde más lejos.
  const LEJOS = {chassis: 46, roofIO: 46, board: 190, cpu: 80, cooler: 170, gpu: 165, psu: 240, wd: 190, nvme: 80, hyper1: 110, hyper2: 110, patriot: 110,
    glassSide: 210, glassFront: 210, service: 190, dustTop: 120, trasero: 120, loom: 90};
  // Las que además sacuden un poco la cámara al calzar.
  const PESO = {chassis: .7, board: .3, cpu: .12, cooler: .35, psu: .35, gpu: .7, glassSide: .25, glassFront: .4};
  // ── Acto II · Fragmentos ─────────────────────────────────────────────────────────────────────────
  // Planos cercanos a oscuras; una franja de luz (foco estrecho) se desliza por `barrido` sobre el punto `t`.
  // `luz`: desde dónde ilumina, relativo al punto. `chasis`: encuadra el gabinete entero en vez de un punto.
  const DUR_F = 2.4; // un compás por plano
  const FRAG = [
    {pieza: 'cooler', de: [.95, .16, 1.25], a: [.6, .1, 1.5], luz: [230, 170, 200], barrido: [150, -60, 0]},
    {t: [10 + PC_OFFSET[0], 104 + PC_OFFSET[1], 100 + PC_OFFSET[2]], f: 120, de: [.8, .12], a: [.25, .08], luz: [-30, 190, 230], barrido: [230, 0, 0]},
    // Los dos ventiladores laterales, junto al frente.
    {t: [140, 250, -40], f: 380, de: [.05, .1], a: [.4, .18], luz: [240, 60, 260], barrido: [0, 380, 0]},
    {chasis: true, de: [.98, -.05, .92], a: [.74, .02, 1.02], luz: [560, 300, 260], barrido: [0, 0, 620]}
  ];

  const cercano = (desde, hacia) => desde + Math.atan2(Math.sin(hacia - desde), Math.cos(hacia - desde));
  const tomas = [], vuelos = new Map(), impactos = [], eventos = [];
  const ev = (t, tipo, extra) => eventos.push({t, tipo, ...extra});
  const poseVer = (ver, [a, b, z]) => { const e = encuadre(ver.filter(k => byKey.has(k)), a, b); return e && {t: e.t, a, b, f: e.f, w: e.w, z}; };
  const poseMacro = (m, [a, b]) => ({t: new T.Vector3(...m.t), a, b, f: m.f, w: m.f * 1.4, z: 1});
  function toma(T0, dur, p0, p1, curva = 'sale') { if (p0 && p1) tomas.push({T: T0, dur, p0, p1, curva: curvas[curva]}); }
  const centro = keys => { const b = new T.Box3(); for (const k of keys) { const p = byKey.get(k); if (p) b.union(p.box); } return b.isEmpty() ? null : b.getCenter(new T.Vector3()); };
  const num = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1).padStart(5, '0');

  // Intro: negro, un texto que se descifra y un golpe grave.
  ev(0, 'aclarar');
  ev(.9, 'intro', {texto: 'PROYECTO PC-2027'});
  ev(2.4, 'boom', {f: .7});
  ev(2.6, 'intro', {texto: 'SECUENCIA DE ARMADO', segunda: true});
  ev(M.rayos - .25, 'intro', {texto: null});

  const total = Object.keys(DATOS).filter(k => byKey.has(k)).length;
  let n = 0;
  let inicioEscena = M.rayos;
  ARMADO.forEach((s, i) => {
    const t0 = inicioEscena; inicioEscena += s.dur * B;
    toma(t0, s.dur * B, poseVer(s.ver, s.de), poseVer(s.ver, s.a), i ? 'sale' : 'suave');
    s.keys.forEach((k, j) => {
      if (!byKey.has(k) || vuelos.has(k)) return;
      const llegada = t0 + s.llega[Math.min(j, s.llega.length - 1)] * B, grande = k === 'chassis' || k === 'roofIO';
      const dur = grande ? 2.4 : VUELO, inicio = llegada - dur;
      const dir = Array.isArray(s.desde) ? s.desde : s.desde && s.desde[k];
      const off = dir && !quieto.matches ? new T.Vector3(...dir).normalize().multiplyScalar(LEJOS[k] ?? 130) : null;
      // solida: cuándo deja de ser holograma; desde ahí viaja hasta `llegada`.
      vuelos.set(k, {inicio, solida: inicio + dur * (grande ? .78 : .4), llegada, off, semilla: (j * 37 + i * 11) % 17});
      if (k !== 'roofIO') ev(llegada, 'pieza', {f: grande ? 1 : k === 'gpu' ? .95 : s.keys.length > 5 ? .45 : .75});
      if (PESO[k]) { impactos.push({t: llegada, f: PESO[k]}); ev(llegada - dur * .6, 'vuela', {dur: dur * .6}); }
      const d = DATOS[k];
      if (d) {
        const keys = (d.grupo || [k]).filter(x => byKey.has(x)), c = centro(keys);
        ev(inicio + .02, 'dato', {n: ++n, total, lineas: d.lineas, coords: c ? `X ${num(c.x)}  Y ${num(c.y)}  Z ${num(c.z)}` : ''});
        ev(inicio + .02, 'mira', {keys});
      }
    });
  });
  // Lo que no está en el guion aparece con el gabinete.
  const conChasis = vuelos.get('chassis');
  for (const p of parts) if (!vuelos.has(p.key)) vuelos.set(p.key, {...(conChasis || {inicio: M.rayos, solida: M.rayos, llegada: M.rayos}), off: null, semilla: 3});
  ev(M.corte - 2.4, 'subida', {dur: 2.4});
  ev(M.corte - .15, 'dato', {ocultar: true}); ev(M.corte - .15, 'mira', {keys: null});

  // Acto II: blanco y negro, luz rasante y un golpe por plano.
  ev(M.corte, 'gris', {v: true});
  FRAG.forEach((f, i) => {
    const t0 = M.fragmentos + i * DUR_F;
    if (f.pieza) toma(t0, DUR_F, poseVer([f.pieza], f.de), poseVer([f.pieza], f.a), 'lineal');
    else if (f.chasis) toma(t0, DUR_F, poseVer(['chassis'], f.de), poseVer(['chassis'], f.a), 'lineal');
    else toma(t0, DUR_F, poseMacro(f, f.de), poseMacro(f, f.a), 'lineal');
    ev(t0, 'braam', {f: i === FRAG.length - 1 ? 1.3 : .85 + i * .1, dur: DUR_F + .2}); ev(t0, 'barrido', {dur: DUR_F});
    impactos.push({t: t0, f: .35});
  });

  // Acto III: la silueta respira en la oscuridad, latidos, y despierta.
  // Dos planos: la silueta se acerca despacio; en el ojo, corte a la corona del GameMax y la cámara
  // retrocede mientras se enciende un ventilador tras otro, hasta ver el gabinete entero.
  toma(M.sombra, M.ojo - M.sombra, poseVer(['chassis'], [.7, -.08, .9]), poseVer(['chassis'], [.62, -.04, 1.06]), 'lineal');
  toma(M.ojo, M.ignicion - M.ojo, poseVer(['cooler'], [.5, .04, 1.18]), poseVer(['chassis'], [.56, -.02, .98]), 'suave');
  for (const d of PELICULA_LATIDOS) ev(M.despierta + d, 'latido');
  ev(M.ojo, 'gris', {v: false}); ev(M.ojo, 'ojo'); impactos.push({t: M.ojo, f: .45});
  const nLed = modoRgb ? modoRgb.cantidad : 0;
  for (let i = 1; i < nLed; i++) { const t = M.ojo + PELICULA_LED[Math.min(i, PELICULA_LED.length - 1)]; ev(t, 'led', {i}); impactos.push({t, f: .18 + i * .04}); }
  ev(M.ojo + 4 * B, 'subida', {dur: M.hueco - M.ojo - 4 * B}); // trepa desde el compás siguiente al ojo
  ev(M.ignicion, 'ignicion'); impactos.push({t: M.ignicion, f: 1.5});
  // Final: la cámara se aleja girando mientras todo se calma; el título y negro.
  // Gira por el lado de los cristales y se detiene en la mejor vista; en el título, el equipo sube y deja libre el tercio inferior.
  const cierre0 = poseVer(['chassis'], [-.06, .05, 1.16]), cierre1 = poseVer(['chassis'], [.66, .12, .98]), cierre2 = poseVer(['chassis'], [.84, .1, .78]);
  if (cierre2) cierre2.t.y -= 112;
  toma(M.ignicion, M.final - M.ignicion, cierre0, cierre1, 'suave');
  toma(M.final, M.fin - M.final + 1, cierre1, cierre2, 'suave');
  ev(M.final, 'final'); ev(M.negro, 'negro'); ev(M.fin + .2, 'fin');
  eventos.sort((x, y) => x.t - y.t); impactos.sort((x, y) => x.t - y.t);

  // Negro entre actos y fundidos de los fragmentos (lo pinta la capa de cine).
  const NEGROS = [[-9, M.rayos], [M.corte, M.fragmentos], [M.sombra, M.despierta], [M.hueco, M.ignicion]];
  function cortina(t) {
    for (const [a, b] of NEGROS) if (t >= a && t < b) return 1;
    if (t >= M.fragmentos && t < M.sombra) {
      const l = (t - M.fragmentos) % DUR_F;
      return Math.max(0, 1 - l / .08, 1 - (DUR_F - l) / .38);
    }
    if (t >= M.despierta && t < M.despierta + 1.6) return 1 - (t - M.despierta) / 1.6;
    if (t >= M.fin) return 1;
    return 0;
  }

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

  // ── Luces propias: un foco estrecho (la franja de luz) y un contraluz que sigue a la cámara ─────────
  const foco = new T.SpotLight(0xf4f8ff, 0, 0, .16, .7, 0);
  const contra = new T.DirectionalLight(0xd6e4ff, 0);
  // Polvo suspendido: brilla apenas en la oscuridad y mucho donde lo cruza el foco.
  const NP = 1500, posP = new Float32Array(NP * 3), semP = new Float32Array(NP);
  for (let i = 0; i < NP; i++) {
    posP.set([-330 + Math.random() * 660, -40 + Math.random() * 640, -260 + Math.random() * 520], i * 3); semP[i] = Math.random();
  }
  const geoP = new T.BufferGeometry();
  geoP.setAttribute('position', new T.BufferAttribute(posP, 3)); geoP.setAttribute('semilla', new T.BufferAttribute(semP, 1));
  const uP = {gama: {value: 2.2}, tiempo: {value: 0}, escala: {value: 800}, luzPos: {value: new T.Vector3()}, luzDir: {value: new T.Vector3(0, -1, 0)},
    cono: {value: .98}, haz: {value: 0}, ambiente: {value: 0}, color: {value: new T.Color(.82, .87, 1)}};
  const polvo = new T.Points(geoP, new T.ShaderMaterial({uniforms: uP, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `uniform float tiempo, escala, cono; uniform vec3 luzPos, luzDir; attribute float semilla; varying float vLuz, vS;
void main(){
  vec3 p = position;
  p.y = mod(p.y + tiempo * (2. + semilla * 5.) + 40., 640.) - 40.;
  p.x += sin(tiempo * .23 + semilla * 40.) * 9.; p.z += cos(tiempo * .19 + semilla * 23.) * 9.;
  vLuz = smoothstep(cono, mix(cono, 1., .6), dot(normalize(p - luzPos), luzDir)); vS = semilla;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = clamp((.8 + semilla * 1.9) * escala / -mv.z, 1., 14.);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform float haz, ambiente, gama; uniform vec3 color; varying float vLuz, vS;
void main(){ float a = smoothstep(.5, 0., length(gl_PointCoord - .5));
  float b = (ambiente * (.3 + vS) + vLuz * haz * (.4 + vS)) * a; if (b < .002) discard; gl_FragColor = vec4(pow(color * b, vec3(gama)), 1.); }`}));
  polvo.frustumCulled = false; polvo.visible = false;
  let lucesPuestas = false;
  const tam = new T.Vector2(), adelante = new T.Vector3(), aux = new T.Vector3(), violeta = new T.Color(.78, .66, 1), frio = new T.Color(.82, .87, 1);

  function iluminar(t) {
    let pen = 1, rim = 0, foc = 0, amb = .09, br = 1;
    const fi = Math.floor((t - M.fragmentos) / DUR_F);
    if (t < M.corte) {
      // A oscuras mientras el gabinete es un holograma; al volverse sólido entra la luz de estudio.
      const k = curvas.suave(limitar((t - vuelos.get('chassis').solida + .15) / 1.1, 0, 1));
      pen = 1 - .92 * k; rim = 1.7 * k; amb = .1 + .06 * k;
    }
    else if (fi >= 0 && fi < FRAG.length) {
      const f = FRAG[fi], k = ((t - M.fragmentos) % DUR_F) / DUR_F;
      const c = f.chasis || f.pieza ? (centro([f.pieza || 'chassis']) || new T.Vector3(0, 245, 0)) : aux.set(...f.t);
      foco.target.position.copy(c).add(new T.Vector3(...f.barrido).multiplyScalar(k - .5));
      foco.position.copy(foco.target.position).add(new T.Vector3(...f.luz));
      pen = .8; foc = (f.chasis ? 26 : 17) * Math.pow(Math.sin(Math.PI * limitar(k * 1.1, 0, 1)), .5);
      rim = f.chasis ? 1.8 : 1; amb = .035;
    } else if (t < M.ignicion) { rim = t < M.despierta ? 0 : (t < M.ojo ? 5 : 1.1) * limitar((t - M.despierta) / 1.6, 0, 1); amb = .03; br = .8; }
    else { const d = t - M.ignicion; pen = 1 - curvas.suave(limitar(d / 1.8, 0, 1)); rim = .45; br = 1 + 1.5 * Math.exp(-d / .45); amb = .22; }
    if (modoRgb) { modoRgb.penumbra = pen; modoRgb.brillo = br; }
    // El contraluz viene de detrás del gabinete, siempre opuesto a la cámara y un poco desde arriba.
    adelante.set(Math.sin(cam.a) * Math.cos(cam.b), Math.sin(cam.b), Math.cos(cam.a) * Math.cos(cam.b));
    contra.target.position.copy(cam.t); contra.position.copy(cam.t).addScaledVector(adelante, -900).add(aux.set(0, 520, 0));
    contra.intensity = rim; foco.intensity = foc;
    renderer.getDrawingBufferSize(tam);
    uP.escala.value = tam.y / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    uP.tiempo.value = t; uP.gama.value = 2.2; uP.ambiente.value = amb; uP.haz.value = foc * .09;
    uP.luzPos.value.copy(foco.position); uP.luzDir.value.copy(foco.target.position).sub(foco.position).normalize();
    uP.cono.value = Math.cos(foco.angle);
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
      const ver = brillo > .02;
      if (ver !== r.verGemelas) { r.verGemelas = ver; for (const g of r.gemelas) g.visible = ver; }
      r.uG.alfa.value = brillo;
      const base = bases.get(p.key), pos = p.group.position;
      if (v.off && t < v.llegada) {
        const e = curvas.suave(limitar((t - v.solida) / (v.llegada - v.solida), 0, 1));
        pos.copy(base).addScaledVector(v.off, 1 - e); mueve = true;
      } else if (!pos.equals(base)) { pos.copy(base); mueve = true; }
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
    foco.intensity = 0; contra.intensity = 0; polvo.visible = false;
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
      if (!lucesPuestas) { lucesPuestas = true; scene.add(foco, foco.target, contra, contra.target, polvo); }
      if (modoRgb) modoRgb.prepararLuces();
      polvo.visible = true;
      try { await compilar(); modoRayos(true); await compilar(); } catch (err) {}
      modoRayos(false); polvo.visible = false;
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
        if (r === ultimoReloj) { relojQuieto += dt; if (relojQuieto > .6) reloj = null; else return true; }
        else { relojQuieto = 0; ultimoReloj = r; t = r; }
      }
      if (!reloj) t += dt;
      const tv = Math.max(0, t);
      camara(tv); piezas(tv); iluminar(tv);
      for (const e of eventos) {
        if (e.t <= antes) continue; if (e.t > t) break;
        if (e.tipo === 'ojo' && modoRgb) { modoRgb.set(true, {tiempos: PELICULA_LED, rampa: .3, subida: .25}); alEstado(); }
        emitir(e);
        if (!activa) return false; // 'fin' cierra la película
      }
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
  function barras() {
    const W = app.clientWidth, H = app.clientHeight;
    const b = Math.round(limitarP((H - W / 2.39) / 2, H * .08, H * .15));
    capa.style.setProperty('--barra', b + 'px');
    viewer.setMargenes({l: conTexto && W > 900 ? W * .2 : 0, r: 0, t: b + H * .03, b: b + H * .03});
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
    app.classList.remove('pelicula-gris');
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
        if (!e.texto) { conTexto = true; barras(); }
        const [a, b] = capa.querySelectorAll('.pelicula-intro p');
        if (!e.texto) { capa.classList.remove('intro-visible'); break; }
        capa.classList.add('intro-visible'); descifrar(e.segunda ? b : a, e.texto, 700);
        break;
      }
      case 'dato': {
        if (e.ocultar) { capa.classList.remove('con-dato', 'escaneando'); conTexto = false; setTimeout(barras, 150); break; }
        capa.classList.add('con-dato', 'escaneando');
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
      case 'gris': app.classList.toggle('pelicula-gris', e.v); break;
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
      const k = limitarP((p.tiempo - M.rayos) / (M.corte - M.rayos), 0, 1);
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
// Re menor, oscura: un dron grave que respira, un tic-tac que se acelera durante la radiografía, silencios
// secos, "braams" (metales graves y saturados) en cada fragmento, latidos, un golpe por ventilador que se
// enciende y, en la ignición, todo junto con un colchón de acordes y un pulso épico. Todo se programa por
// adelantado en ventanas cortas (programar) sobre el reloj del audio, con las mismas marcas del guion.
function crearSonido(guion) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  let ctx;
  try { ctx = new AC(); } catch (err) { return null; }
  const B = 60 / PELICULA_BPM, M = PELICULA_T;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .25; comp.connect(master);
  const salida = ctx.createGain(); salida.connect(comp);           // silencio (M)
  const corte = ctx.createGain(); corte.connect(salida);           // los silencios del guion
  const sala = ctx.createConvolver(), largo = Math.round(ctx.sampleRate * 4.5), ir = ctx.createBuffer(2, largo, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 2.6); }
  sala.buffer = ir; const salaGan = ctx.createGain(); salaGan.gain.value = .34; sala.connect(salaGan).connect(corte);
  const bus = ctx.createGain(); bus.connect(corte); bus.connect(sala);   // con sala
  const seco = ctx.createGain(); seco.connect(corte);                   // sin sala
  const sat = ctx.createWaveShaper(); {
    const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 2.4) / Math.tanh(2.4); }
    sat.curve = c; sat.oversample = '2x';
  }
  const satGan = ctx.createGain(); satGan.gain.value = .8; sat.connect(satGan); satGan.connect(bus);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const fuenteRuido = () => { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; return s; };
  const env = (g, t, ataque, pico, caida) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + ataque + caida);
  };
  const filtro = (tipo, f, q = .7) => { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; return x; };
  const osc = (tipo, f) => { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; return o; };

  // ── Instrumentos (t en segundos del reloj de audio) ──
  function boom(t, f = 1) { // golpe grave que baja y retumba
    const o = osc('sine', 62), g = ctx.createGain();
    o.frequency.setValueAtTime(64, t); o.frequency.exponentialRampToValueAtTime(27, t + 2.2);
    env(g, t, .006, .95 * f, 2.6); o.connect(g); g.connect(seco); g.connect(sat); o.start(t); o.stop(t + 3);
    const n = fuenteRuido(), gn = ctx.createGain(); env(gn, t, .004, .45 * f, 1.6);
    n.connect(filtro('lowpass', 260)).connect(gn).connect(bus); n.start(t, Math.random()); n.stop(t + 2);
  }
  function tic(t, v) { // el reloj de la radiografía
    const n = fuenteRuido(), g = ctx.createGain(); env(g, t, .0008, .2 * v, .022);
    n.connect(filtro('bandpass', 5600, 4)).connect(g).connect(bus); n.start(t, Math.random()); n.stop(t + .05);
  }
  function pulsoGrave(t, v) {
    const o = osc('sine', 56), g = ctx.createGain(); o.frequency.setValueAtTime(58, t); o.frequency.exponentialRampToValueAtTime(41, t + .2);
    env(g, t, .004, .5 * v, .28); o.connect(g).connect(seco); o.start(t); o.stop(t + .35);
  }
  function pieza(t, f) { // una pieza que se materializa: golpe sordo y un ping digital lejano
    const o = osc('sine', 90), g = ctx.createGain(); o.frequency.setValueAtTime(96, t); o.frequency.exponentialRampToValueAtTime(42, t + .25);
    env(g, t, .003, .55 * f, .32); o.connect(g).connect(seco); o.start(t); o.stop(t + .4);
    for (const [fr, v, d] of [[1318.5, .05, 0], [1975.5, .03, .045]]) {
      const p = osc('sine', fr), gp = ctx.createGain(); env(gp, t + d, .002, v * f, .5); p.connect(gp).connect(bus); p.start(t + d); p.stop(t + d + .6);
    }
    const n = fuenteRuido(), gn = ctx.createGain(); env(gn, t, .001, .08 * f, .05);
    n.connect(filtro('highpass', 6000)).connect(gn).connect(bus); n.start(t, Math.random()); n.stop(t + .08);
  }
  function braam(t, f = 1, dur = 2.6) { // metales graves, saturados, con el filtro abriéndose y cerrándose
    const lp = filtro('lowpass', 120, 2.2), g = ctx.createGain();
    lp.frequency.setValueAtTime(110, t); lp.frequency.exponentialRampToValueAtTime(700 + 500 * f, t + .22);
    lp.frequency.exponentialRampToValueAtTime(160, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * f, t + .05);
    g.gain.setTargetAtTime(.17 * f, t + .3, .5); g.gain.setTargetAtTime(0, t + dur - .5, .35);
    lp.connect(g); g.connect(sat); g.connect(bus);
    for (const [m, d] of [[26, -9], [26, 9], [38, -6], [38, 7], [45, 4], [50, -5]]) {
      const o = osc('sawtooth', mtof(m)); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + .5);
    }
    boom(t, .55 * f);
  }
  function barrido(t, dur, v = .09) { // el aire que mueve la franja de luz
    const n = fuenteRuido(), bp = filtro('bandpass', 500, 5), g = ctx.createGain();
    bp.frequency.setValueAtTime(420, t); bp.frequency.exponentialRampToValueAtTime(3600, t + dur * .55); bp.frequency.exponentialRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .5); g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(bp).connect(g).connect(bus); n.start(t, Math.random()); n.stop(t + dur + .05);
  }
  function latido(t) {
    for (const [d, v] of [[0, 1], [.27, .7]]) {
      const o = osc('sine', 60), g = ctx.createGain(); o.frequency.setValueAtTime(64, t + d); o.frequency.exponentialRampToValueAtTime(38, t + d + .16);
      env(g, t + d, .006, .85 * v, .26); o.connect(g).connect(seco); o.connect(sat); o.start(t + d); o.stop(t + d + .35);
    }
  }
  function golpeLed(t, i) { // cada ventilador que despierta: golpe y una campana oscura que sube
    const NOTAS = [62, 65, 69, 72, 74, 77, 81];
    pulsoGrave(t, .9); boom(t, .28 + i * .05);
    const f0 = mtof(NOTAS[Math.min(i, NOTAS.length - 1)]);
    for (const [m, v] of [[1, .07], [2.76, .022], [5.4, .01]]) {
      const o = osc('sine', f0 * m), g = ctx.createGain(); env(g, t, .002, v, 1.8 / m); o.connect(g).connect(bus); o.start(t); o.stop(t + 2);
    }
  }
  function subida(t, dur) { // ruido y un tono que trepan hasta cortarse en seco
    const n = fuenteRuido(), bp = filtro('bandpass', 300, 2), g = ctx.createGain();
    bp.frequency.setValueAtTime(240, t); bp.frequency.exponentialRampToValueAtTime(6800, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + dur - .02); g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(bp).connect(g).connect(bus); n.start(t); n.stop(t + dur + .05);
    for (const d of [-8, 8]) {
      const o = osc('sawtooth', 73.4), go = ctx.createGain(); o.detune.value = d;
      o.frequency.setValueAtTime(73.4, t); o.frequency.exponentialRampToValueAtTime(587, t + dur);
      go.gain.setValueAtTime(0, t); go.gain.linearRampToValueAtTime(.04, t + dur - .02); go.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(filtro('lowpass', 1800)).connect(go).connect(bus); o.start(t); o.stop(t + dur + .05);
    }
  }
  function choque(t) { // platillo enorme de la ignición
    const n = fuenteRuido(), g = ctx.createGain(); env(g, t, .002, .32, 3.2);
    n.connect(filtro('highpass', 2600)).connect(g).connect(bus); n.start(t); n.stop(t + 3.4);
  }
  function bombo(t, v = 1) {
    const o = osc('sine', 150), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + .14);
    env(g, t, .002, .9 * v, .5); o.connect(g).connect(seco); o.start(t); o.stop(t + .6);
  }
  function caja(t, v = 1) { // golpe de caja grande con mucha sala
    const n = fuenteRuido(), g = ctx.createGain(); env(g, t, .001, .34 * v, .3);
    n.connect(filtro('bandpass', 1500, .8)).connect(g).connect(bus); n.start(t, Math.random()); n.stop(t + .4);
    const o = osc('triangle', 190), go = ctx.createGain(); o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(140, t + .1);
    env(go, t, .001, .25 * v, .14); o.connect(go).connect(bus); o.start(t); o.stop(t + .2);
  }
  function arpa(t, nota, v) {
    const o = osc('sawtooth', mtof(nota)), lp = filtro('lowpass', 1600, 3), g = ctx.createGain();
    lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + .14);
    env(g, t, .002, .035 * v, .16); o.connect(lp).connect(g).connect(bus); o.start(t); o.stop(t + .2);
  }
  function brillo(t) { // destellos agudos sobre el título
    [86, 89, 93, 98].forEach((m, i) => {
      const o = osc('sine', mtof(m)), g = ctx.createGain(); env(g, t + i * .09, .01, .02, 2.4); o.connect(g).connect(bus); o.start(t + i * .09); o.stop(t + i * .09 + 2.6);
    });
  }

  // ── Dron (siempre sonando, se mueve por automatización) y colchón del final ──
  const dronF = filtro('lowpass', 140, 2.5), dronG = ctx.createGain(); dronG.gain.value = 0; dronF.connect(dronG).connect(bus);
  const lfo = osc('sine', .07), lfoG = ctx.createGain(); lfoG.gain.value = 45; lfo.connect(lfoG).connect(dronF.frequency);
  const dron = [[26, 0, 'sine', 1.4], [38, -9, 'sawtooth', .5], [38, 9, 'sawtooth', .5], [45, 4, 'sawtooth', .28]].map(([m, d, tipo, v]) => {
    const o = osc(tipo, mtof(m)), g = ctx.createGain(); o.detune.value = d; g.gain.value = v * .3; o.connect(g).connect(dronF); return o;
  });
  const colF = filtro('lowpass', 400, .6), bombeo = ctx.createGain(), colG = ctx.createGain(); colG.gain.value = 0;
  colG.connect(colF).connect(bombeo).connect(bus);
  const colchon = [50, 53, 57, 60, 64, 69].map((m, i) => {
    const a = osc('sawtooth', mtof(m)), b = osc('triangle', mtof(m)), g = ctx.createGain();
    a.detune.value = i % 2 ? 6 : -6; g.gain.value = .05 / (1 + i * .15); a.connect(g); b.connect(g); g.connect(colG); return [a, b];
  });
  const ARP = [62, 69, 72, 76, 74, 69, 65, 72];

  let inicio = 0, siguiente = 0, proximo = 0;
  function semicorchea(n) {
    const s = n * B / 4, t = inicio + s, pos = n % 16;
    if (s >= M.rayos && s < M.corte - .01) { // radiografía: el tic-tac se vuelve más denso escena a escena
      const e = Math.floor((s - M.rayos) / (8 * B));
      const dens = [4, 2, 2, 1, 1][Math.min(e, 4)];
      if (pos % dens === 0) tic(t, (pos % 4 === 0 ? 1 : .55) * (.55 + e * .12));
      if (e >= 1 && (pos === 0 || pos === 8 || (e >= 3 && pos % 4 === 0))) pulsoGrave(t, .5 + e * .1);
    }
    if (s >= M.fragmentos && s < M.sombra - .01) { // fragmentos: el reloj sigue, lejano, para no perder el pulso
      if (pos % 4 === 0) tic(t, pos % 8 === 4 ? .5 : .32);
      if (pos === 4 || pos === 12) pulsoGrave(t, .32);
    }
    if (s >= M.ignicion && s < M.negro) { // final: pulso épico a medio tiempo y un arpegio que vibra
      const k = s < M.final + 2 * B * 4 ? 1 : Math.max(0, 1 - (s - M.final - 8 * B) / 3);
      if (pos === 0 || pos === 10) { bombo(t, k); bombeo.gain.setValueAtTime(.35, t); bombeo.gain.linearRampToValueAtTime(1, t + .4); }
      if (pos === 8) caja(t, k);
      arpa(t, ARP[n % 8] + (pos >= 8 ? 12 : 0), .9 * k);
    }
  }
  function marca(e) {
    const t = inicio + e.t;
    switch (e.tipo) {
      case 'boom': boom(t, e.f); break;
      case 'pieza': pieza(t, e.f); break;
      case 'braam': braam(t, e.f, e.dur); break;
      case 'barrido': barrido(t, e.dur); break;
      case 'vuela': barrido(t, e.dur, .05); break;
      case 'latido': latido(t); break;
      case 'ojo': braam(t, .7, 3.4); pulsoGrave(t, 1); break;
      case 'led': golpeLed(t, e.i); break;
      case 'subida': subida(t, e.dur); break;
      case 'ignicion': braam(t, 1.6, 4.2); boom(t, 1.3); choque(t); break;
      case 'final': boom(t, .6); brillo(t + .1); break;
    }
  }
  function automatizar() { // dron, silencios, colchón y volumen
    const at = s => inicio + s, g = dronG.gain, f = dronF.frequency;
    g.setValueAtTime(0, at(0)); g.linearRampToValueAtTime(.55, at(3.5)); g.linearRampToValueAtTime(.8, at(M.corte));
    f.setValueAtTime(110, at(0)); f.linearRampToValueAtTime(320, at(M.corte));
    f.setValueAtTime(170, at(M.fragmentos)); g.setValueAtTime(.6, at(M.fragmentos));
    g.setValueAtTime(.6, at(M.sombra)); g.linearRampToValueAtTime(.45, at(M.ojo));
    f.setValueAtTime(130, at(M.despierta)); f.linearRampToValueAtTime(700, at(M.hueco));
    g.linearRampToValueAtTime(.7, at(M.hueco)); g.setValueAtTime(.32, at(M.ignicion)); g.linearRampToValueAtTime(0, at(M.fin));
    // Silencios secos: el corte de la radiografía, el negro antes de despertar y el hueco de la ignición.
    const C = corte.gain;
    for (const [a, b] of [[M.corte, M.fragmentos], [M.sombra, M.despierta], [M.hueco, M.ignicion]]) {
      C.setValueAtTime(1, at(a) - .012); C.linearRampToValueAtTime(0, at(a)); C.setValueAtTime(0, at(b) - .004); C.linearRampToValueAtTime(1, at(b));
    }
    colG.gain.setValueAtTime(0, at(M.ignicion)); colG.gain.linearRampToValueAtTime(.7, at(M.ignicion + 1.2));
    colF.frequency.setValueAtTime(500, at(M.ignicion)); colF.frequency.exponentialRampToValueAtTime(3400, at(M.ignicion + 1.5));
    colF.frequency.setValueAtTime(3400, at(M.final)); colF.frequency.exponentialRampToValueAtTime(420, at(M.fin));
    colG.gain.setValueAtTime(.7, at(M.negro - 1)); colG.gain.linearRampToValueAtTime(0, at(M.fin + .3));
    master.gain.setValueAtTime(.9, at(M.fin - .6)); master.gain.linearRampToValueAtTime(0, at(M.fin + .4));
  }

  const ahora = () => ctx.currentTime;
  return {
    // Empieza la banda sonora dentro de `retardo` segundos y devuelve su reloj (segundos desde el comienzo).
    arrancar(retardo = .7) {
      inicio = ahora() + retardo; siguiente = 0; proximo = 0;
      master.gain.setValueAtTime(.9, ahora());
      lfo.start(inicio); for (const o of dron) o.start(inicio);
      for (const [a, b] of colchon) { a.start(inicio); b.start(inicio); }
      automatizar();
      return () => ctx.currentTime - inicio;
    },
    programar() {
      const hasta = ahora() - inicio + .3;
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
