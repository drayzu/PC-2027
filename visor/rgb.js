// Modo RGB: atenúa el estudio y anima un arcoíris en el GameMax y los siete ventiladores del gabinete.
// Derrama su color sobre las piezas cercanas con luces puntuales y hace girar los rotores. El halo lo pinta imagen.js.
// view.js lo crea con lo que devuelve buildEbox (rgb) y le avisa en cada cuadro.
function crearModoRgb(T, {scene, rgb, parts, copias, estudio, quieto, aplicarBrillo, giraOtro = () => false}) {
  const K_ARGB = 2.1, K_ASPAS = .42, K_GAMMA = 2.35;     // brillo del marco, las aspas opalinas y el aro GameMax
  const I_ARGB = 5.2e4, I_GAMMA = 3.4e4;                 // candelas en mm: lo que alcanza a la GPU y la RAM
  const HALO = .5, GIRO = 8.5, GIRO_GABINETE = 50;       // halo y velocidades visuales de los rotores
  const fasesTiras = [0, .5, .09, .59];                // dos tiras frontales y dos laterales
  const mezclar = (a, b, k) => a + (b - a) * k, suave = k => k * k * (3 - 2 * k);
  const parteDe = m => parts.find(p => p.mats.includes(m));
  const afectadas = new Set();
  const registro = c => { const p = parteDe(c); if (p) afectadas.add(p); return {material: c, base: c.userData.base, orig: c.userData.base.emissive.clone()}; };

  const fans = rgb.ventiladores.map((v, i) => {
    const todos = v.mats.map(m => copias.get(m) || []);
    const parte = todos[0][0] && parteDe(todos[0][0]);
    // Solo las copias de esta pieza: los dos ventiladores de acrílico comparten el material del marco y las aspas.
    const clones = parte ? todos.map(l => l.filter(c => parte.mats.includes(c))) : todos;
    const aspasOriginales = v.aspas || (v.tipo === 'argb' ? rgb.aspas : null);
    const aspas = aspasOriginales && parte ? (copias.get(aspasOriginales) || []).filter(c => parte.mats.includes(c)) : [];
    let barrido = null;
    if (v.barrido && parte) {
      const mat = (copias.get(v.barrido) || []).find(c => parte.mats.includes(c));
      parte.group.traverse(o => { if (o.isMesh && o.material === mat) barrido = {objeto: o, mat}; });
    }
    const luz = new T.PointLight(0xffffff, 0, 0, 2);
    const distancia = {gamma: 46, acrilico: 30}[v.tipo] ?? 72;
    luz.position.copy(v.centro).addScaledVector(v.normal, distancia);
    const fichasAspas = aspas.map(c => ({...registro(c), color: c.color.clone()}));
    const desfase = v.tipo === 'gamma' ? .94 : i * .19;
    return {tipo: v.tipo, apagado: !!v.apagado, desfase, segmentos: clones.map(l => l.map(registro)), aspas: fichasAspas, parte, barrido, luz, retardo: 0};
  });
  // La película empieza por la corona del GameMax y enciende el logotipo con el último ventilador.
  const logoGpu = (copias.get(rgb.logotipoGpu) || []).map(registro);
  // Los ventiladores sin luz van al final y no cuentan como un encendido más en la película.
  const secuencia = [...fans].sort((a, b) => (a.apagado - b.apagado) || (b.tipo === 'gamma') - (a.tipo === 'gamma'));
  const encendidos = secuencia.filter(f => !f.apagado);
  secuencia.forEach((f, i) => { f.orden = Math.min(i, encendidos.length - 1); });
  const ultimoVentilador = encendidos[encendidos.length - 1];
  let escalon = null, ultimoRetardo = 0, rampa = .45, subida = .9; // escalon: segundos desde el encendido; null = todos a la vez
  let golpe = 0, retardoLogo = 0; // golpe: destello extra con que prende cada uno
  // tiempos: lista en el mismo orden, o segundos por pieza ({cooler: 0, lado0: 2, gpu: 5}); si no, base + orden · paso.
  function escalonar({base = .35, paso = .38, rampa: r = .45, tiempos = null, golpe: g = 0} = {}) {
    for (const f of fans) f.retardo = tiempos && !Array.isArray(tiempos) ? tiempos[f.parte && f.parte.key] ?? 0 : tiempos ? tiempos[Math.min(f.orden, tiempos.length - 1)] : base + f.orden * paso;
    retardoLogo = tiempos && tiempos.gpu !== undefined ? tiempos.gpu : ultimoVentilador ? ultimoVentilador.retardo : 0;
    ultimoRetardo = Math.max(retardoLogo, ...fans.map(f => f.retardo)); rampa = r; golpe = g;
  }
  escalonar();
  const nivel = r => escalon === null ? 1 : suave(Math.min(1, Math.max(0, (escalon - r) / rampa)));
  const destello = r => escalon === null || escalon < r ? 1 : 1 + golpe * Math.exp(-(escalon - r) / .16);
  const luces = estudio.map(l => ({l, i: l.intensity}));
  const entornos = [];
  for (const p of parts) for (const m of p.mats) if (m.envMapIntensity !== undefined) entornos.push({m, e: m.envMapIntensity});

  // ── Estado ─────────────────────────────────────────────────────────────────────────────────────
  let meta = 0, mezcla = 0, t = 0, lucesPuestas = false;
  // penumbra: oscuridad extra del estudio (0 = normal, 1 = negro) · brillo: multiplica los LED y su halo.
  // Los usa el modo película; fuera de ella quedan en 0 y 1.
  let penumbra = 0, brillo = 1;
  const col = new T.Color(), tinteAspa = new T.Color();
  const tono = (color, fase) => color.setHSL(fase - Math.floor(fase), .94, .51);
  function iluminar(lista, fase, potencia, k) {
    if (lista[0]?.material.userData.faseLed) col.setScalar(potencia * brillo);
    else tono(col, fase).multiplyScalar(potencia * brillo);
    for (const r of lista) {
      const uniforme = r.material.userData.faseLed;
      if (uniforme) uniforme.value = fase;
      r.base.emissive.copy(r.orig).lerp(col,k);
    }
  }
  function aplicarEstudio() {
    const k = suave(mezcla);
    for (const {l, i} of luces) l.intensity = i * mezclar(1, .17, k) * (1 - penumbra);
    for (const {m, e} of entornos) m.envMapIntensity = e * mezclar(1, .36, k) * (1 - penumbra * .94);
    // Las luces puntuales entran la primera vez: así el modo estudio no paga su costo hasta que se usa.
    if (mezcla > 0) ponerLuces();
  }
  function ponerLuces() { if (!lucesPuestas) { lucesPuestas = true; for (const f of fans) scene.add(f.luz); } }
  function dibujarBarrido(f, nivelLed, fase) {
    const {objeto, mat} = f.barrido;
    const k = quieto.matches || objeto.material !== mat ? 0 : suave(Math.max(0, (nivelLed - .18) / .82));
    const alfa = f.parte.alpha;
    const aspas = f.aspas[0];
    for (const r of f.aspas) r.material.opacity = r.base.opacity * alfa * (1 - .80 * k);
    objeto.visible = alfa * k > .003;
    mat.opacity = alfa * k;
    objeto.rotation.z = -objeto.parent.rotation.z;
    mat.userData.faseLed.value = fase;
    const {r,g,b} = aspas.base.emissive;
    // Sin LED propios, la estela de las aspas apenas recoge el color que llega de los vecinos.
    mat.userData.base.emissive.setScalar(Math.max(r,g,b) * (f.apagado ? .15 : 1));
  }
  function colorear() {
    const kTodos = suave(mezcla), brilloBase = brillo;
    for (const f of fans) {
      const k = kTodos * nivel(f.retardo); brillo = brilloBase * destello(f.retardo);
      const fase = (t * .10 + f.desfase) % 1;
      if (f.tipo === 'g20a') {
        for (const [i, offset] of fasesTiras.entries()) iluminar(f.segmentos[i], fase + offset, K_ARGB * .82, k);
        iluminar(f.segmentos[4], fase, 1.65, k);
        tono(tinteAspa, fase + .18);
        col.copy(tinteAspa).multiplyScalar(.50 * brillo);
        for (const r of f.aspas) {
          r.base.emissive.copy(r.orig).lerp(col, k);
          r.material.color.copy(r.color).lerp(tinteAspa, k * .9).multiplyScalar(1 - .72 * k); // su propia luz, a 72 mm, no debe lavarlas
        }
        tono(f.luz.color, fase + .12);
        f.luz.intensity = I_ARGB * .57 * k * brillo;
      } else if (f.tipo === 'acrilico' && f.apagado) {
        // LED cortados: las esquinas quedan apagadas; marco y aspas recogen un tinte suave de los vecinos.
        for (let i = 0; i < 8; i++) iluminar(f.segmentos[i], fase, 0, k);
        iluminar(f.segmentos[8], fase + .12, .025, k);
        iluminar(f.segmentos[9], fase + .18, .04, k);
        f.luz.intensity = 0;
      } else if (f.tipo === 'acrilico') {
        for (let i = 0; i < 4; i++) {
          const faseEsquina = fase + i / 4;
          iluminar(f.segmentos[i], faseEsquina, 3.15, k);
          iluminar(f.segmentos[i + 4], faseEsquina, .66, k);
        }
        iluminar(f.segmentos[8], fase + .12, .08, k);
        iluminar(f.segmentos[9], fase + .18, .34, k);
        tono(f.luz.color, fase + .13);
        f.luz.intensity = I_GAMMA * .72 * k * brillo;
      } else if (f.tipo === 'gamma') {
        iluminar(f.segmentos[0], fase + .06, K_GAMMA, k);
        tono(f.luz.color, fase + .26);
        f.luz.intensity = I_GAMMA * .24 * k * brillo;
      } else if (f.tipo === 'argb') {
        // Los cuatro tramos del aro van en un degradado corto que avanza; las aspas toman el tono del centro.
        const h0 = t * .06 + f.desfase;
        f.segmentos.forEach((lista, j) => {
          col.setHSL((h0 + j * .07) % 1, 1, .5).multiplyScalar(K_ARGB * brillo);
          for (const r of lista) r.base.emissive.copy(r.orig).lerp(col, k);
        });
        col.setHSL((h0 + .1) % 1, 1, .5); f.luz.color.copy(col);
        col.multiplyScalar(K_ASPAS * brillo);
        for (const r of f.aspas) r.base.emissive.copy(r.orig).lerp(col, k);
        f.luz.intensity = I_ARGB * k * brillo;
      }
      if (f.barrido) dibujarBarrido(f, k, fase);
    }
    brillo = brilloBase * destello(retardoLogo);
    if (logoGpu.length) iluminar(logoGpu, t * .10 + .63, 1.27, kTodos * nivel(retardoLogo));
    brillo = brilloBase;
    for (const p of afectadas) aplicarBrillo(p);
  }
  function paso(dt, transcurrido) {
    const cambio = mezcla !== meta;
    if (cambio) {
      mezcla = quieto.matches ? meta : meta > mezcla ? Math.min(meta, mezcla + transcurrido / subida) : Math.max(meta, mezcla - transcurrido / .6);
      aplicarEstudio();
    }
    if (mezcla <= 0 && !cambio) return false;
    if (escalon !== null) { escalon += transcurrido; if (escalon > ultimoRetardo + rampa + (golpe ? 1 : .2)) escalon = null; }
    const anima = mezcla > 0 && !quieto.matches;
    if (anima) {
      t += transcurrido;
      const v = dt * suave(mezcla);
      if (!giraOtro()) for (const r of rgb.rotores) { // con el flujo de aire, las aspas siguen su simulación
        const velocidad = r.userData.sopladorGabinete ? GIRO_GABINETE : GIRO;
        r.rotation.z -= v * velocidad * r.userData.giro;
      }
    }
    colorear();
    return anima || mezcla !== meta;
  }

  return {
    get activo() { return meta === 1; },
    // escalonado: true, o {base, paso, rampa, subida, tiempos} en segundos (subida: lo que tarda en apagarse el estudio).
    set(v, escalonado) {
      meta = v ? 1 : 0; const o = escalonado && typeof escalonado === 'object' ? escalonado : {};
      subida = o.subida || .9; escalonar(o);
      escalon = v && escalonado && !quieto.matches ? 0 : null;
    },
    // Momento (en segundos desde el encendido escalonado) en que se prende cada ventilador, en orden.
    get retardos() { return fans.map(f => f.retardo).sort((a, b) => a - b); },
    // La película lleva el encendido con su propio reloj.
    set escalon(s) { if (escalon !== null) escalon = s; },
    get penumbra() { return penumbra; },
    set penumbra(v) { if (v !== penumbra) { penumbra = v; aplicarEstudio(); } },
    get brillo() { return brillo; },
    set brillo(v) { brillo = v; },
    // Suma ya las luces de los ventiladores (apagadas), para que los shaders no se recompilen a mitad de algo.
    prepararLuces: ponerLuces,
    // Cuánto halo suman los LED al revelar la imagen (imagen.js).
    get halo() { return HALO * suave(mezcla) * brillo; },
    get nivel() { return suave(mezcla) * Math.min(1, brillo); },
    paso
  };
}
