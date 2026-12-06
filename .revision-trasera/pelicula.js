// Modo película: el PC se arma pieza por pieza con cámara de cine, rótulos y sonido, se enciende con el
// modo RGB y termina con una vuelta lenta y una dedicatoria. Corre sola; Espacio la pausa.
// crearPelicula (motor: piezas y cámara en función del tiempo) vive dentro de view.js;
// montarPelicula (capa de cine, rótulos, teclado y sonido) la monta ui.js.

// Textos de la portada y del cierre: cámbialos a gusto.
const PELICULA = {
  titulo: 'PC 2027',
  sobretitulo: 'Un PC armado pieza por pieza',
  bajada: 'Ryzen 5 5600X · Radeon RX 9070 GRE · 32 GB DDR4',
  dedicatoria: 'Armado por Diego · diciembre 2026'
};

function crearPelicula(T, {parts, byKey, cam, encuadre, aplicarAlfa, modoRgb, renderer, quieto, emitir, alEstado}) {
  // a: giro de la cámara (0 = lado del cristal, π/2 = frente, ±π = segunda cámara) · b: elevación ·
  // z: acercamiento sobre el encuadre de `ver` · desde: de dónde llega cada pieza, en mm.
  const LADO = [0, 0, 1], ATRAS = [0, 0, -1];
  const PASOS = [
    {keys: ['chassis'], titulo: 'ESGaming EBOX270-D1', detalle: 'Gabinete de doble cámara · cristal templado', a: .74, b: .24, z: .9},
    {keys: ['board'], titulo: 'ASUS PRIME B550M-A', detalle: 'Placa madre micro-ATX con Wi-Fi', a: .42, b: .16, z: .95, desde: LADO, dist: 300},
    {keys: ['cpu'], titulo: 'AMD Ryzen 5 5600X', detalle: 'Procesador de 6 núcleos y 12 hilos · hasta 4,6 GHz', a: .55, b: .3, z: .42, desde: LADO, dist: 170},
    {keys: ['patriot', 'hyper1', 'hyper2'], titulo: '32 GB de memoria DDR4', detalle: 'Patriot Signature 16 GB · 2 × Kingston HyperX 8 GB', a: .95, b: .3, z: .72, desde: LADO, dist: 170},
    {keys: ['nvme'], titulo: 'Kioxia BG6 · 512 GB', detalle: 'SSD M.2 NVMe para el sistema', a: .3, b: .42, z: .42, desde: LADO, dist: 150},
    {keys: ['cooler'], titulo: 'GameMax Gamma 500', detalle: 'Disipador de torre · cinco heatpipes de cobre', a: 1.02, b: .26, z: .82, desde: LADO, dist: 260},
    {keys: ['psu'], ver: ['psu', 'wd', 'bx', 'mx'], titulo: 'Xilence Performance X+', detalle: 'Fuente de poder de 750 W', a: -2.5, b: .22, z: .92, desde: ATRAS, dist: 280},
    {keys: ['wd', 'bx', 'mx'], ver: ['psu', 'wd', 'bx', 'mx'], titulo: 'Almacenamiento', detalle: 'WD Blue 1 TB · Crucial BX500 1 TB · Crucial MX100 256 GB', a: -2.85, b: .14, z: .95, desde: ATRAS, dist: 220},
    {keys: ['gpu'], titulo: 'Radeon RX 9070 GRE', detalle: 'Gigabyte Gaming OC · 12 GB GDDR6', a: .3, b: -.1, z: .7, desde: LADO, dist: 320},
    {keys: ['ladoInf', 'ladoSup', 'trasero', 'suelo0', 'suelo1', 'techo0', 'techo1'], ver: ['chassis'], titulo: '7 ventiladores ARGB', detalle: '3 ESGaming · 4 CYCOM', a: .62, b: .2, z: .92, dur: 5.6, escalon: .32,
      desde: {ladoInf: ATRAS, ladoSup: ATRAS, trasero: [-1, 0, 0], suelo0: LADO, suelo1: LADO, techo0: LADO, techo1: LADO}, dist: 260},
    {keys: ['loom', 'cablesTraseros'], ver: ['chassis'], titulo: 'Cableado', detalle: 'Corriente y datos para cada pieza', a: .95, b: .14, z: .9, desde: [0, 1, 0], dist: 45, vuelo: 2.2},
    {keys: ['glassSide', 'glassFront', 'service'], ver: ['chassis'], titulo: 'Cristales templados', detalle: 'Se cierra el gabinete', a: .74, b: .237, z: .86,
      desde: {glassSide: LADO, glassFront: [1, 0, 0], service: ATRAS}, dist: 330}
  ];
  const DUR = 4.4, TITULO = 5.4, VUELO = 1.5;
  const limitar = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const suave = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const rebote = k => { const c = 1.05, d = k - 1; return 1 + (c + 1) * d * d * d + c * d * d; }; // llega con un pequeño "clac"
  const cercano = (desde, hacia) => desde + Math.atan2(Math.sin(hacia - desde), Math.cos(hacia - desde));

  // ── Guion: tomas de cámara, vuelos de las piezas y eventos para la capa de cine ──────────────────
  const tomas = [], vuelos = new Map(), eventos = [];
  const toma = (T0, ver, a, b, z, giro = .025, tr = 1.5, acerca = .012) => {
    const e = encuadre(ver.filter(k => byKey.has(k)), a, b); if (!e) return;
    tomas.push({T: T0, t: e.t, a, b, f: e.f, w: e.w, z, giro, tr, acerca});
  };
  const ev = (t, tipo, extra) => eventos.push({t, tipo, ...extra});

  toma(0, ['chassis'], .12, .42, .72, .06, 0);
  vuelos.set('chassis', {inicio: .5, dur: 2.4, off: null});
  ev(.25, 'aclarar'); ev(.7, 'titulo', {mostrar: true}); ev(TITULO - .7, 'titulo', {mostrar: false});
  let t0 = TITULO; const total = PASOS.length;
  PASOS.forEach((p, i) => {
    const keys = p.keys.filter(k => byKey.has(k)), dur = p.dur || DUR;
    toma(t0, p.ver || keys, p.a, p.b, p.z, i % 2 ? -.028 : .028);
    ev(t0 + .55, 'rotulo', {mostrar: true, n: i + 1, total, titulo: p.titulo, detalle: p.detalle});
    ev(t0 + dur - .45, 'rotulo', {mostrar: false});
    keys.forEach((k, j) => {
      if (vuelos.has(k)) return;
      const inicio = t0 + .85 + j * (p.escalon ?? .3), d = p.vuelo || VUELO;
      const dir = Array.isArray(p.desde) ? p.desde : p.desde && p.desde[k];
      const off = dir && !quieto.matches ? new T.Vector3(...dir).normalize().multiplyScalar(p.dist || 250) : null;
      vuelos.set(k, {inicio, dur: d, off});
      if (off && p.dist > 100) ev(inicio, 'vuelo');
      ev(inicio + d * .62, 'encaje', {suave: !off || p.dist <= 100});
    });
    t0 += dur;
  });
  // Encendido: se apaga el estudio, se prende la corona verde y después cada ventilador.
  const ENC = t0, retardos = modoRgb ? modoRgb.retardos : [];
  toma(ENC, ['chassis'], .6, .17, .95, .035, 1.8, .006);
  ev(ENC + .7, 'boton'); ev(ENC + .9, 'encender');
  retardos.forEach((r, i) => ev(ENC + .9 + r + .1, 'led', {i}));
  const ORBITA = ENC + 1.2 + (retardos.length ? retardos[retardos.length - 1] : 0) + 1.6;
  ev(ORBITA - .6, 'rotulo', {mostrar: true, n: 0, total, titulo: 'Encendido', detalle: 'Listo para jugar'});
  ev(ORBITA + 3.4, 'rotulo', {mostrar: false});
  toma(ORBITA, ['chassis'], .6 + .035 * (ORBITA - ENC), .17, .95, .42, 2.4, 0);
  const FINAL = ORBITA + 11, FIN = FINAL + 7;
  ev(FINAL, 'final'); ev(FIN - 1.4, 'negro'); ev(FIN, 'fin');
  eventos.sort((x, y) => x.t - y.t);

  // ── Estado en el tiempo t ────────────────────────────────────────────────────────────────────────
  const pose = (s, local) => ({t: s.t, a: s.a + s.giro * local, b: s.b, f: s.f, w: s.w, z: s.z * (1 + s.acerca * Math.max(0, local))});
  function camara(t) {
    let i = tomas.length - 1; while (i > 0 && tomas[i].T > t) i--;
    const s = tomas[i], local = t - s.T, P = pose(s, local);
    if (i > 0 && local < s.tr) {
      const prev = tomas[i - 1], Q = pose(prev, t - prev.T), k = local / s.tr, e = suave(k);
      const a = cercano(Q.a, P.a), arco = Math.min(.22, Math.abs(a - Q.a) * .05 + Q.t.distanceTo(P.t) / 2600);
      cam.t.lerpVectors(Q.t, P.t, e); cam.a = Q.a + (a - Q.a) * e; cam.b = Q.b + (P.b - Q.b) * e;
      cam.f = Q.f + (P.f - Q.f) * e; cam.w = Q.w + (P.w - Q.w) * e;
      cam.z = (Q.z + (P.z - Q.z) * e) * (1 - arco * Math.sin(Math.PI * k));
    } else { cam.t.copy(P.t); cam.a = P.a; cam.b = P.b; cam.f = P.f; cam.w = P.w; cam.z = P.z; }
  }
  const bases = new Map();
  function piezas(t) {
    let mueve = false;
    for (const p of parts) {
      const v = vuelos.get(p.key);
      const k = v ? limitar((t - v.inicio) / v.dur, 0, 1) : 1;
      const alfa = v ? limitar(k / .35, 0, 1) : 1;
      if (alfa !== p.alpha) { p.alpha = p.goal = alfa; aplicarAlfa(p); mueve = true; }
      const base = bases.get(p.key), pos = p.group.position;
      if (v && v.off && k < 1) { pos.copy(base).addScaledVector(v.off, 1 - rebote(k)); mueve = true; }
      else if (!pos.equals(base)) { pos.copy(base); mueve = true; }
    }
    if (mueve) renderer.shadowMap.needsUpdate = true;
  }

  let t = 0, activa = false, pausada = false;
  return {
    get activa() { return activa; },
    get pausada() { return pausada; },
    set pausada(v) { pausada = !!v; },
    get progreso() { return limitar(t / FIN, 0, 1); },
    iniciar() {
      bases.clear(); for (const p of parts) bases.set(p.key, p.group.position.clone());
      t = -.7; activa = true; pausada = false;
    },
    // Deja cada pieza en su sitio; view.js recalcula después la visibilidad normal.
    detener() {
      if (!activa) return; activa = false;
      for (const p of parts) { const b = bases.get(p.key); if (b) p.group.position.copy(b); }
      renderer.shadowMap.needsUpdate = true;
    },
    paso(dt) {
      if (!activa) return false;
      if (pausada) return false;
      const antes = t; t += dt;
      if (t >= 0) { camara(t); piezas(t); }
      for (const e of eventos) {
        if (e.t <= antes) continue; if (e.t > t) break;
        if (e.tipo === 'encender' && modoRgb) { modoRgb.set(true, true); alEstado(); }
        emitir(e);
        if (!activa) return false; // 'fin' cierra la película
      }
      return true;
    }
  };
}

// ── Capa de cine: franjas, rótulos, pausa, teclado y sonido ─────────────────────────────────────────
function montarPelicula(viewer, app, h) {
  const capa = document.createElement('div');
  capa.className = 'pelicula'; capa.hidden = true;
  capa.innerHTML = `
    <div class="pelicula-barra arriba"></div>
    <div class="pelicula-barra abajo"><div class="pelicula-progreso"><i></i></div></div>
    <div class="pelicula-titulo"><p class="pt-sobre"></p><h2></h2><p class="pt-bajada"></p></div>
    <div class="pelicula-rotulo" aria-live="polite"><span class="pr-num"></span><h3></h3><p></p></div>
    <div class="pelicula-final"><h2></h2><p class="pf-dedicatoria"></p></div>
    <div class="pelicula-pausa" aria-hidden="true"><i></i><i></i><span>Pausa</span></div>
    <div class="pelicula-ayuda"><kbd>Espacio</kbd> pausa <span>·</span> <kbd>M</kbd> sonido <span>·</span> <kbd>Esc</kbd> salir</div>
    <div class="pelicula-negro"></div>`;
  app.append(capa);
  const $ = s => capa.querySelector(s);
  $('.pt-sobre').textContent = PELICULA.sobretitulo; $('.pelicula-titulo h2').textContent = PELICULA.titulo;
  $('.pt-bajada').textContent = PELICULA.bajada;
  $('.pelicula-final h2').textContent = PELICULA.titulo; $('.pf-dedicatoria').textContent = PELICULA.dedicatoria;

  let activa = false, sonido = null, mudo = false, entroCompleta = false, ayudaTimer;
  function barras() {
    const W = app.clientWidth, H = app.clientHeight;
    const b = Math.round(limitarP((H - W / 2.39) / 2, H * .08, H * .15));
    capa.style.setProperty('--barra', b + 'px');
    viewer.setMargenes({l: 0, r: 0, t: b + H * .03, b: b + H * .03});
  }
  const limitarP = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function mostrarAyuda() {
    capa.classList.add('mueve'); clearTimeout(ayudaTimer);
    ayudaTimer = setTimeout(() => capa.classList.remove('mueve'), 2600);
  }
  function pausar(v) {
    if (!activa) return;
    viewer.pelicula.pausar(v); capa.classList.toggle('pausada', v);
    if (sonido) v ? sonido.pausar() : sonido.seguir();
  }
  function iniciar() {
    if (activa) return; activa = true;
    h.antes();
    app.classList.add('en-pelicula');
    capa.hidden = false; capa.className = 'pelicula'; void capa.offsetWidth; capa.classList.add('activa');
    barras();
    if (h.completa.puede && !h.completa.activa()) { entroCompleta = true; h.completa.alternar(); }
    sonido = crearSonido(); if (sonido) { sonido.iniciar(); sonido.mudo(mudo); }
    viewer.pelicula.iniciar();
    mostrarAyuda();
  }
  function terminar(natural) {
    if (!activa) return; activa = false;
    viewer.pelicula.salir();
    if (sonido) { sonido.cerrar(); sonido = null; }
    capa.classList.remove('activa', 'pausada', 'aclarada', 'mueve', 'a-negro'); // el negro se desvanece y vuelve el visor
    for (const s of ['.pelicula-titulo', '.pelicula-rotulo', '.pelicula-final']) $(s).classList.remove('visible');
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
      case 'titulo': $('.pelicula-titulo').classList.toggle('visible', e.mostrar); if (e.mostrar && sonido) sonido.golpe(1); break;
      case 'rotulo': {
        const r = $('.pelicula-rotulo');
        if (!e.mostrar) { r.classList.remove('visible'); break; }
        $('.pr-num').textContent = e.n ? String(e.n).padStart(2, '0') + ' / ' + String(e.total).padStart(2, '0') : '';
        $('.pelicula-rotulo h3').textContent = e.titulo; $('.pelicula-rotulo p').textContent = e.detalle;
        r.classList.remove('visible'); void r.offsetWidth; r.classList.add('visible');
        break;
      }
      case 'vuelo': if (sonido) sonido.soplido(); break;
      case 'encaje': if (sonido) sonido.encaje(e.suave); break;
      case 'boton': if (sonido) sonido.boton(); break;
      case 'encender': if (sonido) sonido.encender(); break;
      case 'led': if (sonido) sonido.campana(e.i); break;
      case 'final': $('.pelicula-final').classList.add('visible'); if (sonido) sonido.golpe(.7); break;
      case 'negro': capa.classList.add('a-negro'); if (sonido) sonido.apagar(1.3); break;
      case 'fin': terminar(true); break;
    }
  });
  viewer.on('cuadro', () => { if (activa) $('.pelicula-progreso i').style.transform = 'scaleX(' + viewer.pelicula.progreso + ')'; });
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

  return {iniciar, terminar, get activa() { return activa; }};
}

// ── Sonido sintetizado con Web Audio (sin archivos): colchón ambiental, golpes, vuelos, encajes y campanas ─
function crearSonido() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  let ctx;
  try { ctx = new AC(); } catch (err) { return null; }
  const ahora = () => ctx.currentTime;
  const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const salida = ctx.createGain(); salida.gain.value = 1; salida.connect(master);
  // Reverberación: respuesta de impulso de ruido que decae, para dar sensación de sala.
  const sala = ctx.createConvolver(), largo = Math.round(ctx.sampleRate * 2.8), ir = ctx.createBuffer(2, largo, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3.2); }
  sala.buffer = ir; const salaGan = ctx.createGain(); salaGan.gain.value = .32; sala.connect(salaGan).connect(master);
  const bus = ctx.createGain(); bus.connect(salida); bus.connect(sala);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const fuenteRuido = () => { const s = ctx.createBufferSource(); s.buffer = ruido; return s; };
  const env = (g, t, ataque, pico, caida) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + ataque + caida);
  };

  // Colchón: La menor abierto que, al encender el PC, se ilumina a La mayor.
  const MENOR = [110, 164.81, 220, 261.63, 329.63], MAYOR = [110, 164.81, 220, 277.18, 329.63];
  const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 650; filtro.Q.value = .4;
  const colchon = ctx.createGain(); colchon.gain.value = 0; filtro.connect(colchon).connect(bus);
  const lfo = ctx.createOscillator(), lfoGan = ctx.createGain(); lfo.frequency.value = .07; lfoGan.gain.value = 220;
  lfo.connect(lfoGan).connect(filtro.frequency);
  const voces = MENOR.map((f, i) => {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = f; o2.frequency.value = f; o2.detune.value = i % 2 ? 6 : -6;
    g.gain.value = .07 / (1 + i * .25); o1.connect(g); o2.connect(g); g.connect(filtro);
    return [o1, o2];
  });
  let hum = null;

  return {
    iniciar() {
      const t = ahora(); master.gain.setTargetAtTime(.85, t, .3);
      lfo.start(t); for (const [a, b] of voces) { a.start(t); b.start(t); }
      colchon.gain.setValueAtTime(0, t); colchon.gain.linearRampToValueAtTime(.55, t + 5);
    },
    mudo(v) { salida.gain.setTargetAtTime(v ? 0 : 1, ahora(), .08); salaGan.gain.setTargetAtTime(v ? 0 : .32, ahora(), .08); },
    pausar() { ctx.suspend(); },
    seguir() { ctx.resume(); },
    // Golpe grave de cine (portada y cierre).
    golpe(fuerza = 1) {
      const t = ahora(), o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(34, t + 1.4);
      env(g, t, .02, .55 * fuerza, 2.4); o.connect(g).connect(bus); o.start(t); o.stop(t + 2.6);
      const n = fuenteRuido(), f = ctx.createBiquadFilter(), gn = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 260; env(gn, t, .01, .35 * fuerza, .9);
      n.connect(f).connect(gn).connect(bus); n.start(t); n.stop(t + 1.2);
    },
    // Soplido de una pieza que vuela: ruido filtrado que sube.
    soplido() {
      const t = ahora(), n = fuenteRuido(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      f.type = 'bandpass'; f.Q.value = 1.3; f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(2600, t + .6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .32); g.gain.exponentialRampToValueAtTime(.0001, t + .85);
      n.connect(f).connect(g);
      if (p) { p.pan.value = Math.random() * .6 - .3; g.connect(p).connect(bus); } else g.connect(bus);
      n.start(t, Math.random()); n.stop(t + 1);
    },
    // Encaje: un "toc" grave con un clic metálico encima.
    encaje(suave) {
      const t = ahora(), o = ctx.createOscillator(), g = ctx.createGain(), k = suave ? .45 : 1;
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + .14);
      env(g, t, .004, .42 * k, .26); o.connect(g).connect(bus); o.start(t); o.stop(t + .35);
      const n = fuenteRuido(), f = ctx.createBiquadFilter(), gn = ctx.createGain();
      f.type = 'highpass'; f.frequency.value = 3200; env(gn, t, .001, .14 * k, .05);
      n.connect(f).connect(gn).connect(bus); n.start(t, Math.random()); n.stop(t + .1);
    },
    // Botón de encendido.
    boton() {
      const t = ahora(), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = 2100; env(g, t, .001, .05, .03); o.connect(g).connect(bus); o.start(t); o.stop(t + .06);
      colchon.gain.setTargetAtTime(.12, t, .25); // silencio expectante antes de que se prenda
    },
    // Zumbido de arranque y el colchón que pasa a mayor.
    encender() {
      const t = ahora(), o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(38, t); o.frequency.exponentialRampToValueAtTime(52, t + 2.2);
      f.type = 'lowpass'; f.frequency.setValueAtTime(90, t); f.frequency.exponentialRampToValueAtTime(520, t + 2.4);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + 1.4); g.gain.setTargetAtTime(.035, t + 2.4, 1.2);
      o.connect(f).connect(g).connect(bus); o.start(t); hum = {o, g};
      voces.forEach(([a, b], i) => { a.frequency.setTargetAtTime(MAYOR[i], t + 1, .4); b.frequency.setTargetAtTime(MAYOR[i], t + 1, .4); });
      filtro.frequency.setTargetAtTime(1500, t + 1, 1.5);
      colchon.gain.setTargetAtTime(.7, t + 1.2, 1.1);
    },
    // Una campana por cada ventilador que se prende, subiendo por La mayor pentatónica.
    campana(i) {
      const NOTAS = [659.25, 880, 1108.73, 1318.51, 1479.98, 1760, 2217.46, 2637.02, 2959.96];
      const t = ahora(), f0 = NOTAS[Math.min(i, NOTAS.length - 1)];
      for (const [m, v] of [[1, .07], [2.01, .018], [3.02, .008]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f0 * m; env(g, t, .004, v, 1.8 / m); o.connect(g).connect(bus); o.start(t); o.stop(t + 2);
      }
    },
    apagar(s) { master.gain.setTargetAtTime(0, ahora(), s / 3); },
    cerrar() {
      const t = ahora(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0, t, .25);
      setTimeout(() => { try { if (hum) hum.o.stop(); ctx.close(); } catch (err) {} }, 1200);
    }
  };
}
