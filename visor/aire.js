// Flujo de aire y temperatura: una simulación aproximada del interior del gabinete (cámara principal y sótano).
// 1. Flujo. El aire se trata como incompresible sobre una rejilla de celdas de 7 mm. Los ventiladores
//    que meten aire lo inyectan con un chorro que pierde fuerza; los que lo sacan lo aspiran. Un solver
//    de Poisson (SOR rojo-negro) corrige el campo para que respete paredes, piezas sólidas y la masa.
//    Lo que no cuadra entre lo que entra y lo que sale se escapa (o se cuela) por las rendijas.
//    Las aletas del disipador y de la GPU dejan pasar el aire, pero solo en su plano.
// 2. Calor. Sobre ese campo se resuelve el transporte de temperatura (advección con mezcla turbulenta):
//    las aletas del GameMax y de la Radeon le entregan al aire los watts de su pieza.
// 3. Piezas. La temperatura del CPU y de la GPU sale del aire que les llega, más su potencia por la
//    resistencia térmica del disipador, que empeora cuando le pasa menos aire.
// El campo que se ve vive en un «campo» y las comparaciones de configuraciones se calculan en otro, en
// segundo plano, repartiendo el trabajo entre cuadros para no congelar la página.
// view.js lo crea, le avisa en cada cuadro y lo apaga cuando empieza la película.
function crearModoAire(T, {scene, parts, alCambio}) {
  const H = 7, X0 = -210.5, Y0 = 24, Z0 = -79, NX = 60, NY = 66, NZ = 26, N = NX * NY * NZ;
  const [OX, OY, OZ] = PC_OFFSET; // la GPU y el disipador se miden en el EBOX y se corren con el hardware
  const SX = 1, SY = NX, SZ = NX * NY, PASO = [SX, SY, SZ];
  const X1 = X0 + NX * H, Y1 = Y0 + NY * H, Z1 = Z0 + NZ * H;
  const RHOCP = 1206;          // J/(m³·K) del aire a unos 25 °C
  const CFM = 4.719e-4;        // m³/s
  const FILTROS = .62;         // los filtros y rejillas le quitan caudal a los ventiladores del gabinete
  const MEZCLA = 1000 / (H * H); // mezcla turbulenta ≈ 1000 mm²/s, en celdas²/s
  const LENTO = .1;            // cámara lenta: 1 s en pantalla son 0,1 s reales
  const ESCALA_T = 8;          // °C sobre el ambiente que alcanzan el rojo
  const NP = 2200, TR = 12;    // partículas · puntos de cada estela
  const aCeldas = q => q * 1e9 / (H * H * H), deCeldas = q => q * H * H * H / 1e9; // m³/s ↔ celdas³/s

  // ── Ventiladores ──────────────────────────────────────────────────────────────────────────────
  // c: centro sobre la pared · n: normal hacia adentro · cfm: caudal libre aproximado a toda marcha.
  // El rojo de la cubierta va por dentro (del sótano a la cámara principal): no mete ni saca aire del
  // gabinete, solo lo empuja; «entra» es hacia arriba y «sale», hacia abajo.
  const caja = k => { const p = parts.find(q => q.key === k); return p && p.box.getCenter(new T.Vector3()); };
  const VENT = [
    {id: 'lado0', nombre: 'Lateral inferior', pared: [2, Z0], n: [0, 0, 1], cfm: 48},
    {id: 'lado1', nombre: 'Lateral superior', pared: [2, Z0], n: [0, 0, 1], cfm: 48},
    {id: 'rojoInf', nombre: 'Rojo del sótano', pared: [1, Y0], n: [0, 1, 0], cfm: 42},
    {id: 'rojoSup', nombre: 'Rojo de la cubierta', n: [0, 1, 0], cfm: 42, interno: true},
    {id: 'techo0', nombre: 'Techo delantero', pared: [1, Y1], n: [0, -1, 0], cfm: 48},
    {id: 'techo1', nombre: 'Techo central', pared: [1, Y1], n: [0, -1, 0], cfm: 48},
    {id: 'techo2', nombre: 'Techo trasero', pared: [1, Y1], n: [0, -1, 0], cfm: 48},
    {id: 'trasero', nombre: 'Trasero', pared: [0, X0], n: [1, 0, 0], cfm: 48}
  ].filter(v => caja(v.id)).map(v => {
    const c = caja(v.id).toArray(); if (v.pared) c[v.pared[0]] = v.pared[1];
    return {...v, c, r: 57, cubo: 19, largo: 110};
  });
  const todos = modo => Object.fromEntries(VENT.map(v => [v.id, modo]));
  const ACTUAL = {lado0: 'entra', lado1: 'entra', rojoInf: 'entra', rojoSup: 'entra', techo0: 'sale', techo1: 'sale', techo2: 'sale', trasero: 'sale'};
  const CONFIGS = [
    {id: 'actual', nombre: 'Como está armado', detalle: 'Laterales y los dos rojos meten; techo y trasero sacan', modos: ACTUAL},
    {id: 'todoEntra', nombre: 'Casi todo mete', detalle: 'Todos meten aire; solo el trasero saca', modos: {...todos('entra'), trasero: 'sale'}},
    {id: 'lateralesSacan', nombre: 'Laterales sacan', detalle: 'Los rojos meten por abajo; laterales, techo y trasero sacan',
      modos: {...todos('sale'), rojoInf: 'entra', rojoSup: 'entra'}},
    {id: 'sinRojos', nombre: 'Sin los rojos', detalle: 'Como está, con los dos rojos apagados', modos: {...ACTUAL, rojoInf: 'apagado', rojoSup: 'apagado'}},
    {id: 'techoDelantero', nombre: 'Techo delantero mete', detalle: 'Como está, pero el del techo junto al frente mete aire',
      modos: {...ACTUAL, techo0: 'entra'}},
    {id: 'soloTrasero', nombre: 'Solo el trasero', detalle: 'Todos apagados menos el trasero', modos: {...todos('apagado'), trasero: 'sale'}}
  ];
  // Ventiladores propios de las piezas: el del GameMax empuja hacia la trasera a través de las aletas;
  // los tres de la Radeon soplan hacia arriba, dentro de su disipador (en escritorio se detienen).
  const INTERNOS = [
    {id: 'cpu', c: [27 + OX, 200.5 + OY, 55.5 + OZ], n: [-1, 0, 0], r: 56, cubo: 20, largo: 96},
    ...[-108, -15, 78].map(x => ({id: 'gpu', c: [x + OX, 62 + OY, 34 + OZ], n: [0, 1, 0], r: 42, cubo: 14, largo: 54}))
  ];
  const CARGAS = {
    juego: {nombre: 'Jugando', cpu: 76, gpu: 220, cajas: 1, cpuFan: 42, gpuFan: 21},
    reposo: {nombre: 'Escritorio', cpu: 16, gpu: 14, cajas: .55, cpuFan: 20, gpuFan: 0}
  };
  // Resistencia térmica efectiva (°C/W) de cada pieza, de la superficie del chip al aire que le llega:
  // r0 + r1·(qn/Q)^0,8, donde Q es el aire que de verdad cruza sus aletas. Calibrada para que con la
  // configuración con que está armado, jugando y a 25 °C, el Ryzen ande por los 72 °C y la Radeon por los 62 °C.
  const PIEZAS = {
    cpu: {zona: 1, nombre: 'Ryzen 5 5600X', r0: .36, r1: .2, qn: 32, limite: 90},
    gpu: {zona: 2, nombre: 'Radeon RX 9070 GRE', r0: .07, r1: .08, qn: 37, limite: 85}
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
  const EXCLUIR = new Set(['chassis', 'glassSide', 'glassFront', 'service', 'cooler', 'gpu', 'cablesTraseros', 'psu', ...VENT.map(v => v.id)]);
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
  let construido = false, celdasPared = [], rendijas = [];
  function construir() {
    // Entre la bandeja de la placa (z −78) y el cristal. Junto al frente, delante del soporte de los
    // laterales, no hay bandeja: ahí los laterales toman el aire de la rejilla del panel derecho.
    for (let c = 0; c < N; c++) if (cz(c) < -72 && cx(c) < 68) solido[c] = 1;
    // La rejilla de la cubierta es continua. Las perforaciones son menores que una celda.
    const {perforado, pasacables, ventilador: [pisoX, pisoZ], filtro: {lado, esquina}} = ALPHARD_BASE;
    const aberturas = [perforado, ...pasacables];
    bloque(X0, 111.5, Z0, X1, 115, Z1, (x, y, z) =>
      !aberturas.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1));
    // Fuente, acostada en el sótano contra la trasera.
    bloque(-204, 27, -75, -48, 110.6, 75);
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
    celdasPared = VENT.map(v => { const l = []; if (!v.interno) cilindro(v, 0, H, c => { if (!solido[c]) l.push(c); }); return l; });
    const eje = v => v.n[0] ? 0 : v.n[1] ? 1 : 2;
    const libre = c => !VENT.some(v => Math.hypot(...[0, 1, 2].map(e => e === eje(v) ? 0 : [cx(c), cy(c), cz(c)][e] - v.c[e])) < v.r + 4);
    rendijas = [];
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
    construido = true;
  }

  // ── Un campo: flujo, temperatura y resultados de una configuración ────────────────────────────
  function crearCampo() {
    const f = () => new Float32Array(N);
    return {modos: {...CONFIGS[0].modos}, carga: 'juego',
      S: f(), J: [f(), f(), f()], F: [f(), f(), f()], rhs: f(), phi: f(), T: f(), dueno: new Int8Array(N),
      etapa: 'nada', it: 0, obj: 0, itT: 0, objT: 0, flujoListo: false, calorListo: false, res: null, q: [0, 0, 0]};
  }
  function chorro(J, f, q) {
    if (!q) return;
    const v0 = aCeldas(q) / (Math.PI * (f.r * f.r - f.cubo * f.cubo) / (H * H)); // celdas/s
    cilindro(f, 0, f.largo, (c, s, a) => {
      if (solido[c]) return;
      // La cara +a de la celda (o la −a, que es la +a de la vecina): el chorro la cruza si está abierta.
      const cara = f.n[a] > 0 ? c : c - PASO[a];
      if (cara < 0 || !(caras[cara] & (1 << (2 * a)))) return;
      J[a][cara] += v0 * f.n[a] * (1 - s / f.largo * .85);
    }, f.cubo * .5);
  }
  function configurar(cp) {
    const {S, J, rhs, dueno} = cp, cg = CARGAS[cp.carga];
    S.fill(0); for (const j of J) j.fill(0); dueno.fill(-1);
    let neto = 0; cp.caudales = {};
    VENT.forEach((v, n) => {
      const modo = cp.modos[v.id], q = modo === 'apagado' ? 0 : v.cfm * CFM * FILTROS * cg.cajas;
      cp.caudales[v.id] = q;
      if (v.interno) { if (q) chorro(J, modo === 'entra' ? v : {...v, n: v.n.map(e => -e)}, q); return; }
      const lista = celdasPared[n]; if (!q || !lista.length) return;
      const signo = modo === 'entra' ? 1 : -1, porCelda = signo * aCeldas(q) / lista.length;
      for (const c of lista) { S[c] += porCelda; dueno[c] = n; }
      neto += signo * aCeldas(q);
      if (modo === 'entra') chorro(J, v, q);
    });
    INTERNOS.forEach(f => chorro(J, f, (f.id === 'cpu' ? cg.cpuFan : cg.gpuFan) * CFM));
    // Lo que sobra (presión positiva) o falta (negativa) se reparte entre las rendijas.
    if (rendijas.length && Math.abs(neto) > 1e-6) for (const c of rendijas) { S[c] -= neto / rendijas.length; dueno[c] = VENT.length; }
    cp.neto = neto;
    // Lado derecho del flujo: fuentes menos la divergencia de los chorros.
    for (let c = 0; c < N; c++) {
      if (solido[c]) { rhs[c] = 0; continue; }
      let div = 0;
      for (let a = 0; a < 3; a++) { div += J[a][c]; if (c - PASO[a] >= 0) div -= J[a][c - PASO[a]]; }
      rhs[c] = S[c] - div;
    }
    // Calor por celda de aletas (K·celdas³/s).
    cp.q[1] = nZona[1] ? aCeldas(cg.cpu / RHOCP) / nZona[1] : 0;
    cp.q[2] = nZona[2] ? aCeldas(cg.gpu / RHOCP) / nZona[2] : 0;
    cp.etapa = 'flujo'; cp.it = 0; cp.obj = cp.flujoListo ? 240 : 420; cp.itT = 0; cp.objT = cp.calorListo ? 60 : 100;
  }
  // SOR rojo-negro del potencial.
  const W = 1.9;
  function iterar(cp, n) {
    const {phi, rhs} = cp;
    for (let it = 0; it < n; it++) for (let color = 0; color < 2; color++) {
      for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) {
        const base = NX * (j + NY * k);
        for (let i = (j + k + color) & 1; i < NX; i += 2) {
          const c = base + i, m = vecinos[c]; if (!m) continue;
          const f = caras[c]; let s = 0;
          if (f & 1) s += phi[c + 1]; if (f & 2) s += phi[c - 1];
          if (f & 4) s += phi[c + SY]; if (f & 8) s += phi[c - SY];
          if (f & 16) s += phi[c + SZ]; if (f & 32) s += phi[c - SZ];
          phi[c] += W * ((s - rhs[c]) / m - phi[c]);
        }
      }
    }
    cp.it += n;
  }
  // Flujo por cada cara +x, +y, +z (celdas³/s).
  function flujos(cp) {
    const {phi, J, F} = cp;
    for (let a = 0; a < 3; a++) {
      const Fa = F[a], Ja = J[a], d = PASO[a], bit = 1 << (2 * a);
      for (let c = 0; c < N; c++) Fa[c] = caras[c] & bit ? Ja[c] + phi[c + d] - phi[c] : 0;
    }
  }
  // Gauss-Seidel simétrico del transporte de temperatura (aguas arriba + mezcla turbulenta). El aire
  // que entra por ventiladores o rendijas llega a la temperatura ambiente (0).
  function barrer(cp, n) {
    const {T, S, q} = cp, [fx, fy, fz] = cp.F, D = MEZCLA;
    for (let it = 0; it < n; it++) for (let dir = 0; dir < 2; dir++) {
      for (let m = 0; m < N; m++) {
        const c = dir ? N - 1 - m : m, f = caras[c];
        if (!f) continue;
        let num = q[zona[c]] || 0, den = S[c] < 0 ? -S[c] : 0, t;
        if (f & 1) { t = fx[c]; if (t > 0) den += t; else num -= t * T[c + 1]; den += D; num += D * T[c + 1]; }
        if (f & 2) { t = fx[c - 1]; if (t < 0) den -= t; else num += t * T[c - 1]; den += D; num += D * T[c - 1]; }
        if (f & 4) { t = fy[c]; if (t > 0) den += t; else num -= t * T[c + SY]; den += D; num += D * T[c + SY]; }
        if (f & 8) { t = fy[c - SY]; if (t < 0) den -= t; else num += t * T[c - SY]; den += D; num += D * T[c - SY]; }
        if (f & 16) { t = fz[c]; if (t > 0) den += t; else num -= t * T[c + SZ]; den += D; num += D * T[c + SZ]; }
        if (f & 32) { t = fz[c - SZ]; if (t < 0) den -= t; else num += t * T[c - SZ]; den += D; num += D * T[c - SZ]; }
        T[c] = den > 0 ? num / den : 0;
      }
    }
    cp.itT += n;
  }
  // Aire que les llega a las aletas (caudal y temperatura media ponderada), temperatura de cada salida.
  function resultados(cp) {
    const {T, S, F} = cp, cg = CARGAS[cp.carga];
    const llega = [null, {q: 0, qt: 0}, {q: 0, qt: 0}];
    for (let c = 0; c < N; c++) {
      const z = zona[c]; if (!z) continue;
      const f = caras[c];
      for (let a = 0; a < 3; a++) {
        const d = PASO[a];
        // Cara +a: entra si el flujo es negativo y la vecina está fuera de la zona.
        if (f & (1 << (2 * a)) && zona[c + d] !== z && F[a][c] < 0) { llega[z].q -= F[a][c]; llega[z].qt -= F[a][c] * T[c + d]; }
        if (f & (2 << (2 * a)) && zona[c - d] !== z && F[a][c - d] > 0) { llega[z].q += F[a][c - d]; llega[z].qt += F[a][c - d] * T[c - d]; }
      }
    }
    const piezas = {};
    for (const [k, p] of Object.entries(PIEZAS)) {
      const l = llega[p.zona], cfm = deCeldas(l.q) / CFM, tin = l.q ? l.qt / l.q : 0;
      const R = p.r0 + p.r1 * Math.pow(p.qn / Math.max(3, cfm), .8);
      piezas[k] = {tin, cfm, sube: cg[k] * R};
    }
    const salen = VENT.map(() => ({q: 0, qt: 0})).concat([{q: 0, qt: 0}]);
    for (let c = 0; c < N; c++) if (S[c] < 0 && cp.dueno[c] >= 0) { const s = salen[cp.dueno[c]]; s.q -= S[c]; s.qt -= S[c] * T[c]; }
    const sum = m => VENT.filter(v => !v.interno && cp.modos[v.id] === m).reduce((s, v) => s + cp.caudales[v.id], 0) / CFM;
    cp.res = {piezas, entra: sum('entra'), sale: sum('sale'), rendijas: deCeldas(cp.neto) / CFM,
      salidas: salen.map(s => s.q ? s.qt / s.q : null)};
  }
  // Avanza el cálculo durante ms milisegundos. Devuelve true si hubo trabajo.
  function trabajar(cp, ms) {
    if (cp.etapa !== 'flujo' && cp.etapa !== 'calor') return false;
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (cp.etapa === 'flujo') {
        iterar(cp, 4);
        if (cp.it >= cp.obj) { flujos(cp); cp.flujoListo = true; cp.etapa = 'calor'; }
      } else {
        barrer(cp, 1);
        if (cp.itT >= cp.objT) { resultados(cp); cp.calorListo = true; cp.etapa = 'listo'; break; }
      }
    }
    return true;
  }
  const progresoDe = cp => cp.etapa === 'listo' ? 1 : cp.etapa === 'flujo' ? .75 * cp.it / cp.obj : .75 + .25 * cp.itT / cp.objT;

  // ── El campo que se ve ─────────────────────────────────────────────────────────────────────────
  const vista = crearCampo();
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N), pMuerte = new Float32Array(N);
  let fuentes = new Int32Array(0), acumulado = new Float32Array(0);
  // Velocidad en el centro de cada celda (mm/s), promedio de los flujos de sus dos caras. Y dónde nace
  // y muere cada partícula: nacen donde entra aire (en proporción al caudal) y las que llegan a una
  // celda que aspira desaparecen con la probabilidad de lo que esa celda se lleva.
  function velocidades() {
    flujos(vista);
    const [fx, fy, fz] = vista.F, S = vista.S, lista = [];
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
  }

  // ── Partículas ────────────────────────────────────────────────────────────────────────────────
  const HIST = new Float32Array(NP * TR * 3); let cab = 0, reloj = 0; // estelas: anillo con las últimas posiciones
  const P = new Float32Array(NP * 3), EDAD = new Float32Array(NP), QUIETA = new Float32Array(NP);
  function muestrear(x, y, z, out) {
    let gx = (x - X0) / H - .5, gy = (y - Y0) / H - .5, gz = (z - Z0) / H - .5;
    gx = Math.min(NX - 1.001, Math.max(0, gx)); gy = Math.min(NY - 1.001, Math.max(0, gy)); gz = Math.min(NZ - 1.001, Math.max(0, gz));
    const i = gx | 0, j = gy | 0, k = gz | 0, fx = gx - i, fy = gy - j, fz = gz - k;
    const c = i + NX * (j + NY * k), Tv = vista.T;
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
    EDAD[p] = alAzar ? 1 : 0; QUIETA[p] = 0;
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
  const disco = document.createElement('canvas'); disco.width = disco.height = 64;
  { const g = disco.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const matLin = new T.LineBasicMaterial({...comun, opacity: 0});
  const matPto = new T.PointsMaterial({...comun, opacity: 0, size: 7, map: new T.CanvasTexture(disco), sizeAttenuation: true});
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
    reloj += dt; if (reloj < 1 / 30) return;
    reloj = 0; cab = (cab + 1) % TR;
    for (let p = 0; p < NP; p++) HIST.set(P.subarray(p * 3, p * 3 + 3), (p * TR + cab) * 3);
  }
  const col = [0, 0, 0], m = [0, 0, 0, 0];
  function pintar() {
    for (let p = 0; p < NP; p++) {
      const o = p * 3, k = Math.min(1, EDAD[p] / .05);
      tono(muestrear(P[o], P[o + 1], P[o + 2], m)[3], col);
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

  // ── Comparación de configuraciones (en un segundo campo, en segundo plano) ────────────────────
  let otro = null, comparacion = {estado: 'nada', filas: [], i: 0};
  function comparar() {
    if (!construido) return;
    if (!otro) otro = crearCampo();
    otro.carga = vista.carga;
    comparacion = {estado: 'calculando', i: 0, carga: vista.carga, filas: CONFIGS.map(c => ({id: c.id, nombre: c.nombre, detalle: c.detalle, res: null}))};
    otro.modos = {...CONFIGS[0].modos}; configurar(otro);
    avisar();
  }
  function seguirComparando(ms) {
    if (comparacion.estado !== 'calculando') return false;
    trabajar(otro, ms);
    if (otro.etapa === 'listo') {
      comparacion.filas[comparacion.i].res = otro.res;
      comparacion.i++;
      if (comparacion.i >= CONFIGS.length) comparacion.estado = 'listo';
      else { otro.modos = {...CONFIGS[comparacion.i].modos}; configurar(otro); otro.obj = 340; otro.objT = 80; }
      avisar();
    }
    return true;
  }

  // ── Estado ────────────────────────────────────────────────────────────────────────────────────
  let activo = false, mezcla = 0, avisoT = 0, ambiente = 25;
  const absoluta = r => r && Object.fromEntries(Object.entries(r.piezas).map(([k, p]) => [k, {
    ...p, t: ambiente + p.tin + p.sube, nombre: PIEZAS[k].nombre, limite: PIEZAS[k].limite}]));
  const igual = (a, b) => VENT.every(v => a[v.id] === b[v.id]);
  function estadisticas() {
    const r = vista.res, cg = CARGAS[vista.carga];
    return {
      carga: vista.carga, cargaNombre: cg.nombre, potencia: cg.cpu + cg.gpu, ambiente,
      calculando: vista.etapa === 'flujo' || vista.etapa === 'calor', progreso: progresoDe(vista),
      entra: r ? r.entra : null, sale: r ? r.sale : null, rendijas: r ? r.rendijas : null,
      piezas: absoluta(r),
      ventiladores: VENT.map((v, i) => ({id: v.id, nombre: v.nombre, modo: vista.modos[v.id], cfm: vista.caudales ? vista.caudales[v.id] / CFM : 0,
        dT: r && !v.interno && vista.modos[v.id] === 'sale' ? r.salidas[i] : null})),
      comparacion: {
        estado: comparacion.estado,
        progreso: comparacion.estado === 'calculando' ? (comparacion.i + progresoDe(otro)) / CONFIGS.length : 1,
        filas: comparacion.filas.map(f => ({...f, piezas: f.res ? absoluta(f.res) : null,
          actual: igual(CONFIGS.find(c => c.id === f.id).modos, vista.modos)}))
      },
      tuya: !CONFIGS.some(c => igual(c.modos, vista.modos))
    };
  }
  function avisar() { if (alCambio && vista.caudales) alCambio(estadisticas()); }
  function reconfigurar() { if (construido) { configurar(vista); velocidades(); } avisar(); }

  return {
    get activo() { return activo; },
    get ventiladores() { return VENT.map(v => ({id: v.id, nombre: v.nombre, modo: vista.modos[v.id]})); },
    get configuraciones() { return CONFIGS.map(c => ({id: c.id, nombre: c.nombre, detalle: c.detalle})); },
    get carga() { return vista.carga; },
    get estadisticas() { return vista.caudales ? estadisticas() : null; },
    set(v) {
      activo = !!v;
      if (activo && !construido) { construir(); configurar(vista); }
      if (activo) {
        grupo.visible = true; trabajar(vista, 40); velocidades();
        for (let p = 0; p < NP; p++) nacer(p, true);
        avisar();
      }
    },
    setModo(id, modo) {
      if (!VENT.some(v => v.id === id) || !['entra', 'sale', 'apagado'].includes(modo)) return;
      vista.modos[id] = modo; reconfigurar();
    },
    usarConfiguracion(id) {
      const c = CONFIGS.find(k => k.id === id); if (!c) return;
      vista.modos = {...c.modos}; reconfigurar();
    },
    setCarga(c) {
      if (!CARGAS[c] || c === vista.carga) return;
      vista.carga = c; comparacion = {estado: 'nada', filas: [], i: 0}; reconfigurar();
    },
    setAmbiente(t) { ambiente = Math.min(40, Math.max(10, Math.round(t))); avisar(); },
    get ambiente() { return ambiente; },
    comparar,
    // Devuelve true mientras haya algo que animar.
    paso(dt) {
      if (!activo && !mezcla) return false;
      mezcla = activo ? Math.min(1, mezcla + dt / .5) : Math.max(0, mezcla - dt / .35);
      matLin.opacity = matPto.opacity = mezcla;
      if (!mezcla) { grupo.visible = false; return false; }
      const antes = vista.etapa;
      if (trabajar(vista, 24)) {
        if (vista.etapa === 'flujo' || antes === 'flujo') velocidades();
        if (vista.etapa === 'listo') avisar();
      } else seguirComparando(36);
      const dts = dt * LENTO;
      avanzar(dts / 2); avanzar(dts / 2); guardarEstela(dt);
      pintar();
      avisoT += dt; if (avisoT > .4) { avisoT = 0; avisar(); }
      return true;
    },
    // Para depurar.
    _debug: {vista, solido, zona, celda, iterar, barrer, resultados, flujos, configurar, CONFIGS, get otro() { return otro; }}
  };
}
