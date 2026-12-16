// Flujo de aire y temperatura: una simulación aproximada del interior del gabinete (cámara principal y sótano).
// 1. Ventiladores del gabinete. Cada uno tiene su curva de presión y caudal, y sus filtros o rejillas le
//    restan. La presión del interior se ajusta hasta que lo que entra sea igual a lo que sale (por los
//    ventiladores y por las rendijas). Con presión positiva los que meten aire rinden algo menos, los que
//    lo sacan algo más, y el sobrante escapa por las rendijas. Un ventilador apagado es un agujero más.
// 2. Flujo. Sobre una rejilla de celdas de 7 mm se resuelven las ecuaciones del aire incompresible con
//    inercia (advección semilagrangiana y proyección de presión con SOR rojo-negro), avanzando en el
//    tiempo hasta que el flujo se asienta. Los ventiladores que meten aire soplan un chorro con su caudal;
//    los que lo sacan lo aspiran. Los ventiladores del disipador y de la Radeon empujan el aire a través
//    de sus aletas, que solo lo dejan pasar en su plano y lo frenan.
// 3. Calor. Sobre el flujo promedio se resuelve el transporte de temperatura (advección con mezcla
//    turbulenta): las aletas del GameMax y de la Radeon, cada una a una sola temperatura, le entregan al
//    aire los watts de su pieza, más donde el aire llega más fresco.
// 4. Piezas. La temperatura del CPU y de la GPU sale del aire que les llega, más su potencia por la
//    resistencia térmica del disipador, que mejora con el aire que cruza sus aletas. Sus ventiladores
//    siguen una curva como la de la placa o la del driver: aceleran cuando la pieza se calienta. Si aun
//    al máximo la pieza pasa su límite, baja su potencia, como hace el hardware real.
// El cálculo corre en un Web Worker (o, si el navegador no lo permite, repartido entre cuadros). El campo
// que se ve y las comparaciones de configuraciones usan motores separados.
// view.js lo crea, le avisa en cada cuadro y lo apaga cuando empieza la película.
function crearModoAire(T, {scene, parts, alCambio, rotores = [], quieto = null}) {
  const H = 7, X0 = -210.5, Y0 = 24, Z0 = -79, NX = 60, NY = 66, NZ = 26, N = NX * NY * NZ;
  const [OX, OY, OZ] = PC_OFFSET; // la GPU y el disipador se miden en el EBOX y se corren con el hardware
  const SX = 1, SY = NX, SZ = NX * NY, PASO = [SX, SY, SZ];
  const X1 = X0 + NX * H, Y1 = Y0 + NY * H, Z1 = Z0 + NZ * H;
  const CFM = 4.719e-4;        // m³/s
  const LENTO = 1 / 15;        // cámara lenta: 1 s en pantalla son 1/15 s reales (el panel dice ×15, en ui.js)
  const ESCALA_T = 8;          // °C sobre el ambiente que alcanzan el rojo
  const NP = 2400, TR = 12;    // partículas · puntos de cada estela

  // ── Ventiladores ──────────────────────────────────────────────────────────────────────────────
  // c: centro sobre la pared · n: normal hacia adentro · cfm y pmax (Pa): caudal libre y presión estática
  // máximos a toda marcha · kf: lo que estorban el filtro o la rejilla de esa pared, relativo al propio
  // ventilador (0,9 deja pasar a pared libre un 73 % del caudal libre; 0,25, un 89 %).
  const caja = k => { const p = parts.find(q => q.key === k); return p && p.box.getCenter(new T.Vector3()); };
  const VENT = [
    {id: 'lado0', nombre: 'Lateral inferior', pared: [2, Z0], n: [0, 0, 1], cfm: 48, pmax: 14.7, kf: .75},
    {id: 'lado1', nombre: 'Lateral superior', pared: [2, Z0], n: [0, 0, 1], cfm: 48, pmax: 14.7, kf: .75},
    {id: 'rojoInf', nombre: 'Ventilador del piso', pared: [1, Y0], n: [0, 1, 0], cfm: 42, pmax: 12.7, kf: .95},
    {id: 'techo0', nombre: 'Techo delantero', pared: [1, Y1], n: [0, -1, 0], cfm: 48, pmax: 14.7, kf: .6},
    {id: 'techo1', nombre: 'Techo central', pared: [1, Y1], n: [0, -1, 0], cfm: 48, pmax: 14.7, kf: .6},
    {id: 'techo2', nombre: 'Techo trasero', pared: [1, Y1], n: [0, -1, 0], cfm: 48, pmax: 14.7, kf: .6},
    {id: 'trasero', nombre: 'Trasero', pared: [0, X0], n: [1, 0, 0], cfm: 48, pmax: 14.7, kf: .25}
  ].filter(v => caja(v.id)).map(v => {
    const c = caja(v.id).toArray(); c[v.pared[0]] = v.pared[1];
    return {...v, c, r: 57, cubo: 19};
  });
  // Ventiladores del gabinete que no están en una pared: el de la cubierta mueve aire entre el sótano y
  // la cámara principal. «Entra» sube aire a la cámara; «sale» lo baja al sótano. No cambian lo que entra
  // o sale del gabinete, así que van fuera de la red: soplan su caudal libre, menos lo que estorba la
  // rejilla de la cubierta (kf), en la franja de sus aspas (c: cara de abajo del marco).
  const VINT = [
    {id: 'cubierta', nombre: 'Sobre la fuente', n: [0, 1, 0], cfm: 42, pmax: 12.7, kf: .5, s0: 0, s1: 25}
  ].filter(v => caja(v.id)).map(v => {
    const p = parts.find(q => q.key === v.id), c = caja(v.id).toArray(); c[1] = p.box.min.y;
    return {...v, c, r: 57, cubo: 19};
  });
  // En la lista, los de adentro van justo después del ventilador del piso.
  const TODOS = VENT.flatMap(v => v.id === 'rojoInf' ? [v, ...VINT] : [v]);
  if (TODOS.length < VENT.length + VINT.length) TODOS.push(...VINT.filter(v => !TODOS.includes(v)));
  const todos = modo => Object.fromEntries(TODOS.map(v => [v.id, modo]));
  // Como está armado: el trasero y el techo trasero sacan aire; los techos delantero y central, los dos
  // laterales, el del piso y el que va sobre la fuente lo meten. SENTIDO es hacia dónde sopla cada uno
  // según cómo va montado; con él se decide si su rotor gira al derecho o al revés.
  const ACTUAL = {lado0: 'entra', lado1: 'entra', rojoInf: 'entra', cubierta: 'entra', techo0: 'entra', techo1: 'entra', techo2: 'sale', trasero: 'sale'};
  const SENTIDO = {...ACTUAL};
  const CONFIGS = [
    {id: 'actual', nombre: 'Como está armado', detalle: 'Meten aire los laterales, los dos de abajo y los techos delantero y central. El techo trasero y el trasero extraen.', modos: ACTUAL},
    {id: 'sinFuente', nombre: 'Sin el ventilador sobre la fuente', detalle: 'Montaje actual con el ventilador sobre la fuente apagado', modos: {...ACTUAL, cubierta: 'apagado'}},
    {id: 'techosSacan', nombre: 'Techos sacan', detalle: 'Los tres del techo extraen, como estaba antes', modos: {...ACTUAL, techo0: 'sale', techo1: 'sale'}},
    {id: 'todoEntra', nombre: 'Casi todo mete', detalle: 'Todos meten aire; solo el trasero saca', modos: {...todos('entra'), trasero: 'sale'}},
    {id: 'lateralesSacan', nombre: 'Laterales sacan', detalle: 'Los dos de abajo meten aire. Los laterales, el techo y el trasero extraen.',
      modos: {...todos('sale'), rojoInf: 'entra', cubierta: 'entra'}},
    {id: 'sinRojos', nombre: 'Ventilador del piso apagado', detalle: 'Montaje actual con el ventilador del piso apagado', modos: {...ACTUAL, rojoInf: 'apagado'}},
    {id: 'soloTrasero', nombre: 'Solo el trasero', detalle: 'Todos apagados menos el trasero', modos: {...todos('apagado'), trasero: 'sale'}}
  ];
  // Ventiladores propios de las piezas: el del GameMax empuja hacia la trasera a través de las aletas;
  // los tres de la Radeon soplan hacia arriba, dentro de su disipador. s0–s1: la franja (mm desde c, a
  // lo largo de n) donde están las aspas, en la que se impone su caudal.
  const INTERNOS = [
    {pieza: 'cpu', c: [27 + OX, 200.5 + OY, 55.5 + OZ], n: [-1, 0, 0], r: 56, cubo: 20, s0: 0, s1: 14},
    ...[-108, -15, 78].map(x => ({pieza: 'gpu', c: [x + OX, 62 + OY, 34 + OZ], n: [0, 1, 0], r: 42, cubo: 14, s0: 0, s1: 14}))
  ];
  // cajas: fracción de las RPM máximas de los ventiladores del gabinete.
  const CARGAS = {
    juego: {nombre: 'Jugando', cpu: 65, gpu: 220, cajas: 1},
    reposo: {nombre: 'Escritorio', cpu: 18, gpu: 14, cajas: .55}
  };
  // Cada pieza: resistencia térmica (°C/W) del chip al aire que le llega, r0 + r1·(qn/Q)^0,8, donde Q es
  // el aire que de verdad cruza sus aletas (CFM). qmax: aire que su ventilador hace pasar por las aletas
  // a toda marcha. Curva del ventilador: detenido bajo «para» °C (cero RPM de la Radeon), «min» desde
  // ahí, y sube en línea recta de t0 a t1 °C hasta el 100 %. Sobre «limite» la pieza baja su potencia.
  // Con aire fresco, jugando y a 25 °C, el Ryzen anda por los 70 °C y la Radeon por los 63 °C.
  const PIEZAS = {
    cpu: {zona: 1, nombre: 'Ryzen 5 5600X', r0: .48, r1: .18, qn: 33, qmax: 46, min: .35, t0: 50, t1: 80, para: -1e9, limite: 90},
    gpu: {zona: 2, nombre: 'Radeon RX 9070 GRE', r0: .07, r1: .089, qn: 30, qmax: 66, min: .3, t0: 55, t1: 85, para: 52, limite: 90}
  };

  // ── Rejilla: pared, pieza o aire ──────────────────────────────────────────────────────────────
  const solido = new Uint8Array(N), zona = new Uint8Array(N); // zona: 1 aletas del GameMax · 2 aletas de la GPU
  const nZona = [0, 0, 0];
  const celda = (x, y, z) => {
    const i = Math.floor((x - X0) / H), j = Math.floor((y - Y0) / H), k = Math.floor((z - Z0) / H);
    return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : i + NX * (j + NY * k);
  };
  const cx = c => X0 + (c % NX + .5) * H, cy = c => Y0 + (Math.floor(c / NX) % NY + .5) * H, cz = c => Z0 + (Math.floor(c / SZ) + .5) * H;
  // Marca las celdas que toca una caja (por solapamiento, para que una placa delgada no quede porosa).
  function bloque(x0, y0, z0, x1, y1, z1, dentro = null) {
    const i0 = Math.max(0, Math.floor((x0 - X0) / H)), i1 = Math.min(NX - 1, Math.floor((x1 - X0) / H));
    const j0 = Math.max(0, Math.floor((y0 - Y0) / H)), j1 = Math.min(NY - 1, Math.floor((y1 - Y0) / H));
    const k0 = Math.max(0, Math.floor((z0 - Z0) / H)), k1 = Math.min(NZ - 1, Math.floor((z1 - Z0) / H));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = i + NX * (j + NY * k);
      if (!dentro || dentro(cx(c), cy(c), cz(c))) solido[c] = 1;
    }
  }
  function zonaDe(x0, y0, z0, x1, y1, z1, v) {
    for (let c = 0; c < N; c++) {
      const x = cx(c), y = cy(c), z = cz(c);
      if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1 && !solido[c]) zona[c] = v;
    }
  }
  // Las piezas sólidas se pasan a la rejilla muestreando sus triángulos.
  const EXCLUIR = new Set(['chassis', 'glassSide', 'glassFront', 'service', 'roofIO', 'dustTop', 'cooler', 'gpu', 'cablesTraseros', 'psu', ...TODOS.map(v => v.id)]);
  function voxelizar(objeto) {
    const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3();
    objeto.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const pos = o.geometry.attributes.position, ind = o.geometry.index, m = o.matrixWorld;
      const n = ind ? ind.count : pos.count;
      for (let t = 0; t + 2 < n; t += 3) {
        a.fromBufferAttribute(pos, ind ? ind.getX(t) : t).applyMatrix4(m);
        e1.fromBufferAttribute(pos, ind ? ind.getX(t + 1) : t + 1).applyMatrix4(m).sub(a);
        e2.fromBufferAttribute(pos, ind ? ind.getX(t + 2) : t + 2).applyMatrix4(m).sub(a);
        const lado = Math.max(e1.length(), e2.length(), b.copy(e2).sub(e1).length());
        const s = Math.max(1, Math.ceil(lado / (H * .45)));
        for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) {
          d.copy(a).addScaledVector(e1, u / s).addScaledVector(e2, v / s);
          const c = celda(d.x, d.y, d.z); if (c >= 0) solido[c] = 1;
        }
      }
    });
  }
  // Recorre las celdas de un cilindro (eje alineado con la rejilla) en la capa [s0, s1] desde su centro.
  function cilindro(f, s0, s1, fn, rMin = f.cubo, rMax = f.r) {
    const a = f.n[0] ? 0 : f.n[1] ? 1 : 2, O = [X0, Y0, Z0], M = [NX, NY, NZ];
    const lo = [0, 1, 2].map(e => e === a ? f.c[e] + Math.min(s0 * f.n[a], s1 * f.n[a]) : f.c[e] - rMax);
    const hi = [0, 1, 2].map(e => e === a ? f.c[e] + Math.max(s0 * f.n[a], s1 * f.n[a]) : f.c[e] + rMax);
    const r = e => [Math.max(0, Math.floor((lo[e] - O[e]) / H)), Math.min(M[e] - 1, Math.floor((hi[e] - O[e]) / H))];
    const [i0, i1] = r(0), [j0, j1] = r(1), [k0, k1] = r(2);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = i + NX * (j + NY * k), p = [cx(c), cy(c), cz(c)];
      const s = (p[a] - f.c[a]) * f.n[a], rho = Math.hypot(...[0, 1, 2].filter(e => e !== a).map(e => p[e] - f.c[e]));
      if (s >= s0 && s <= s1 && rho >= rMin && rho <= rMax) fn(c, s, a);
    }
  }
  // Caras abiertas de cada celda: bit 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z.
  const caras = new Uint8Array(N), vecinos = new Uint8Array(N);
  let geo = null;
  // Las caras que cruza un ventilador hacia adelante, desde las celdas de su franja [s0, s1]. Cada una
  // pesa 1/(caras de su capa), para que cada capa lleve el caudal completo.
  function disco(f, s0, s1) {
    const capas = new Map();
    cilindro(f, s0, s1, (c, s, a) => {
      if (solido[c]) return;
      const cara = f.n[a] > 0 ? c : c - PASO[a];
      if (cara < 0 || !(caras[cara] & (1 << (2 * a)))) return;
      const capa = Math.round(s / H); if (!capas.has(capa)) capas.set(capa, []); capas.get(capa).push(cara);
    });
    const lista = [], peso = [];
    for (const l of capas.values()) for (const c of l) { lista.push(c); peso.push(1 / l.length); }
    return {caras: Int32Array.from(lista), peso: Float32Array.from(peso), capas: capas.size};
  }
  function construir() {
    // Entre la bandeja de la placa (z −78) y el cristal. Junto al frente, delante del soporte de los
    // laterales, no hay bandeja: ahí los laterales toman el aire de la rejilla del panel derecho.
    for (let c = 0; c < N; c++) if (cz(c) < -72 && cx(c) < 68) solido[c] = 1;
    // La rejilla de la cubierta es continua. Las perforaciones son menores que una celda.
    const {perforado, pasacables, ventilador: [pisoX, pisoZ], filtro: {lado, esquina}} = ALPHARD_BASE;
    const aberturas = [perforado, ...pasacables, ALPHARD_BASE.pasacableGpu];
    bloque(X0, 111.5, Z0, X1, 115, Z1, (x, y, z) =>
      !aberturas.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1));
    // Fuente, acostada en el sótano contra la trasera.
    bloque(-204, 27, -75, PSU_ALPHARD.trasera + PSU_ALPHARD.fondo, 110.6, 75);
    for (const p of parts) if (!EXCLUIR.has(p.key)) voxelizar(p.group);
    // Radeon: placa y backplate arriba (con la ventana trasera por donde sale aire), carcasa abajo con
    // los tres agujeros de los ventiladores, borde lateral y nariz. En medio, las aletas.
    const B = (x0, y0, z0, x1, y1, z1, f) => bloque(x0 + OX, y0 + OY, z0 + OZ, x1 + OX, y1 + OY, z1 + OZ, f && ((x, y, z) => f(x - OX, y - OY, z - OZ)));
    B(-157, 113, -31, 128, 119, 99, (x, y, z) => !(x > 61 && x < 117 && z > -10 && z < 78));
    B(-157, 70, -31, 128, 75, 99, (x, y, z) => ![-108, -15, 78].some(f => Math.hypot(x - f, z - 34) < 43));
    B(-157, 69, 93, 130, 85, 103);
    B(112, 70, -31, 118, 120, 99);
    zonaDe(-157 + OX, 75 + OY, -27 + OZ, 112 + OX, 113 + OY, 93 + OZ, 2);
    zonaDe(-57.5 + OX, 138 + OY, 1 + OZ, .5 + OX, 262 + OY, 114 + OZ, 1);
    // Solo cuenta el aire conectado con el centro de la cámara; los bolsillos cerrados quedan fuera.
    const visto = new Uint8Array(N), cola = new Int32Array(N);
    let a = 0, b = 0; const semilla = celda(0, 300, 60);
    visto[semilla] = 1; cola[b++] = semilla;
    while (a < b) {
      const c = cola[a++], i = c % NX, j = Math.floor(c / NX) % NY, k = Math.floor(c / SZ);
      for (const [ok, d] of [[i < NX - 1, SX], [i > 0, -SX], [j < NY - 1, SY], [j > 0, -SY], [k < NZ - 1, SZ], [k > 0, -SZ]]) {
        const v = c + d; if (ok && !solido[v] && !visto[v]) { visto[v] = 1; cola[b++] = v; }
      }
    }
    for (let c = 0; c < N; c++) if (!visto[c]) { solido[c] = 1; zona[c] = 0; }
    for (let c = 0; c < N; c++) nZona[zona[c]]++;
    // Las aletas del GameMax son placas normales a z; las de la GPU, normales a x.
    const cierra = (c, v, eje) => solido[c] || solido[v] || (eje === 2 && (zona[c] === 1 || zona[v] === 1)) || (eje === 0 && (zona[c] === 2 || zona[v] === 2));
    for (let c = 0; c < N; c++) {
      if (solido[c]) continue;
      const i = c % NX, j = Math.floor(c / NX) % NY, k = Math.floor(c / SZ);
      let f = 0;
      if (i < NX - 1 && !cierra(c, c + SX, 0)) f |= 1; if (i > 0 && !cierra(c, c - SX, 0)) f |= 2;
      if (j < NY - 1 && !cierra(c, c + SY, 1)) f |= 4; if (j > 0 && !cierra(c, c - SY, 1)) f |= 8;
      if (k < NZ - 1 && !cierra(c, c + SZ, 2)) f |= 16; if (k > 0 && !cierra(c, c - SZ, 2)) f |= 32;
      caras[c] = f; vecinos[c] = (f & 1) + (f >> 1 & 1) + (f >> 2 & 1) + (f >> 3 & 1) + (f >> 4 & 1) + (f >> 5 & 1);
    }
    // La capa de aire pegada a cada ventilador del gabinete, y las rendijas: el filtro del techo, la
    // franja de ventilación y las tapas PCI de la trasera, las mallas del sótano (frente, costado y piso)
    // y la rejilla del panel derecho detrás de los laterales, fuera de los ventiladores.
    const celdasPared = VENT.map(v => {
      const l = [];
      cilindro(v, 0, H, c => { if (!solido[c]) l.push(c); });
      return Int32Array.from(l);
    });
    const ejeDe = v => v.n[0] ? 0 : v.n[1] ? 1 : 2;
    const libre = c => !VENT.some(v => Math.hypot(...[0, 1, 2].map(e => e === ejeDe(v) ? 0 : [cx(c), cy(c), cz(c)][e] - v.c[e])) < v.r + 4);
    const rendijas = [];
    for (let c = 0; c < N; c++) {
      if (solido[c]) continue;
      const i = c % NX, j = Math.floor(c / NX) % NY, k = Math.floor(c / SZ);
      const x = cx(c), y = cy(c), z = cz(c);
      const dx = Math.abs(x - pisoX), dz = Math.abs(z - pisoZ);
      const tomaPiso = j === 0 && dx < lado / 2 && dz < lado / 2 && dx + dz < lado - esquina;
      const abierta = j === NY - 1 && x > -192 && x < 187 ||
        i === 0 && (y > 428 && y < 452 || y > 120 && y < 265 && z > -66 && z < 36) ||
        (i === NX - 1 || k === NZ - 1) && y < 106 || tomaPiso || k === 0 && x > 76;
      if (abierta && libre(c)) rendijas.push(c);
    }
    // Caras que tocan las aletas: ahí el aire se frena.
    const arrastre = [[], [], []];
    for (let c = 0; c < N; c++) for (let a = 0; a < 3; a++)
      if (caras[c] & (1 << (2 * a)) && (zona[c] || zona[c + PASO[a]])) arrastre[a].push(c);
    const porPieza = {cpu: 0, gpu: 0}; INTERNOS.forEach(f => porPieza[f.pieza]++);
    const rendAlta = Uint8Array.from(rendijas, c => cy(c) > 300 ? 1 : 0);
    geo = {
      NX, NY, NZ, H, solido, zona, caras, vecinos, nZona, rendijas: Int32Array.from(rendijas), rendAlta, nAlta: rendAlta.reduce((s, v) => s + v, 0),
      arrastre: arrastre.map(l => Int32Array.from(l)),
      vent: VENT.map((v, n) => ({id: v.id, cfm: v.cfm, pmax: v.pmax, kf: v.kf, eje: ejeDe(v), signo: v.n[ejeDe(v)],
        celdas: celdasPared[n], chorro: disco(v, 0, 2 * H)})),
      vint: VINT.map(v => ({id: v.id, cfm: v.cfm, kf: v.kf, eje: ejeDe(v), signo: v.n[ejeDe(v)], ...disco(v, v.s0, v.s1)})),
      internos: INTERNOS.map(f => ({pieza: f.pieza, eje: ejeDe(f), signo: f.n[ejeDe(f)], parte: 1 / porPieza[f.pieza], ...disco(f, f.s0, f.s1)})),
      C: {CFM, RHOCP: 1206, MEZCLA: 1000 / (H * H), CDA: .016, ALTO: .3, TAU: .2, ITER: 10, CONTROL: .08, ARRASTRE: 14, PIEZAS, CARGAS}
    };
  }

  // ── Motores: el del campo que se ve y el de las comparaciones ─────────────────────────────────
  // Cada uno vive en un Web Worker hecho con el código de motorAire y servidorAire; si el navegador no
  // deja crear workers (por ejemplo, abierto como archivo en algunos navegadores), corre aquí mismo,
  // repartido entre cuadros.
  let fuenteWorker = null;
  function crearCanal(alMensaje) {
    let w = null, local = null, ultimoGeo = null, ultimaConfig = null;
    // Si el worker falla, sigue aquí con lo último que se le pidió.
    const usarLocal = () => {
      if (local) return;
      if (w) { try { w.terminate(); } catch (e) { /* nada */ } w = null; }
      local = servidorAire(m => alMensaje(m));
      if (ultimoGeo) local.recibir(ultimoGeo);
      if (ultimaConfig) local.recibir(ultimaConfig);
    };
    if (!/[?&]sinworker/.test(location.search)) try {
      if (!fuenteWorker) {
        const codigo = motorAire.toString() + '\n' + servidorAire.toString() + '\n' +
          'const s = servidorAire((m, t) => postMessage(m, t)); let corre = false;\n' +
          'function ciclo() { if (s.trabajar(60)) setTimeout(ciclo, 0); else corre = false; }\n' +
          'onmessage = e => { s.recibir(e.data); if (!corre) { corre = true; setTimeout(ciclo, 0); } };\n';
        fuenteWorker = URL.createObjectURL(new Blob([codigo], {type: 'text/javascript'}));
      }
      w = new Worker(fuenteWorker);
      w.onmessage = e => alMensaje(e.data);
      w.onerror = e => { e.preventDefault && e.preventDefault(); usarLocal(); };
    } catch (e) { w = null; }
    if (!w) usarLocal();
    return {
      enviar(m) {
        if (m.tipo === 'geo') ultimoGeo = m; else if (m.tipo === 'config') ultimaConfig = m;
        if (local) local.recibir(m); else w.postMessage(m);
      },
      trabajar(ms) { return local ? local.trabajar(ms) : false; },
      get enWorker() { return !local; },
      cerrar() { if (w) w.terminate(); }
    };
  }

  // ── El campo que se ve ─────────────────────────────────────────────────────────────────────────
  const vista = {modos: {...CONFIGS[0].modos}, carga: 'juego', res: null, etapa: 'nada', progreso: 0, id: 0};
  let ambiente = 25, canalVista = null;
  const otros = []; // motores de la comparación, en paralelo si hay núcleos
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N), pMuerte = new Float32Array(N);
  let Tcampo = new Float32Array(N), fuentes = new Int32Array(0), acumulado = new Float32Array(0), conCampo = false;
  // Velocidad en el centro de cada celda (mm/s), promedio de los flujos de sus dos caras. Y dónde nace
  // y muere cada partícula: nacen donde entra aire (en proporción al caudal) y las que llegan a una
  // celda que aspira desaparecen con la probabilidad de lo que esa celda se lleva.
  function velocidades({F: [fx, fy, fz], S, T: Tn}) {
    const lista = [];
    for (let c = 0; c < N; c++) {
      if (solido[c]) { vx[c] = vy[c] = vz[c] = pMuerte[c] = 0; continue; }
      const gx = c >= SX ? fx[c - SX] : 0, gy = c >= SY ? fy[c - SY] : 0, gz = c >= SZ ? fz[c - SZ] : 0;
      vx[c] = (fx[c] + gx) * H / 2; vy[c] = (fy[c] + gy) * H / 2; vz[c] = (fz[c] + gz) * H / 2;
      const ent = Math.max(0, gx) + Math.max(0, -fx[c]) + Math.max(0, gy) + Math.max(0, -fy[c]) + Math.max(0, gz) + Math.max(0, -fz[c]);
      pMuerte[c] = S[c] < 0 ? Math.min(1, -S[c] / Math.max(1e-6, ent)) : 0;
      if (S[c] > 0) lista.push(c);
    }
    fuentes = Int32Array.from(lista); acumulado = new Float32Array(lista.length);
    let t = 0; lista.forEach((c, i) => { t += S[c]; acumulado[i] = t; });
    Tcampo = Tn; conCampo = true; corte.sucio = true;
  }
  function deVista(m) {
    if (m.id !== vista.id) return;
    vista.etapa = m.etapa; vista.progreso = m.progreso;
    if (m.campos) velocidades(m.campos);
    if (m.etapa === 'listo') { vista.res = m.res; avisar(); }
  }
  // Cada motor de comparación lleva su cola de configuraciones; o.i es la que calcula ahora.
  function deOtro(o, m) {
    if (m.id !== o.id || comparacion.estado !== 'calculando' || o.i < 0) return;
    o.prog = m.progreso;
    if (m.etapa === 'listo') {
      comparacion.filas[o.i].res = m.res;
      o.prog = 0; siguiente(o);
      if (comparacion.filas.every(f => f.res)) comparacion.estado = 'listo';
      avisar();
    }
  }
  const pedido = (modos, carga, rapido) => ({modos: {...modos}, carga, ambiente, rapido});
  function pedirVista() {
    vista.id++; vista.etapa = 'flujo'; vista.progreso = 0;
    canalVista.enviar({tipo: 'config', id: vista.id, cfg: pedido(vista.modos, vista.carga, !!vista.res)});
  }
  function siguiente(o) {
    o.id++;
    if (!o.cola.length) { o.i = -1; return; }
    o.i = o.cola.shift();
    o.canal.enviar({tipo: 'config', id: o.id, campos: false, cfg: pedido(CONFIGS[o.i].modos, comparacion.carga, true)});
  }
  function pararComparacion() {
    for (const o of otros) if (o.i >= 0) { o.cola = []; o.i = -1; o.id++; o.canal.enviar({tipo: 'parar'}); }
    comparacion = {estado: 'nada', filas: [], prog: 0};
  }
  function arrancar() {
    if (geo) return;
    construir();
    canalVista = crearCanal(deVista);
    canalVista.enviar({tipo: 'geo', geo});
  }

  // ── Partículas ────────────────────────────────────────────────────────────────────────────────
  const HIST = new Float32Array(NP * TR * 3); let cab = 0, reloj = 0; // estelas: anillo con las últimas posiciones
  const P = new Float32Array(NP * 3), EDAD = new Float32Array(NP), QUIETA = new Float32Array(NP);
  function muestrear(x, y, z, out) {
    let gx = (x - X0) / H - .5, gy = (y - Y0) / H - .5, gz = (z - Z0) / H - .5;
    gx = Math.min(NX - 1.001, Math.max(0, gx)); gy = Math.min(NY - 1.001, Math.max(0, gy)); gz = Math.min(NZ - 1.001, Math.max(0, gz));
    const i = gx | 0, j = gy | 0, k = gz | 0, fx = gx - i, fy = gy - j, fz = gz - k;
    const c = i + NX * (j + NY * k), Tv = Tcampo;
    let ox = 0, oy = 0, oz = 0, ot = 0, wt = 0;
    for (let d = 0; d < 8; d++) {
      const di = d & 1, dj = d >> 1 & 1, dk = d >> 2 & 1;
      const w = (di ? fx : 1 - fx) * (dj ? fy : 1 - fy) * (dk ? fz : 1 - fz), e = c + di * SX + dj * SY + dk * SZ;
      ox += w * vx[e]; oy += w * vy[e]; oz += w * vz[e];
      if (!solido[e]) { ot += w * Tv[e]; wt += w; } // la temperatura solo se promedia con aire
    }
    out[0] = ox; out[1] = oy; out[2] = oz; out[3] = wt ? ot / wt : 0; return out;
  }
  function nacer(p, alAzar) {
    let c;
    if (alAzar || !fuentes.length) {
      do c = Math.floor(Math.random() * N); while (solido[c]);
    } else {
      const r = Math.random() * acumulado[acumulado.length - 1];
      let lo = 0, hi = acumulado.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (acumulado[m] < r) lo = m + 1; else hi = m; }
      c = fuentes[lo];
    }
    P[p * 3] = cx(c) + (Math.random() - .5) * H; P[p * 3 + 1] = cy(c) + (Math.random() - .5) * H; P[p * 3 + 2] = cz(c) + (Math.random() - .5) * H;
    EDAD[p] = alAzar ? Math.random() * 3 : 0; QUIETA[p] = 0;
    for (let h = 0; h < TR; h++) HIST.set(P.subarray(p * 3, p * 3 + 3), (p * TR + h) * 3);
  }
  const k1 = [0, 0, 0, 0], k2 = [0, 0, 0, 0];
  function avanzar(dts) {
    for (let p = 0; p < NP; p++) {
      const o = p * 3; let x = P[o], y = P[o + 1], z = P[o + 2];
      muestrear(x, y, z, k1);
      muestrear(x + k1[0] * dts * .5, y + k1[1] * dts * .5, z + k1[2] * dts * .5, k2);
      x += k2[0] * dts; y += k2[1] * dts; z += k2[2] * dts;
      P[o] = x; P[o + 1] = y; P[o + 2] = z; EDAD[p] += dts;
      const rapidez = Math.hypot(k2[0], k2[1], k2[2]);
      QUIETA[p] = rapidez < 25 ? QUIETA[p] + dts : 0;
      const c = celda(x, y, z);
      if (c < 0 || solido[c] || QUIETA[p] > .25 || EDAD[p] > 6) { nacer(p); continue; }
      if (pMuerte[c] > 0 && Math.random() < pMuerte[c] * Math.min(1, rapidez * dts / H * 2)) nacer(p);
    }
  }

  // ── Dibujo: una estela con las últimas posiciones de cada partícula y un punto en la cabeza ───
  const linPos = new Float32Array(NP * TR * 6), linCol = new Float32Array(NP * TR * 6), ptoCol = new Float32Array(NP * 3);
  const gLin = new T.BufferGeometry(), gPto = new T.BufferGeometry();
  gLin.setAttribute('position', new T.BufferAttribute(linPos, 3).setUsage(T.DynamicDrawUsage));
  gLin.setAttribute('color', new T.BufferAttribute(linCol, 3).setUsage(T.DynamicDrawUsage));
  gPto.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
  gPto.setAttribute('color', new T.BufferAttribute(ptoCol, 3).setUsage(T.DynamicDrawUsage));
  const comun = {vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false};
  const disco2d = document.createElement('canvas'); disco2d.width = disco2d.height = 64;
  { const g = disco2d.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const matLin = new T.LineBasicMaterial({...comun, opacity: 0});
  const matPto = new T.PointsMaterial({...comun, opacity: 0, size: 7, map: new T.CanvasTexture(disco2d), sizeAttenuation: true});
  const lineas = new T.LineSegments(gLin, matLin), puntos = new T.Points(gPto, matPto);
  const grupo = new T.Group(); grupo.name = 'Flujo de aire'; grupo.add(lineas, puntos); grupo.visible = false;
  lineas.frustumCulled = puntos.frustumCulled = false; grupo.renderOrder = 5;
  scene.add(grupo);
  // Frío (azul) → tibio (blanco) → caliente (rojo), según los °C sobre el ambiente.
  const PALETA = [[0, .16, .5, 1], [.22, .3, .86, 1], [.45, 1, .93, .78], [.7, 1, .5, .12], [1, 1, .12, .06]];
  function tono(dT, out) {
    const u = Math.min(1, Math.max(0, dT / ESCALA_T));
    let a = PALETA[0], b = PALETA[1];
    for (let i = 1; i < PALETA.length; i++) { b = PALETA[i]; if (u <= b[0]) break; a = b; }
    const f = b[0] > a[0] ? (u - a[0]) / (b[0] - a[0]) : 0;
    out[0] = a[1] + (b[1] - a[1]) * f; out[1] = a[2] + (b[2] - a[2]) * f; out[2] = a[3] + (b[3] - a[3]) * f;
  }
  function guardarEstela(dt) {
    reloj += dt * LENTO; if (reloj < 1 / 300) return; // cada punto, 1/300 s reales: el largo no depende de LENTO
    reloj = 0; cab = (cab + 1) % TR;
    for (let p = 0; p < NP; p++) HIST.set(P.subarray(p * 3, p * 3 + 3), (p * TR + cab) * 3);
  }
  const col = [0, 0, 0], m4 = [0, 0, 0, 0];
  function pintar() {
    for (let p = 0; p < NP; p++) {
      const o = p * 3, k = Math.min(1, EDAD[p] / .05);
      tono(muestrear(P[o], P[o + 1], P[o + 2], m4)[3], col);
      ptoCol[o] = col[0] * k * .75; ptoCol[o + 1] = col[1] * k * .75; ptoCol[o + 2] = col[2] * k * .75;
      // Tramo s: de la posición s−1 (la actual, si s = 0) a la s; el brillo cae hacia la cola.
      let ax = P[o], ay = P[o + 1], az = P[o + 2];
      for (let s = 0; s < TR; s++) {
        const h = ((cab - s + TR) % TR + p * TR) * 3, v = (p * TR + s) * 6;
        const bx = HIST[h], by = HIST[h + 1], bz = HIST[h + 2];
        linPos[v] = ax; linPos[v + 1] = ay; linPos[v + 2] = az; linPos[v + 3] = bx; linPos[v + 4] = by; linPos[v + 5] = bz;
        const f0 = k * Math.pow(1 - s / TR, 1.6), f1 = k * Math.pow(1 - (s + 1) / TR, 1.6);
        linCol[v] = col[0] * f0; linCol[v + 1] = col[1] * f0; linCol[v + 2] = col[2] * f0;
        linCol[v + 3] = col[0] * f1; linCol[v + 4] = col[1] * f1; linCol[v + 5] = col[2] * f1;
        ax = bx; ay = by; az = bz;
      }
    }
    gLin.attributes.position.needsUpdate = gLin.attributes.color.needsUpdate = true;
    gPto.attributes.position.needsUpdate = gPto.attributes.color.needsUpdate = true;
  }

  // ── Corte de temperatura: un plano que atraviesa el gabinete, con los colores de la escala ────
  // eje: 0 de frente (x) · 1 en planta (y) · 2 de lado (z) · null, sin corte. pos: 0–1 desde «desde»
  // (la pared de referencia), una por eje. Donde hay una pieza el plano queda transparente.
  const ORIG = [X0, Y0, Z0], DIM = [NX, NY, NZ], PX = 4; // PX: puntos de la textura por celda
  const CORTES = {
    lado: {eje: 2, u: 0, v: 1, desde: 'del vidrio', alReves: true, pos: .5},
    frente: {eje: 0, u: 2, v: 1, desde: 'del frente', alReves: true, pos: .5},
    planta: {eje: 1, u: 0, v: 2, desde: 'del piso', alReves: false, pos: .5}
  };
  const corte = {cual: null, sucio: false, media: null};
  const matCorte = new T.MeshBasicMaterial({transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false});
  const plano = new T.Mesh(new T.BufferGeometry(), matCorte);
  plano.name = 'Corte de temperatura'; plano.renderOrder = 4; plano.frustumCulled = false; plano.visible = false;
  plano.raycast = () => {}; // no estorba al elegir piezas
  grupo.add(plano);
  function armarPlano(k) {
    const {u, v} = CORTES[k], nu = DIM[u] * PX, nv = DIM[v] * PX, p = new Float32Array(12);
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], i) => { p[i * 3 + u] = ORIG[u] + a * DIM[u] * H; p[i * 3 + v] = ORIG[v] + b * DIM[v] * H; });
    plano.geometry.dispose(); plano.geometry = new T.BufferGeometry();
    plano.geometry.setAttribute('position', new T.BufferAttribute(p, 3));
    plano.geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    plano.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    if (matCorte.map) matCorte.map.dispose();
    const t = matCorte.map = new T.DataTexture(new Uint8Array(nu * nv * 4), nu, nv, T.RGBAFormat);
    t.magFilter = t.minFilter = T.LinearFilter; matCorte.needsUpdate = true;
  }
  function pintarCorte() {
    corte.sucio = false;
    const {eje, u, v, alReves, pos} = CORTES[corte.cual], t = matCorte.map, d = t.image.data, nu = DIM[u] * PX, nv = DIM[v] * PX;
    const g = (alReves ? 1 - pos : pos) * DIM[eje]; // en celdas, desde el origen de la rejilla
    plano.position.set(0, 0, 0).setComponent(eje, ORIG[eje] + g * H);
    const tope = (q, n) => Math.min(n - 1.001, Math.max(0, q - .5));
    const ge = tope(g, DIM[eje]), e0 = ge | 0, fe = ge - e0, Pe = PASO[eje], Pu = PASO[u], Pv = PASO[v];
    let suma = 0, cuenta = 0; // media del aire en el plano; lo que está entre las aletas no cuenta
    for (let b = 0, o = 0; b < nv; b++) {
      const gv = tope((b + .5) / PX, DIM[v]), v0 = gv | 0, fv = gv - v0;
      for (let a = 0; a < nu; a++, o += 4) {
        const gu = tope((a + .5) / PX, DIM[u]), u0 = gu | 0, fu = gu - u0, c = e0 * Pe + v0 * Pv + u0 * Pu;
        let s = 0, w = 0;
        for (let q = 0; q < 8; q++) {
          const n = c + (q & 1 ? Pu : 0) + (q & 2 ? Pv : 0) + (q & 4 ? Pe : 0);
          if (solido[n]) continue;
          const p = (q & 1 ? fu : 1 - fu) * (q & 2 ? fv : 1 - fv) * (q & 4 ? fe : 1 - fe);
          s += p * Tcampo[n]; w += p;
        }
        const dT = w > 0 ? s / w : 0, k = Math.min(1, Math.max(0, (w - .3) / .4));
        const cerca = c + (fu > .5 ? Pu : 0) + (fv > .5 ? Pv : 0) + (fe > .5 ? Pe : 0);
        if (!solido[cerca] && !zona[cerca]) { suma += Tcampo[cerca]; cuenta++; }
        tono(dT, col);
        d[o] = col[0] * 255; d[o + 1] = col[1] * 255; d[o + 2] = col[2] * 255; d[o + 3] = k * 255 * (.4 + .6 * Math.min(1, Math.max(0, dT / 4))); // el aire fresco, más transparente
      }
    }
    corte.media = cuenta ? suma / cuenta : null; t.needsUpdate = true;
  }
  function estadoCorte() {
    const k = CORTES[corte.cual];
    return k ? {cual: corte.cual, pos: k.pos, mm: Math.round(k.pos * DIM[k.eje] * H), desde: k.desde, media: corte.media} : {cual: null};
  }

  // ── Comparación de configuraciones (en otros motores, en segundo plano) ───────────────────────
  // Con workers se reparten entre hasta tres, según los núcleos; sin ellos, uno solo aquí mismo.
  let comparacion = {estado: 'nada', filas: [], prog: 0};
  const costo = i => TODOS.filter(v => CONFIGS[i].modos[v.id] !== vista.modos[v.id]).length;
  function comparar() {
    if (!geo) return;
    pararComparacion();
    const cuantos = canalVista.enWorker ? Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2)) : 1;
    while (otros.length < cuantos) {
      const o = {id: 0, i: -1, cola: [], prog: 0};
      o.canal = crearCanal(m => deOtro(o, m)); o.canal.enviar({tipo: 'geo', geo});
      otros.push(o);
    }
    comparacion = {estado: 'calculando', carga: vista.carga, filas: CONFIGS.map(c => ({id: c.id, nombre: c.nombre, detalle: c.detalle, res: null}))};
    // Las que más cambian el flujo (y tardan más) van primero, repartidas entre los motores.
    const orden = CONFIGS.map((c, i) => i).sort((a, b) => costo(b) - costo(a));
    otros.forEach((o, n) => { o.cola = orden.filter((i, k) => k % otros.length === n); o.prog = 0; siguiente(o); });
    avisar();
  }

  // ── Giro de las aspas ─────────────────────────────────────────────────────────────────────────
  // En este modo cada rotor gira a las RPM que simula su ventilador, en la misma cámara lenta que el
  // aire. Los del gabinete siguen la carga: quietos si están apagados y al revés si se los da vuelta
  // respecto de como están montados. El del GameMax y los de la Radeon siguen su curva (cero RPM en la
  // Radeon con poca carga) y la fuente gira pareja. RPM a toda marcha, aproximadas.
  const RPM = {caja: 1500, cpu: 1800, gpu: 3000, psu: 900};
  const piezaDe = r => { for (let o = r.parent; o; o = o.parent) { const p = parts.find(q => q.group === o); if (p) return p.key; } return null; };
  const giros = rotores.map(r => ({r, k: piezaDe(r), w: 0}));
  function rpmDe(k) {
    const pz = vista.res && vista.res.piezas;
    if (k in SENTIDO) { const m = vista.modos[k]; return m === 'apagado' ? 0 : RPM.caja * CARGAS[vista.carga].cajas * (m === SENTIDO[k] ? 1 : -1); }
    if (k === 'cooler') return RPM.cpu * (pz ? pz.cpu.ventilador : .6);
    if (k === 'gpu') return RPM.gpu * (pz ? pz.gpu.ventilador : 0);
    if (k === 'psu') return RPM.psu;
    return 0;
  }
  function girar(dt) {
    if (quieto && quieto.matches) return;
    for (const g of giros) {
      const meta = rpmDe(g.k) * Math.PI / 30 * LENTO * mezcla; // rad/s en pantalla
      g.w += (meta - g.w) * Math.min(1, dt / .6);
      g.r.rotation.z -= dt * g.w * Math.sign(g.r.userData.giro);
    }
  }

  // ── Estado ────────────────────────────────────────────────────────────────────────────────────
  let activo = false, mezcla = 0, avisoT = 0;
  const piezasDe = r => r && Object.fromEntries(Object.entries(r.piezas).map(([k, p]) => [k, {...p, nombre: PIEZAS[k].nombre, limite: PIEZAS[k].limite}]));
  const igual = (a, b) => TODOS.every(v => a[v.id] === b[v.id]);
  function estadisticas() {
    const r = vista.res, cg = CARGAS[vista.carga];
    const calc = vista.etapa === 'flujo';
    return {
      carga: vista.carga, cargaNombre: cg.nombre, potencia: cg.cpu + cg.gpu, ambiente,
      calculando: calc, progreso: calc ? vista.progreso : 1,
      entra: r ? r.entra : null, sale: r ? r.sale : null, rendijas: r ? r.rendijas : null, presion: r ? r.presion : null,
      piezas: piezasDe(r),
      ventiladores: TODOS.map(v => {
        const rv = r && r.modos && r.modos[v.id] === vista.modos[v.id] && r.ventiladores.find(x => x.id === v.id);
        return {id: v.id, nombre: v.nombre, modo: vista.modos[v.id], cfm: rv ? rv.cfm : null, dT: rv && rv.cfm < -1 ? rv.dT : null};
      }),
      comparacion: {
        estado: comparacion.estado,
        progreso: comparacion.estado === 'calculando'
          ? (comparacion.filas.filter(f => f.res).length + otros.reduce((s, o) => s + (o.i >= 0 ? o.prog : 0), 0)) / CONFIGS.length : 1,
        filas: comparacion.filas.map(f => ({...f, piezas: f.res ? piezasDe(f.res) : null,
          actual: igual(CONFIGS.find(c => c.id === f.id).modos, vista.modos)}))
      },
      corte: estadoCorte(),
      tiraje: r ? r.tiraje : null,
      tuya: !CONFIGS.some(c => igual(c.modos, vista.modos))
    };
  }
  function avisar() { if (alCambio && geo) alCambio(estadisticas()); }
  function reconfigurar() { if (geo) pedirVista(); avisar(); }

  return {
    get activo() { return activo; },
    // Mientras se ve, las aspas las mueve este modo y no el RGB.
    get gira() { return mezcla > 0 && giros.length > 0; },
    get ventiladores() { return TODOS.map(v => ({id: v.id, nombre: v.nombre, modo: vista.modos[v.id]})); },
    get configuraciones() { return CONFIGS.map(c => ({id: c.id, nombre: c.nombre, detalle: c.detalle})); },
    get carga() { return vista.carga; },
    get estadisticas() { return geo ? estadisticas() : null; },
    set(v) {
      activo = !!v;
      if (activo && !geo) { arrancar(); pedirVista(); }
      if (activo) {
        grupo.visible = true;
        for (let p = 0; p < NP; p++) nacer(p, true);
        avisar();
      }
    },
    setModo(id, modo) {
      if (!TODOS.some(v => v.id === id) || !['entra', 'sale', 'apagado'].includes(modo)) return;
      vista.modos[id] = modo; reconfigurar();
    },
    usarConfiguracion(id) {
      const c = CONFIGS.find(k => k.id === id); if (!c) return;
      vista.modos = {...c.modos}; reconfigurar();
    },
    setCarga(c) {
      if (!CARGAS[c] || c === vista.carga) return;
      vista.carga = c; pararComparacion(); reconfigurar();
    },
    setAmbiente(t) {
      const n = Math.min(40, Math.max(10, Math.round(t))); if (n === ambiente) return;
      ambiente = n; pararComparacion(); reconfigurar();
    },
    get ambiente() { return ambiente; },
    // cual: 'lado', 'frente', 'planta' o null (sin corte) · pos: 0–1 desde su pared de referencia.
    setCorte(cual, pos) {
      const k = CORTES[cual];
      if (k && pos != null) k.pos = Math.min(1, Math.max(0, +pos || 0));
      if (k && corte.cual !== cual) armarPlano(cual);
      corte.cual = k ? cual : null; corte.media = null;
      if (k && conCampo) pintarCorte();
      avisar();
    },
    comparar,
    // Devuelve true mientras haya algo que animar.
    paso(dt) {
      if (!activo && !mezcla) return false;
      mezcla = activo ? Math.min(1, mezcla + dt / .5) : Math.max(0, mezcla - dt / .35);
      // Con el corte a la vista, las líneas se atenúan para que se lea el color del plano.
      matLin.opacity = matPto.opacity = mezcla * (corte.cual ? .35 : 1);
      plano.visible = !!corte.cual && conCampo; matCorte.opacity = mezcla * .8;
      girar(dt);
      if (!mezcla) { grupo.visible = false; return false; }
      // Sin worker, el cálculo se reparte entre cuadros: primero el campo que se ve, luego la comparación.
      if (canalVista && !canalVista.trabajar(22)) otros.some(o => o.canal.trabajar(30));
      if (conCampo) {
        const dts = dt * LENTO;
        avanzar(dts / 2); avanzar(dts / 2); guardarEstela(dt);
      }
      if (corte.cual && corte.sucio) pintarCorte();
      pintar();
      avisoT += dt; if (avisoT > .4) { avisoT = 0; avisar(); }
      return true;
    },
    // Para depurar.
    _debug: {vista, solido, zona, celda, CONFIGS, otros, get geo() { return geo; }, get canal() { return canalVista; }, get comparacion() { return comparacion; }}
  };
}

// ── Motor del aire ──────────────────────────────────────────────────────────────────────────────
// Autónomo (sin three.js ni nada de afuera) para poder correr en un Web Worker. G trae la rejilla, los
// ventiladores y las constantes. Unidades internas: celdas y segundos; los caudales por cara van en
// celdas³/s, que con caras de una celda² son también la velocidad en celdas/s.
function motorAire(G) {
  const {NX, NY, NZ, H, solido, zona, caras, vecinos, nZona, vent, rendijas, internos, arrastre, C} = G, vint = G.vint || [];
  const N = NX * NY * NZ, SY = NX, SZ = NX * NY, PASO = [1, SY, SZ];
  const aCeldas = q => q * 1e9 / (H * H * H), deCeldas = q => q * H * H * H / 1e9;
  const nuevo = () => new Float32Array(N);
  let U = [nuevo(), nuevo(), nuevo()], V = [nuevo(), nuevo(), nuevo()];
  const M = [nuevo(), nuevo(), nuevo()], phi = nuevo(), psi = nuevo(), rhs = nuevo(), S = nuevo(), T = nuevo();
  const dueno = new Int8Array(N).fill(-1);
  // Caras que ve la presión: todas menos las de los ventiladores en marcha, cuyo caudal está fijo.
  const carasP = new Uint8Array(N), vecinosP = new Uint8Array(N);
  let claveFijas = '';
  const enMarcha = f => st.duty[f.pieza] > .01;
  function mascaras() {
    const clave = vent.map((v, n) => st.cfg.modos[v.id] === 'entra' && st.caudal[n] > 0 ? 1 : 0).join('') + internos.map(f => enMarcha(f) ? 1 : 0).join('')
      + vint.map((f, n) => st.qInt[n] ? 1 : 0).join('');
    if (clave === claveFijas) return;
    claveFijas = clave;
    carasP.set(caras);
    const cerrar = (a, l) => { for (let i = 0; i < l.length; i++) { carasP[l[i]] &= ~(1 << (2 * a)); carasP[l[i] + PASO[a]] &= ~(2 << (2 * a)); } };
    vent.forEach((v, n) => { if (clave[n] === '1') cerrar(v.eje, v.chorro.caras); });
    for (const f of internos) if (enMarcha(f)) cerrar(f.eje, f.caras);
    vint.forEach((f, n) => { if (st.qInt[n]) cerrar(f.eje, f.caras); });
    for (let c = 0; c < N; c++) { const f = carasP[c]; vecinosP[c] = (f & 1) + (f >> 1 & 1) + (f >> 2 & 1) + (f >> 3 & 1) + (f >> 4 & 1) + (f >> 5 & 1); }
  }
  const st = {etapa: 'nada', t: 0, t0: 0, tMin: 0, tMax: 0, dt: .008, proximo: 0, cfg: null, res: null, caliente: false,
    duty: {cpu: .6, gpu: .5}, P: {cpu: 0, gpu: 0}, eq: {}, med: null, caudal: [], qInt: [], presion: 0, fuga: 0, qNat: 0, salidas: []};

  // ── Red: presión del interior y caudal de cada ventilador ─────────────────────────────────────
  // Curva de un ventilador a la fracción d de sus RPM: Δp = pmax·d² − a·Q|Q| (leyes de afinidad). Su
  // filtro o rejilla suma kf·a·Q|Q|. Caudal positivo: hacia adentro.
  const RHO = 1.2;
  function caudalVent(v, modo, d, p) {
    const q0 = v.cfm * C.CFM, a = v.pmax / (q0 * q0), K = a * (1 + v.kf);
    if (modo === 'entra') { const X = v.pmax * d * d - p; return Math.sign(X) * Math.sqrt(Math.abs(X) / K); }
    if (modo === 'sale') { const X = v.pmax * d * d + p; return -Math.sign(X) * Math.sqrt(Math.abs(X) / K); }
    return -Math.sign(p) * Math.sqrt(Math.abs(p) / (K * 1.6)); // apagado: las aspas quietas estorban algo más
  }
  const fuga = p => Math.sign(p) * C.CDA * Math.sqrt(2 * Math.abs(p) / RHO);
  function red(modos, d) {
    const balance = p => vent.reduce((s, v) => s + caudalVent(v, modos[v.id], d, p), 0) - fuga(p);
    let lo = -80, hi = 80;
    for (let i = 0; i < 64; i++) { const m = (lo + hi) / 2; if (balance(m) > 0) lo = m; else hi = m; }
    const p = (lo + hi) / 2;
    return {p, q: vent.map(v => caudalVent(v, modos[v.id], d, p))};
  }

  // Tiraje natural: el aire tibio del interior pesa menos que el de afuera, así que sale por las rendijas
  // altas y entra fresco por las bajas. Importa cuando los ventiladores mueven poco aire.
  const nAlta = G.nAlta, nBaja = rendijas.length - nAlta;
  function tiraje() {
    if (!nAlta || !nBaja) return 0;
    let s = 0, n = 0;
    for (let c = 0; c < N; c++) if (vecinos[c]) { s += T[c]; n++; }
    const dp = RHO * 9.81 * C.ALTO * Math.max(0, s / n) / (273 + st.cfg.ambiente);
    const Aa = C.CDA * nAlta / rendijas.length, Ab = C.CDA * nBaja / rendijas.length, A = Aa * Ab / Math.hypot(Aa, Ab);
    return A * Math.sqrt(2 * dp / RHO);
  }
  // Fuentes en el borde: los ventiladores y, en las rendijas, lo que no sale (o no entra) por ellos más el
  // tiraje. Así la masa cuadra exacta.
  function fuentes() {
    S.fill(0); dueno.fill(-1);
    let neto = 0;
    vent.forEach((v, n) => {
      const q = st.caudal[n];
      if (!v.celdas.length || !q) return;
      const porCelda = aCeldas(q) / v.celdas.length;
      for (let i = 0; i < v.celdas.length; i++) { S[v.celdas[i]] += porCelda; dueno[v.celdas[i]] = n; }
      neto += aCeldas(q);
    });
    st.fuga = deCeldas(neto);
    const qn = aCeldas(st.qNat), R = rendijas.length;
    for (let i = 0; i < R; i++) {
      const c = rendijas[i];
      S[c] -= neto / R;
      if (nAlta && nBaja) S[c] += G.rendAlta[i] ? -qn / nAlta : qn / nBaja;
      dueno[c] = vent.length;
    }
  }

  function configurar(cfg) {
    const cg = C.CARGAS[cfg.carga], antes = st.cfg;
    st.cfg = cfg;
    const {p, q} = red(cfg.modos, cg.cajas);
    st.presion = p; st.caudal = q;
    // Los de adentro: caudal libre a las RPM de la carga, frenado por su rejilla (Δp ≈ 0 entre cámaras).
    st.qInt = vint.map(f => {
      const m = cfg.modos[f.id], q0 = f.cfm * C.CFM * cg.cajas / Math.sqrt(1 + f.kf);
      return m === 'entra' ? q0 : m === 'sale' ? -q0 : 0;
    });
    fuentes();
    if (!antes || antes.carga !== cfg.carga) {
      st.P = {cpu: cg.cpu, gpu: cg.gpu};
      st.duty = {cpu: cfg.carga === 'juego' ? .7 : .35, gpu: cfg.carga === 'juego' ? .5 : 0};
    }
    // Paso de tiempo: que el chorro más rápido avance unas dos celdas y media por paso.
    let vmax = 1;
    vent.forEach((v, n) => { if (q[n] > 0 && v.celdas.length) vmax = Math.max(vmax, aCeldas(q[n]) / v.celdas.length); });
    vint.forEach((f, n) => { if (st.qInt[n] && f.caras.length) vmax = Math.max(vmax, aCeldas(Math.abs(st.qInt[n])) * f.capas / f.caras.length); });
    for (const f of internos) if (f.caras.length) vmax = Math.max(vmax, aCeldas(C.PIEZAS[f.pieza].qmax * C.CFM * f.parte) * f.capas / f.caras.length);
    st.dt = Math.min(.012, Math.max(.004, 2.4 / vmax));
    st.t0 = st.t; st.prog = 0;
    st.tMin = st.t + (st.caliente ? (cfg.rapido ? .8 : 1) : 1.5);
    st.tMax = st.tMin + 2.5;
    st.proximo = st.t + .3;
    st.etapa = 'flujo';
  }

  // ── Un paso del flujo ─────────────────────────────────────────────────────────────────────────
  // Advección semilagrangiana: cada cara toma la velocidad del punto de donde vino su aire. Para la
  // componente a, la cara +a de la celda (i, j, k) cae en el punto (i, j, k) de su propia rejilla, así
  // que el punto de partida se interpola directo en ella.
  const XM = NX - 1.0001, YM = NY - 1.0001, ZM = NZ - 1.0001;
  function advectar(dt) {
    for (let a = 0; a < 3; a++) {
      const Ua = U[a], Va = V[a], bit = 1 << (2 * a), da = PASO[a];
      const b1 = (a + 1) % 3, b2 = (a + 2) % 3, U1 = U[b1], U2 = U[b2], d1 = PASO[b1], d2 = PASO[b2];
      for (let k = 0, c = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, c++) {
        if (!(caras[c] & bit)) { Va[c] = 0; continue; }
        const u = Ua[c];
        const v1 = .25 * (U1[c] + U1[c + da] + (c >= d1 ? U1[c - d1] + U1[c + da - d1] : 0));
        const v2 = .25 * (U2[c] + U2[c + da] + (c >= d2 ? U2[c - d2] + U2[c + da - d2] : 0));
        // (u, v1, v2) van en el orden (a, a+1, a+2).
        let gx, gy, gz;
        if (a === 0) { gx = i - dt * u; gy = j - dt * v1; gz = k - dt * v2; }
        else if (a === 1) { gy = j - dt * u; gz = k - dt * v1; gx = i - dt * v2; }
        else { gz = k - dt * u; gx = i - dt * v1; gy = j - dt * v2; }
        if (gx < 0) gx = 0; else if (gx > XM) gx = XM;
        if (gy < 0) gy = 0; else if (gy > YM) gy = YM;
        if (gz < 0) gz = 0; else if (gz > ZM) gz = ZM;
        const ii = gx | 0, jj = gy | 0, kk = gz | 0, fx = gx - ii, fy = gy - jj, fz = gz - kk;
        const e = ii + NX * (jj + NY * kk);
        const c00 = Ua[e] + (Ua[e + 1] - Ua[e]) * fx, c10 = Ua[e + SY] + (Ua[e + SY + 1] - Ua[e + SY]) * fx;
        const c01 = Ua[e + SZ] + (Ua[e + SZ + 1] - Ua[e + SZ]) * fx, c11 = Ua[e + SZ + SY] + (Ua[e + SZ + SY + 1] - Ua[e + SZ + SY]) * fx;
        const c0 = c00 + (c10 - c00) * fy, c1 = c01 + (c11 - c01) * fy;
        Va[c] = c0 + (c1 - c0) * fz;
      }
    }
    const t = U; U = V; V = t;
  }
  function forzar(dt) {
    // Flotación (Boussinesq): el aire caliente sube.
    const gb = .5 * dt * 9810 / H / (273 + st.cfg.ambiente), Uy = U[1];
    for (let c = 0, n = N - SY; c < n; c++) if (caras[c] & 4) Uy[c] += gb * Math.min(120, T[c] + T[c + SY]);
    // Las aletas frenan el aire que las cruza.
    const kd = Math.exp(-C.ARRASTRE * dt);
    for (let a = 0; a < 3; a++) { const Ua = U[a], l = arrastre[a]; for (let i = 0; i < l.length; i++) Ua[l[i]] *= kd; }
    // Chorro de los ventiladores que meten aire: sus dos primeras capas llevan su caudal.
    vent.forEach((v, n) => {
      const q = st.caudal[n];
      if (st.cfg.modos[v.id] !== 'entra' || !(q > 0)) return;
      const Ua = U[v.eje], {caras: l, peso} = v.chorro, s = v.signo * aCeldas(q);
      for (let i = 0; i < l.length; i++) Ua[l[i]] = s * peso[i];
    });
    // Ventiladores de las piezas: imponen su caudal en la franja de sus aspas.
    for (const f of internos) {
      if (!enMarcha(f)) continue; // detenido (cero RPM): el aire pasa solo, frenado por las aletas
      const s = f.signo * aCeldas(C.PIEZAS[f.pieza].qmax * C.CFM * st.duty[f.pieza] * f.parte), Ua = U[f.eje], l = f.caras;
      for (let i = 0; i < l.length; i++) Ua[l[i]] = s * f.peso[i];
    }
    // Ventiladores del gabinete de adentro: igual, con su caudal fijo (apagados, el aire pasa solo).
    vint.forEach((f, n) => {
      if (!st.qInt[n]) return;
      const s = f.signo * aCeldas(st.qInt[n]), Ua = U[f.eje], l = f.caras;
      for (let i = 0; i < l.length; i++) Ua[l[i]] = s * f.peso[i];
    });
  }
  // Proyección: corrige el campo F para que en cada celda lo que sale menos lo que entra sea S. Las caras
  // de los ventiladores en marcha no se tocan.
  function proyectar(F, p, n) {
    const [Fx, Fy, Fz] = F;
    mascaras();
    for (let c = 0; c < N; c++) {
      if (!vecinosP[c]) { rhs[c] = 0; continue; }
      rhs[c] = Fx[c] - (c >= 1 ? Fx[c - 1] : 0) + Fy[c] - (c >= SY ? Fy[c - SY] : 0) + Fz[c] - (c >= SZ ? Fz[c - SZ] : 0) - S[c];
    }
    const W = 1.88;
    for (let it = 0; it < n; it++) for (let color = 0; color < 2; color++) {
      for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) {
        const base = NX * (j + NY * k);
        for (let i = (j + k + color) & 1; i < NX; i += 2) {
          const c = base + i, m = vecinosP[c]; if (!m) continue;
          const f = carasP[c]; let s = 0;
          if (f & 1) s += p[c + 1]; if (f & 2) s += p[c - 1];
          if (f & 4) s += p[c + SY]; if (f & 8) s += p[c - SY];
          if (f & 16) s += p[c + SZ]; if (f & 32) s += p[c - SZ];
          p[c] += W * ((s - rhs[c]) / m - p[c]);
        }
      }
    }
    for (let c = 0; c < N; c++) {
      const f = carasP[c]; if (!f) continue;
      if (f & 1) Fx[c] -= p[c + 1] - p[c];
      if (f & 4) Fy[c] -= p[c + SY] - p[c];
      if (f & 16) Fz[c] -= p[c + SZ] - p[c];
    }
  }
  function paso() {
    const dt = st.dt;
    advectar(dt);
    forzar(dt);
    proyectar(U, phi, C.ITER);
    const al = Math.min(1, dt / C.TAU);
    for (let a = 0; a < 3; a++) { const Ua = U[a], Ma = M[a]; for (let c = 0; c < N; c++) Ma[c] += al * (Ua[c] - Ma[c]); }
    st.t += dt;
  }

  // ── Calor ─────────────────────────────────────────────────────────────────────────────────────
  // Gauss-Seidel simétrico del transporte de temperatura (aguas arriba + mezcla turbulenta) sobre el
  // flujo promedio M. El aire que entra por ventiladores o rendijas llega a la temperatura ambiente (0).
  function barrer(n) {
    // El metal reparte el calor: las aletas de una pieza comparten temperatura y cada celda le saca calor
    // según cuánto más fresco esté su aire, h·(Taleta − T). Taleta es la que hace que entre todas saquen
    // la potencia de la pieza. Así una celda sin salida de aire llega a lo más a la temperatura del metal.
    const [fx, fy, fz] = M, D = C.MEZCLA, h = [0, 0, 0], sobra = [0, 0, 0], q = [0, 0, 0], suma = [0, 0, 0];
    for (const k of ['cpu', 'gpu']) {
      const {zona: z, r1} = C.PIEZAS[k]; if (!nZona[z]) continue;
      h[z] = aCeldas(1 / (r1 * C.RHOCP)) / nZona[z]; // r1: resistencia entre las aletas y el aire (°C/W)
      sobra[z] = st.P[k] * r1;                        // cuánto pasa el metal a la media de su aire (°C)
    }
    for (let it = 0; it < n; it++) for (let dir = 0; dir < 2; dir++) {
      suma[1] = suma[2] = 0;
      for (let c = 0; c < N; c++) if (zona[c]) suma[zona[c]] += T[c];
      for (let z = 1; z < 3; z++) q[z] = nZona[z] ? h[z] * (suma[z] / nZona[z] + sobra[z]) : 0;
      for (let m = 0; m < N; m++) {
        const c = dir ? N - 1 - m : m, f = caras[c];
        if (!f) continue;
        let num = q[zona[c]], den = h[zona[c]] + (S[c] < 0 ? -S[c] : 0), t;
        if (f & 1) { t = fx[c]; if (t > 0) den += t; else num -= t * T[c + 1]; den += D; num += D * T[c + 1]; }
        if (f & 2) { t = fx[c - 1]; if (t < 0) den -= t; else num += t * T[c - 1]; den += D; num += D * T[c - 1]; }
        if (f & 4) { t = fy[c]; if (t > 0) den += t; else num -= t * T[c + SY]; den += D; num += D * T[c + SY]; }
        if (f & 8) { t = fy[c - SY]; if (t < 0) den -= t; else num += t * T[c - SY]; den += D; num += D * T[c - SY]; }
        if (f & 16) { t = fz[c]; if (t > 0) den += t; else num -= t * T[c + SZ]; den += D; num += D * T[c + SZ]; }
        if (f & 32) { t = fz[c - SZ]; if (t < 0) den -= t; else num += t * T[c - SZ]; den += D; num += D * T[c - SZ]; }
        T[c] = den > 0 ? num / den : 0;
      }
    }
  }
  // Aire que les llega a las aletas (caudal y temperatura media ponderada) y temperatura de cada salida.
  function medir() {
    const llega = [null, {q: 0, qt: 0}, {q: 0, qt: 0}];
    for (let c = 0; c < N; c++) {
      const z = zona[c]; if (!z) continue;
      const f = caras[c];
      for (let a = 0; a < 3; a++) {
        const d = PASO[a], Fa = M[a];
        // Cara +a: entra si el flujo es negativo y la vecina está fuera de la zona.
        if (f & (1 << (2 * a)) && zona[c + d] !== z && Fa[c] < 0) { llega[z].q -= Fa[c]; llega[z].qt -= Fa[c] * T[c + d]; }
        if (f & (2 << (2 * a)) && zona[c - d] !== z && Fa[c - d] > 0) { llega[z].q += Fa[c - d]; llega[z].qt += Fa[c - d] * T[c - d]; }
      }
    }
    st.med = {};
    for (const k of ['cpu', 'gpu']) {
      const l = llega[C.PIEZAS[k].zona];
      st.med[k] = {cfm: deCeldas(l.q) / C.CFM, tin: l.q ? l.qt / l.q : 0};
    }
    const salen = vent.map(() => ({q: 0, qt: 0})).concat([{q: 0, qt: 0}]);
    for (let c = 0; c < N; c++) if (S[c] < 0 && dueno[c] >= 0) { const s = salen[dueno[c]]; s.q -= S[c]; s.qt -= S[c] * T[c]; }
    st.salidas = salen.map(s => s.q ? s.qt / s.q : null);
  }
  // Punto de equilibrio de una pieza: la curva de su ventilador decide las RPM según la temperatura, y
  // la temperatura depende del aire que esas RPM hacen pasar por las aletas.
  function equilibrio(k) {
    const p = C.PIEZAS[k], P0 = C.CARGAS[st.cfg.carga][k], m = st.med[k], amb = st.cfg.ambiente, d0 = st.duty[k];
    const Q = d => Math.max(3, m.cfm + (d - d0) * p.qmax * .85);
    const R = d => p.r0 + p.r1 * Math.pow(p.qn / Q(d), .8);
    const Tc = (d, P) => amb + m.tin + P * R(d);
    const curva = t => t < p.para ? 0 : p.min + (1 - p.min) * Math.min(1, Math.max(0, (t - p.t0) / (p.t1 - p.t0)));
    const g = d => curva(Tc(d, P0)) - d;
    let d;
    if (g(0) <= 0) d = 0; else if (g(1) >= 0) d = 1;
    else { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const mm = (lo + hi) / 2; if (g(mm) > 0) lo = mm; else hi = mm; } d = (lo + hi) / 2; }
    let P = P0;
    if (Tc(d, P0) > p.limite) P = Math.max(.3 * P0, (p.limite - amb - m.tin) / R(d));
    return {d, P, P0, t: Tc(d, P), cfm: Q(d), tin: m.tin};
  }
  function control(final) {
    barrer(final ? 80 : 5);
    const qn = tiraje();
    if (Math.abs(qn - st.qNat) > 2e-5) { st.qNat += .5 * (qn - st.qNat); fuentes(); }
    medir();
    let cambio = 0;
    for (const k of ['cpu', 'gpu']) {
      const e = equilibrio(k), r = final ? 1 : .6;
      cambio = Math.max(cambio, Math.abs(e.d - st.duty[k]), Math.abs(e.P - st.P[k]) / e.P0);
      st.duty[k] += r * (e.d - st.duty[k]); st.P[k] += r * (e.P - st.P[k]);
      st.eq[k] = e;
    }
    return cambio;
  }
  function resultados() {
    const cfm = q => q / C.CFM, modos = st.cfg.modos;
    const piezas = {};
    for (const k of ['cpu', 'gpu']) {
      const e = equilibrio(k);
      piezas[k] = {t: e.t, tin: e.tin, cfm: e.cfm, ventilador: e.d, potencia: e.P, potenciaNominal: e.P0, limitada: e.P < e.P0 - .5};
    }
    const entra = vent.reduce((s, v, n) => s + Math.max(0, st.caudal[n]), 0);
    const sale = vent.reduce((s, v, n) => s + Math.max(0, -st.caudal[n]), 0);
    st.res = {piezas, modos: {...modos}, carga: st.cfg.carga, ambiente: st.cfg.ambiente,
      entra: cfm(entra), sale: cfm(sale), rendijas: cfm(st.fuga), presion: st.presion,
      ventiladores: vent.map((v, n) => ({id: v.id, cfm: cfm(st.caudal[n]), dT: st.salidas[n]}))
        .concat(vint.map((f, n) => ({id: f.id, cfm: cfm(st.qInt[n]), dT: null}))),
      dTrendijas: st.salidas[vent.length], tiraje: cfm(st.qNat)};
  }
  // Avanza el cálculo durante ms milisegundos. Devuelve true si hubo trabajo.
  function trabajar(ms) {
    if (st.etapa !== 'flujo') return false;
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      paso();
      if (st.t >= st.proximo) { control(false); st.proximo = st.t + C.CONTROL; }
      if (st.t >= st.tMin) {
        // Limpia la divergencia que quede en el promedio antes de la cuenta final del calor.
        proyectar(M, psi, 60);
        const cambio = control(true);
        if (cambio < .015 || st.t >= st.tMax) { resultados(); st.etapa = 'listo'; st.caliente = true; break; }
        st.tMin = st.t + .3;
      }
    }
    return true;
  }
  return {
    configurar, trabajar, parar() { st.etapa = 'nada'; },
    get etapa() { return st.etapa; },
    get res() { return st.res; },
    // Nunca retrocede, aunque el cierre pida más tiempo.
    progreso: () => st.etapa === 'listo' ? 1 : (st.prog = Math.max(st.prog, Math.min(.97, (st.t - st.t0) / Math.max(.01, st.tMin - st.t0)))),
    campos: () => ({F: M.map(a => a.slice()), S: S.slice(), T: T.slice()}),
    // Para depurar.
    _st: st, _U: () => U, _M: M, _T: T, _S: S, medir, barrer, red, control, paso, _f: {advectar, forzar, proyectar: n => proyectar(U, phi, n)}, divergencia() {
      let s = 0, mx = 0; const [Fx, Fy, Fz] = M;
      for (let c = 0; c < N; c++) if (vecinosP[c]) {
        const d = Math.abs(Fx[c] - (c >= 1 ? Fx[c - 1] : 0) + Fy[c] - (c >= SY ? Fy[c - SY] : 0) + Fz[c] - (c >= SZ ? Fz[c - SZ] : 0) - S[c]);
        s += d; if (d > mx) mx = d;
      }
      return {suma: s, max: mx};
    }
  };
}

// Atiende los mensajes de un motor (dentro de un worker o aquí mismo) y le informa su avance a quien
// lo pidió: el campo promedio cada 150 ms mientras calcula (si lo quiere) y el resultado al terminar.
function servidorAire(enviar) {
  let motor = null, id = -1, campos = true, ultimo = 0;
  function informe() {
    const m = {tipo: 'estado', id, etapa: motor.etapa, progreso: motor.progreso(), res: motor.etapa === 'listo' ? motor.res : null}, lista = [];
    if (campos) { const c = motor.campos(); m.campos = c; lista.push(c.F[0].buffer, c.F[1].buffer, c.F[2].buffer, c.S.buffer, c.T.buffer); }
    enviar(m, lista);
  }
  return {
    recibir(m) {
      if (m.tipo === 'geo') motor = motorAire(m.geo);
      else if (m.tipo === 'config' && motor) { id = m.id; campos = m.campos !== false; motor.configurar(m.cfg); ultimo = 0; }
      else if (m.tipo === 'parar' && motor) { id = -1; motor.parar(); }
    },
    trabajar(ms) {
      if (!motor || motor.etapa !== 'flujo') return false;
      motor.trabajar(ms);
      const ahora = performance.now();
      if (motor.etapa === 'listo' || ahora - ultimo > 150) { ultimo = ahora; informe(); }
      return motor.etapa === 'flujo';
    },
    get motor() { return motor; }
  };
}
