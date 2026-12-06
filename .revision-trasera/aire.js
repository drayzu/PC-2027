// Flujo de aire: una simulación aproximada del aire dentro de la cámara principal del gabinete.
// El aire se trata como incompresible sobre una rejilla de celdas de 6 mm. Los ventiladores que meten
// aire lo inyectan con un chorro que pierde fuerza; los que lo sacan lo aspiran. Un solver de Poisson
// (SOR rojo-negro) corrige el campo para que respete paredes, piezas sólidas y la conservación de masa.
// Lo que no cuadra entre lo que entra y lo que sale se escapa (o se cuela) por las rendijas: rejillas,
// ranuras PCI y filtros. Las aletas del disipador y de la GPU dejan pasar el aire, pero solo en su plano.
// Miles de partículas siguen el campo en cámara lenta y se calientan donde hay potencia (W) que disipar.
// view.js lo crea, le avisa en cada cuadro y lo apaga cuando empieza la película.
function crearModoAire(T, {scene, parts, alCambio}) {
  const H = 6, X0 = -158, Y0 = 20, Z0 = -111, NX = 53, NY = 49, NZ = 41, N = NX * NY * NZ;
  const SX = 1, SY = NX, SZ = NX * NY, PASO = [SX, SY, SZ];
  const X1 = X0 + NX * H, Y1 = Y0 + NY * H;
  const RHOCP = 1206;          // J/(m³·K) del aire a unos 25 °C
  const CFM = 4.719e-4;        // m³/s
  const FILTROS = .62;         // los filtros y rejillas le quitan caudal a los ventiladores del gabinete
  const LENTO = .1;            // cámara lenta: 1 s en pantalla son 0,1 s reales
  const ESCALA_T = 8;          // °C sobre el ambiente que alcanzan el rojo
  const NP = 1700, TR = 12;    // partículas · puntos de cada estela

  // ── Ventiladores ──────────────────────────────────────────────────────────────────────────────
  // c: centro sobre la pared · n: normal hacia adentro · cfm: caudal libre aproximado a toda marcha.
  const caja = k => { const p = parts.find(q => q.key === k); return p && p.box.getCenter(new T.Vector3()); };
  const VENT = [
    {id: 'ladoInf', nombre: 'Lateral inferior', pared: [2, Z0], n: [0, 0, 1], cfm: 40, modo: 'entra'},
    {id: 'ladoSup', nombre: 'Lateral superior', pared: [2, Z0], n: [0, 0, 1], cfm: 40, modo: 'entra'},
    {id: 'suelo0', nombre: 'Base 1', pared: [1, Y0], n: [0, 1, 0], cfm: 42, modo: 'entra'},
    {id: 'suelo1', nombre: 'Base 2', pared: [1, Y0], n: [0, 1, 0], cfm: 42, modo: 'entra'},
    {id: 'techo0', nombre: 'Techo 1', pared: [1, Y1], n: [0, -1, 0], cfm: 42, modo: 'sale'},
    {id: 'techo1', nombre: 'Techo 2', pared: [1, Y1], n: [0, -1, 0], cfm: 42, modo: 'sale'},
    {id: 'trasero', nombre: 'Trasero', pared: [0, X0], n: [1, 0, 0], cfm: 40, modo: 'sale'}
  ].filter(v => caja(v.id)).map(v => {
    const c = caja(v.id).toArray(); c[v.pared[0]] = v.pared[1];
    return {...v, c, r: 57, cubo: 19, largo: 110};
  });
  // Ventiladores propios de las piezas: el del GameMax empuja hacia la trasera a través de las aletas;
  // los tres de la Radeon soplan hacia arriba, dentro de su disipador (en reposo se detienen).
  const INTERNOS = [
    {id: 'cpu', c: [27, 200.5, 55.5], n: [-1, 0, 0], r: 56, cubo: 20, largo: 96},
    ...[-108, -15, 78].map(x => ({id: 'gpu', c: [x, 62, 34], n: [0, 1, 0], r: 42, cubo: 14, largo: 54}))
  ];
  const CARGAS = {
    juego: {nombre: 'Jugando', cpu: 76, gpu: 220, cajas: 1, cpuFan: 42, gpuFan: 21},
    reposo: {nombre: 'Escritorio', cpu: 16, gpu: 14, cajas: .55, cpuFan: 20, gpuFan: 0}
  };
  let carga = 'juego';

  // ── Rejilla: pared, pieza o aire ──────────────────────────────────────────────────────────────
  const solido = new Uint8Array(N), zona = new Uint8Array(N); // zona: 1 aletas del GameMax · 2 aletas de la GPU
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
  const EXCLUIR = new Set(['chassis', 'glassSide', 'glassFront', 'service', 'cooler', 'gpu', 'cablesTraseros', 'psu', 'wd', ...VENT.map(v => v.id)]);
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
  // Caras abiertas de cada celda: bit 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z.
  const caras = new Uint8Array(N), vecinos = new Uint8Array(N);
  let construido = false;
  function construir() {
    // Cámara principal: entre la bandeja de la placa (z −47) y el cristal; los ventiladores laterales
    // quedan en un nicho más profundo, delante de la bandeja escalonada (x > 28).
    for (let c = 0; c < N; c++) {
      const x = cx(c), z = cz(c);
      if (z > 131 || (z < -47 && x < 28)) solido[c] = 1;
    }
    for (const p of parts) if (!EXCLUIR.has(p.key)) voxelizar(p.group);
    // Radeon: placa y backplate arriba (con la ventana trasera por donde sale aire), carcasa abajo con
    // los tres agujeros de los ventiladores, borde lateral y nariz. En medio, las aletas.
    bloque(-157, 113, -31, 128, 119, 99, (x, y, z) => !(x > 61 && x < 117 && z > -10 && z < 78));
    bloque(-157, 70, -31, 128, 75, 99, (x, y, z) => ![-108, -15, 78].some(f => Math.hypot(x - f, z - 34) < 43));
    bloque(-157, 69, 93, 130, 85, 103);
    bloque(112, 70, -31, 118, 120, 99);
    zonaDe(-157, 75, -27, 112, 113, 93, 2);
    zonaDe(-57.5, 138, 1, .5, 262, 114, 1);
    // Solo cuenta el aire conectado con el centro de la cámara; los bolsillos cerrados quedan fuera.
    const visto = new Uint8Array(N), cola = new Int32Array(N);
    let a = 0, b = 0; const semilla = celda(0, 200, 70);
    visto[semilla] = 1; cola[b++] = semilla;
    while (a < b) {
      const c = cola[a++], i = c % NX, j = Math.floor(c / NX) % NY, k = Math.floor(c / SZ);
      for (const [ok, d] of [[i < NX - 1, SX], [i > 0, -SX], [j < NY - 1, SY], [j > 0, -SY], [k < NZ - 1, SZ], [k > 0, -SZ]]) {
        const v = c + d; if (ok && !solido[v] && !visto[v]) { visto[v] = 1; cola[b++] = v; }
      }
    }
    for (let c = 0; c < N; c++) if (!visto[c]) solido[c] = 1;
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
    construido = true;
  }

  // ── Fuentes, chorros y rendijas según la configuración ───────────────────────────────────────
  const S = new Float32Array(N), J = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  const rhs = new Float32Array(N), phi = new Float32Array(N), dueno = new Int8Array(N);
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N), pMuerte = new Float32Array(N);
  let fuentes = new Int32Array(0), acumulado = new Float32Array(0), resumen = null;
  const aCeldas = q => q * 1e9 / (H * H * H); // m³/s → celdas³/s
  const caudal = v => v.modo === 'apagado' ? 0 : v.cfm * CFM * FILTROS * CARGAS[carga].cajas;
  // Recorre las celdas de un cilindro (eje alineado con la rejilla) en la capa [s0, s1] desde su centro.
  function cilindro(f, s0, s1, fn, rMin = f.cubo, rMax = f.r) {
    const a = f.n[0] ? 0 : f.n[1] ? 1 : 2;
    const lo = [0, 1, 2].map(e => e === a ? f.c[e] + Math.min(s0 * f.n[a], s1 * f.n[a]) : f.c[e] - rMax);
    const hi = [0, 1, 2].map(e => e === a ? f.c[e] + Math.max(s0 * f.n[a], s1 * f.n[a]) : f.c[e] + rMax);
    const r = e => [Math.max(0, Math.floor((lo[e] - [X0, Y0, Z0][e]) / H)), Math.min([NX, NY, NZ][e] - 1, Math.floor((hi[e] - [X0, Y0, Z0][e]) / H))];
    const [i0, i1] = r(0), [j0, j1] = r(1), [k0, k1] = r(2);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = i + NX * (j + NY * k), p = [cx(c), cy(c), cz(c)];
      const s = (p[a] - f.c[a]) * f.n[a], rho = Math.hypot(...[0, 1, 2].filter(e => e !== a).map(e => p[e] - f.c[e]));
      if (s >= s0 && s <= s1 && rho >= rMin && rho <= rMax) fn(c, s, a);
    }
  }
  function chorro(f, q) {
    if (!q) return;
    const v0 = aCeldas(q) / (Math.PI * (f.r * f.r - f.cubo * f.cubo) / (H * H)); // celdas/s
    cilindro(f, 0, f.largo, (c, s, a) => {
      if (solido[c]) return;
      // La cara +a de la celda: el chorro la cruza si está abierta (o la de −a de la vecina, la misma cara).
      const cara = f.n[a] > 0 ? c : c - PASO[a];
      if (cara < 0 || !(caras[cara] & (1 << (2 * a)))) return;
      J[a][cara] += v0 * f.n[a] * (1 - s / f.largo * .85);
    }, f.cubo * .5);
  }
  function configurar() {
    S.fill(0); for (const j of J) j.fill(0); dueno.fill(-1);
    const cg = CARGAS[carga];
    let neto = 0;
    VENT.forEach((v, n) => {
      const q = caudal(v); v.q = q;
      const lista = [];
      cilindro(v, 0, H, c => { if (!solido[c]) lista.push(c); });
      if (!q || !lista.length) return;
      const sign = v.modo === 'entra' ? 1 : -1, porCelda = sign * aCeldas(q) / lista.length;
      for (const c of lista) { S[c] += porCelda; dueno[c] = n; }
      neto += sign * aCeldas(q);
      if (v.modo === 'entra') chorro(v, q);
    });
    INTERNOS.forEach(f => chorro(f, (f.id === 'cpu' ? cg.cpuFan : cg.gpuFan) * CFM));
    // Rendijas: la capa de aire junto al techo, el piso, la trasera y el nicho de los laterales, fuera
    // de los ventiladores. Allí se reparte lo que sobra (presión positiva) o lo que falta (negativa).
    const libre = c => !VENT.some(v => Math.hypot(...[0, 1, 2].map(e => e === (v.n[0] ? 0 : v.n[1] ? 1 : 2) ? 0 : [cx(c), cy(c), cz(c)][e] - v.c[e])) < v.r + 4);
    const rendijas = [];
    for (let c = 0; c < N; c++) {
      if (solido[c]) continue;
      const i = c % NX, j = Math.floor(c / NX) % NY, k = Math.floor(c / SZ);
      if ((j === 0 || j === NY - 1 || i === 0 || k === 0) && libre(c)) rendijas.push(c);
    }
    if (rendijas.length && Math.abs(neto) > 1e-6) for (const c of rendijas) { S[c] -= neto / rendijas.length; dueno[c] = VENT.length; }
    // Lado derecho de la ecuación: fuentes menos la divergencia de los chorros.
    for (let c = 0; c < N; c++) {
      if (solido[c]) { rhs[c] = 0; continue; }
      let div = 0;
      for (let a = 0; a < 3; a++) { div += J[a][c]; if (c - PASO[a] >= 0) div -= J[a][c - PASO[a]]; }
      rhs[c] = S[c] - div;
    }
    const entra = VENT.filter(v => v.modo === 'entra').reduce((s, v) => s + v.q, 0) / CFM;
    const sale = VENT.filter(v => v.modo === 'sale').reduce((s, v) => s + v.q, 0) / CFM;
    resumen = {entra, sale, rendijas: neto / aCeldas(CFM)};
    iteraciones = 0; objetivo = construido && hayFlujo() ? (yaResuelto ? 220 : 420) : 0; yaResuelto = true;
  }
  const hayFlujo = () => S.some(s => s !== 0) || J.some(j => j.some(v => v !== 0));

  // ── Solver: SOR rojo-negro, repartido en varios cuadros para no congelar la página ────────────
  const W = 1.9;
  let iteraciones = 0, objetivo = 0, yaResuelto = false;
  function iterar(n) {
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
    iteraciones += n;
  }
  // Velocidad en el centro de cada celda (mm/s), promedio de los flujos de sus dos caras.
  const flujo = (c, a) => (caras[c] & (1 << (2 * a))) ? J[a][c] + phi[c + PASO[a]] - phi[c] : 0;
  function velocidades() {
    const ent = new Float32Array(N);
    for (let c = 0; c < N; c++) {
      if (solido[c]) { vx[c] = vy[c] = vz[c] = 0; continue; }
      const fx = flujo(c, 0), fy = flujo(c, 1), fz = flujo(c, 2);
      const gx = c - SX >= 0 ? flujo(c - SX, 0) : 0, gy = c - SY >= 0 ? flujo(c - SY, 1) : 0, gz = c - SZ >= 0 ? flujo(c - SZ, 2) : 0;
      vx[c] = (fx + gx) * H / 2; vy[c] = (fy + gy) * H / 2; vz[c] = (fz + gz) * H / 2;
      ent[c] = Math.max(0, gx) + Math.max(0, -fx) + Math.max(0, gy) + Math.max(0, -fy) + Math.max(0, gz) + Math.max(0, -fz);
    }
    // Dónde nace y dónde muere cada partícula: nacen donde entra aire (en proporción al caudal) y las
    // de una celda que aspira desaparecen con la probabilidad de lo que esa celda se lleva.
    const lista = [];
    for (let c = 0; c < N; c++) {
      pMuerte[c] = S[c] < 0 ? Math.min(1, -S[c] / Math.max(1e-6, ent[c])) : 0;
      if (S[c] > 0) lista.push(c);
    }
    fuentes = Int32Array.from(lista); acumulado = new Float32Array(lista.length);
    let t = 0; lista.forEach((c, i) => { t += S[c]; acumulado[i] = t; });
  }

  // ── Partículas ────────────────────────────────────────────────────────────────────────────────
  const HIST = new Float32Array(NP * TR * 3); let cab = 0, reloj = 0; // estelas: anillo con las últimas posiciones
  const P = new Float32Array(NP * 3), TP = new Float32Array(NP), EDAD = new Float32Array(NP), QUIETA = new Float32Array(NP);
  const CALOR = [
    {zona: [-57.5, 138, 1, .5, 262, 114], w: () => CARGAS[carga].cpu},  // aletas del GameMax
    {zona: [-157, 75, -27, 112, 113, 93], w: () => CARGAS[carga].gpu}    // aletas de la Radeon
  ].map(z => ({...z, vol: (z.zona[3] - z.zona[0]) * (z.zona[4] - z.zona[1]) * (z.zona[5] - z.zona[2]) * 1e-9}));
  const salidas = new Float32Array(VENT.length + 1), conteo = new Float32Array(VENT.length + 1);
  const muestra = [0, 0, 0];
  function velocidad(x, y, z, out) {
    let gx = (x - X0) / H - .5, gy = (y - Y0) / H - .5, gz = (z - Z0) / H - .5;
    gx = Math.min(NX - 1.001, Math.max(0, gx)); gy = Math.min(NY - 1.001, Math.max(0, gy)); gz = Math.min(NZ - 1.001, Math.max(0, gz));
    const i = gx | 0, j = gy | 0, k = gz | 0, fx = gx - i, fy = gy - j, fz = gz - k;
    const c = i + NX * (j + NY * k);
    let ox = 0, oy = 0, oz = 0;
    for (let d = 0; d < 8; d++) {
      const di = d & 1, dj = d >> 1 & 1, dk = d >> 2 & 1;
      const w = (di ? fx : 1 - fx) * (dj ? fy : 1 - fy) * (dk ? fz : 1 - fz), e = c + di * SX + dj * SY + dk * SZ;
      ox += w * vx[e]; oy += w * vy[e]; oz += w * vz[e];
    }
    out[0] = ox; out[1] = oy; out[2] = oz; return out;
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
    TP[p] = alAzar ? 1 : 0; EDAD[p] = alAzar ? 1 : 0; QUIETA[p] = 0;
    for (let h = 0; h < TR; h++) HIST.set(P.subarray(p * 3, p * 3 + 3), (p * TR + h) * 3);
  }
  // Promedio móvil (corregido al comienzo) de la temperatura del aire que sale por cada lugar.
  function registrar(d, t) { salidas[d] = salidas[d] * .99 + t * .01; conteo[d] = conteo[d] * .99 + .01; }
  function avanzar(dts) {
    const k1 = [0, 0, 0], k2 = [0, 0, 0];
    for (let p = 0; p < NP; p++) {
      const o = p * 3; let x = P[o], y = P[o + 1], z = P[o + 2];
      velocidad(x, y, z, k1);
      velocidad(x + k1[0] * dts * .5, y + k1[1] * dts * .5, z + k1[2] * dts * .5, k2);
      x += k2[0] * dts; y += k2[1] * dts; z += k2[2] * dts;
      P[o] = x; P[o + 1] = y; P[o + 2] = z; EDAD[p] += dts;
      const rapidez = Math.hypot(k2[0], k2[1], k2[2]);
      QUIETA[p] = rapidez < 25 ? QUIETA[p] + dts : 0;
      for (const h of CALOR) {
        const zn = h.zona;
        if (x > zn[0] && x < zn[3] && y > zn[1] && y < zn[4] && z > zn[2] && z < zn[5]) TP[p] += h.w() / (RHOCP * h.vol) * dts;
      }
      const c = celda(x, y, z);
      // Si cruzó la pared por un ventilador o una rendija, cuenta como aire que sale por ahí.
      const fuera = c < 0 ? celda(Math.min(X1 - 1, Math.max(X0 + 1, x)), Math.min(Y1 - 1, Math.max(Y0 + 1, y)), Math.min(Z0 + NZ * H - 1, Math.max(Z0 + 1, z))) : -1;
      if (fuera >= 0 && dueno[fuera] >= 0 && S[fuera] < 0) { registrar(dueno[fuera], TP[p]); nacer(p); continue; }
      if (c < 0 || solido[c] || QUIETA[p] > .25 || EDAD[p] > 6) { nacer(p); continue; }
      if (pMuerte[c] > 0 && Math.random() < pMuerte[c] * Math.min(1, rapidez * dts / H * 2)) {
        if (dueno[c] >= 0) registrar(dueno[c], TP[p]);
        nacer(p);
      }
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
  function tono(dT, out, o, k) {
    const u = Math.min(1, Math.max(0, dT / ESCALA_T));
    let a = PALETA[0], b = PALETA[1];
    for (let i = 1; i < PALETA.length; i++) { b = PALETA[i]; if (u <= b[0]) break; a = b; }
    const f = b[0] > a[0] ? (u - a[0]) / (b[0] - a[0]) : 0;
    out[o] = (a[1] + (b[1] - a[1]) * f) * k; out[o + 1] = (a[2] + (b[2] - a[2]) * f) * k; out[o + 2] = (a[3] + (b[3] - a[3]) * f) * k;
  }
  function guardarEstela(dt) {
    reloj += dt; if (reloj < 1 / 30) return;
    reloj = 0; cab = (cab + 1) % TR;
    for (let p = 0; p < NP; p++) HIST.set(P.subarray(p * 3, p * 3 + 3), (p * TR + cab) * 3);
  }
  const col = [0, 0, 0];
  function pintar() {
    for (let p = 0; p < NP; p++) {
      const o = p * 3, k = Math.min(1, EDAD[p] / .05);
      tono(TP[p], col, 0, 1);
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

  // ── Estado ────────────────────────────────────────────────────────────────────────────────────
  let activo = false, mezcla = 0, avisoT = 0;
  function estadisticas() {
    const exhaust = VENT.map((v, i) => ({id: v.id, nombre: v.nombre, modo: v.modo, cfm: v.q / CFM, dT: v.modo === 'sale' && conteo[i] > .1 ? salidas[i] / conteo[i] : null}));
    const cg = CARGAS[carga], potencia = cg.cpu + cg.gpu;
    const total = Math.max(resumen.entra, resumen.sale) * CFM;
    return {...resumen, carga, cargaNombre: cg.nombre, potencia, calculando: iteraciones < objetivo,
      progreso: objetivo ? Math.min(1, iteraciones / objetivo) : 1, ventiladores: exhaust,
      rendijasDT: conteo[VENT.length] > .1 ? salidas[VENT.length] / conteo[VENT.length] : null,
      dTteorico: total > 0 ? potencia / (RHOCP * total) : null};
  }
  function avisar() { if (alCambio) alCambio(estadisticas()); }
  function reiniciarParticulas() {
    for (let p = 0; p < NP; p++) nacer(p, true);
    salidas.fill(0); conteo.fill(0);
  }
  function resolver(presupuesto) {
    if (iteraciones >= objetivo) return false;
    const t0 = performance.now();
    while (iteraciones < objetivo && performance.now() - t0 < presupuesto) iterar(4);
    velocidades();
    return true;
  }

  return {
    get activo() { return activo; },
    get ventiladores() { return VENT.map(v => ({id: v.id, nombre: v.nombre, modo: v.modo})); },
    get carga() { return carga; },
    get estadisticas() { return resumen ? estadisticas() : null; },
    set(v) {
      activo = !!v;
      if (activo && !construido) { construir(); configurar(); }
      if (activo) { grupo.visible = true; reiniciarParticulas(); resolver(60); avisar(); }
    },
    setModo(id, modo) {
      const v = VENT.find(f => f.id === id); if (!v || !['entra', 'sale', 'apagado'].includes(modo)) return;
      v.modo = modo; salidas.fill(0); conteo.fill(0); if (construido) configurar(); avisar();
    },
    setCarga(c) {
      if (!CARGAS[c] || c === carga) return;
      // El aire que ya está adentro se recalienta (o se enfría) en proporción a la nueva potencia.
      const k = (CARGAS[c].cpu + CARGAS[c].gpu) / (CARGAS[carga].cpu + CARGAS[carga].gpu);
      for (let p = 0; p < NP; p++) TP[p] *= k;
      carga = c; salidas.fill(0); conteo.fill(0); if (construido) configurar(); avisar();
    },
    // Devuelve true mientras haya algo que animar.
    paso(dt) {
      const meta = activo ? 1 : 0;
      if (!activo && !mezcla) return false;
      mezcla = meta > mezcla ? Math.min(1, mezcla + dt / .5) : Math.max(0, mezcla - dt / .35);
      matLin.opacity = matPto.opacity = mezcla;
      if (!mezcla) { grupo.visible = false; return false; }
      const calculando = resolver(20);
      const dts = dt * LENTO;
      avanzar(dts / 2); avanzar(dts / 2); guardarEstela(dt);
      pintar();
      avisoT += dt; if (avisoT > .5 || calculando) { avisoT = 0; avisar(); }
      return true;
    },
    // Para depurar: el campo y las partículas.
    _debug: {solido, phi, vx, vy, vz, S, P, TP, celda, iterar, velocidades, get iteraciones() { return iteraciones; }}
  };
}
