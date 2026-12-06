// Interfaz del visor: vistas, lista de componentes, ficha técnica, selección, atajos,
// autorrotación, modo RGB, modo película, pantalla completa y captura. Usa la API que devuelve mountViewer (view.js).
function mountUI(viewer) {
  const app = document.getElementById('horizontes-ebox');
  const q = (s, r = app) => r.querySelector(s), qa = (s, r = app) => Array.from(r.querySelectorAll(s));
  const canvas = q('canvas'), poster = q('.respaldo-ebox'), ayuda = q('.ayuda-ebox');
  const inspector = q('.inspector'), lista = q('.lista-piezas'), etiqueta = q('.etiqueta-3d');
  const mqMovil = matchMedia('(max-width: 720px)'), mqTacto = matchMedia('(hover: none)');
  const mqQuieto = matchMedia('(prefers-reduced-motion: reduce)');
  const tabs = qa('[role=tab]'), secciones = {piezas: q('#sec-piezas'), ficha: q('#sec-ficha')};

  // ── Paneles y pestañas (también sirven sin WebGL) ──────────────────────────────────────────────
  let pestana = 'piezas';
  function setPestana(nombre, enfocar) {
    pestana = nombre;
    for (const t of tabs) {
      const activa = t.id === 'tab-' + nombre;
      t.setAttribute('aria-selected', activa); t.tabIndex = activa ? 0 : -1;
      if (activa && enfocar) t.focus();
    }
    for (const [n, s] of Object.entries(secciones)) s.hidden = n !== nombre;
    sincronizarAccesos();
  }
  const panelAbierto = () => app.dataset.panel === 'abierto';
  function setPanel(abierto, nombre) {
    if (nombre) setPestana(nombre);
    app.dataset.panel = abierto ? 'abierto' : 'cerrado';
    q('[data-herr=panel]').setAttribute('aria-pressed', abierto);
    sincronizarAccesos(); medir();
  }
  function sincronizarAccesos() {
    for (const b of qa('[data-abrir]')) b.setAttribute('aria-expanded', panelAbierto() && pestana === b.dataset.abrir);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => setPestana(t.id.slice(4)));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); e.stopPropagation();
      setPestana(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].id.slice(4), true);
    });
  });
  for (const b of qa('[data-abrir]')) b.addEventListener('click', () => {
    const n = b.dataset.abrir; setPanel(!(panelAbierto() && pestana === n), n);
  });
  q('[data-herr=panel]').addEventListener('click', () => setPanel(!panelAbierto()));
  q('[data-herr=cerrar-panel]').addEventListener('click', () => setPanel(false));
  // En el móvil, deslizar la hoja hacia abajo desde el asa o la cabecera la cierra.
  let tiron = null;
  q('.inspector-cabeza').addEventListener('pointerdown', e => { if (mqMovil.matches) tiron = e.clientY; });
  q('.inspector-asa').addEventListener('pointerdown', e => { if (mqMovil.matches) tiron = e.clientY; });
  window.addEventListener('pointerup', e => { if (tiron !== null && e.clientY - tiron > 50) setPanel(false); tiron = null; });

  // Aviso breve
  const aviso = q('.aviso'); let avisoTimer;
  function avisar(texto) {
    aviso.textContent = texto; aviso.classList.add('visible');
    clearTimeout(avisoTimer); avisoTimer = setTimeout(() => aviso.classList.remove('visible'), 2400);
  }

  // ── Sin WebGL: se muestra el render de respaldo y la ficha técnica ─────────────────────────────
  if (!viewer) {
    app.dataset.estado = 'respaldo'; poster.hidden = false; canvas.hidden = true;
    ayuda.textContent = 'Vista renderizada del montaje. El modo interactivo necesita WebGL.';
    q('#tab-piezas').hidden = true; setPestana('ficha'); setPanel(!mqMovil.matches);
    return;
  }

  // ── Componentes: se generan desde las piezas del modelo, sin fijarlas a mano ───────────────────
  const limpiar = nombre => {
    const s = String(nombre).replace(/^\s*\d+\s*[·.\-–]\s*/, '').trim();
    const [titulo, ...resto] = s.split(/\s+·\s+/);
    return {titulo, sub: resto.join(' · '), completo: s};
  };
  const GRUPOS = [
    {id: 'hardware', titulo: 'Hardware', color: 'var(--verde)'},
    {id: 'aire', titulo: 'Ventilación', color: 'var(--celeste)'},
    {id: 'gabinete', titulo: 'Gabinete', color: 'var(--lila)'}
  ];
  const grupoDe = p => {
    const s = p.name + ' ' + p.key;
    if (/chasis|chassis|cristal|glass|tapa|gabinete|panel/i.test(s)) return 'gabinete';
    if (/ventilador|\bfan|cycom|esgaming/i.test(s)) return 'aire';
    return 'hardware';
  };
  const info = new Map();
  for (const p of viewer.parts) info.set(p.key, {...p, ...limpiar(p.name), grupo: grupoDe(p)});
  const filas = new Map();
  let indice = 0;
  for (const g of GRUPOS) {
    const miembros = viewer.parts.filter(p => info.get(p.key).grupo === g.id);
    if (!miembros.length) continue;
    const bloque = document.createElement('div'); bloque.className = 'grupo-piezas';
    const h = document.createElement('h3'); h.className = 'grupo-titulo';
    const punto = document.createElement('i'); punto.style.setProperty('--c', g.color);
    h.append(punto, g.titulo);
    const ul = document.createElement('ul');
    for (const p of miembros) {
      const d = info.get(p.key), li = document.createElement('li');
      li.className = 'pieza'; li.dataset.pieza = p.key;
      const nombre = document.createElement('button');
      nombre.type = 'button'; nombre.className = 'pieza-nombre'; nombre.dataset.accion = 'elegir';
      nombre.setAttribute('aria-pressed', 'false');
      const idx = document.createElement('span'); idx.className = 'pieza-idx'; idx.textContent = String(++indice).padStart(2, '0');
      const texto = document.createElement('span'); texto.className = 'pieza-texto';
      const t = document.createElement('span'); t.className = 'pieza-titulo'; t.textContent = d.titulo; texto.append(t);
      if (d.sub) { const s = document.createElement('span'); s.className = 'pieza-sub'; s.textContent = d.sub; texto.append(s); }
      nombre.title = d.completo; nombre.append(idx, texto);
      const boton = (accion, icono, etiqueta) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'icono-btn'; b.dataset.accion = accion;
        b.setAttribute('aria-label', etiqueta + ': ' + d.completo); b.setAttribute('aria-pressed', 'false');
        b.innerHTML = '<svg class="ic"><use href="#' + icono + '"/></svg>'; return b;
      };
      li.append(nombre, boton('aislar', 'i-aislar', 'Aislar'), boton('ver', 'i-ojo', 'Ocultar'));
      ul.append(li); filas.set(p.key, li);
    }
    bloque.append(h, ul); lista.append(bloque);
  }
  q('.pestana-num').textContent = viewer.parts.length;

  lista.addEventListener('click', e => {
    const b = e.target.closest('button'), li = e.target.closest('.pieza'); if (!b || !li) return;
    const k = li.dataset.pieza;
    if (b.dataset.accion === 'elegir') elegir(viewer.estado.elegida === k ? null : k);
    else if (b.dataset.accion === 'ver') viewer.alternarOculta(k);
    else if (b.dataset.accion === 'aislar') {
      const ya = viewer.estado.aislado;
      if (!(ya && ya.size === 1 && ya.has(k))) elegir(k);
      viewer.aislar([k]);
    }
  });
  // Pasar sobre una fila resalta la pieza y la señala en el modelo.
  let origenResalte = null;
  function resaltarDesdePanel(keys, rotulo) {
    origenResalte = keys && keys.length ? {keys, rotulo} : null;
    viewer.resaltar(keys || []);
    for (const [k, li] of filas) li.classList.toggle('es-resaltada', !!keys && keys.includes(k) && keys.length === 1);
    actualizarEtiqueta();
  }
  lista.addEventListener('pointerover', e => {
    const li = e.target.closest('.pieza'); if (!li || e.pointerType === 'touch') return;
    resaltarDesdePanel([li.dataset.pieza], info.get(li.dataset.pieza).titulo);
  });
  lista.addEventListener('pointerleave', () => resaltarDesdePanel(null));
  lista.addEventListener('focusin', e => { const li = e.target.closest('.pieza'); if (li) resaltarDesdePanel([li.dataset.pieza], info.get(li.dataset.pieza).titulo); });
  lista.addEventListener('focusout', () => resaltarDesdePanel(null));
  q('[data-accion=mostrar-todo]').addEventListener('click', () => viewer.mostrarTodo());

  // Ficha técnica: cada fila se relaciona con las piezas cuyo nombre coincide.
  for (const fila of qa('.fila')) {
    const keys = viewer.piezasQue(new RegExp(fila.dataset.resalta, 'i'));
    const rotulo = q('dt', fila).textContent.replace(/­/g, '');
    if (!keys.length) { fila.style.cursor = 'default'; continue; }
    fila.tabIndex = 0; fila.setAttribute('aria-label', rotulo + ': aislar en el modelo');
    fila.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') resaltarDesdePanel(keys, rotulo); });
    fila.addEventListener('pointerleave', () => resaltarDesdePanel(null));
    fila.addEventListener('focus', () => resaltarDesdePanel(keys, rotulo));
    fila.addEventListener('blur', () => resaltarDesdePanel(null));
    const activar = () => { viewer.aislar(keys); if (mqMovil.matches) setPanel(false); };
    fila.addEventListener('click', activar);
    fila.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activar(); } });
    fila._keys = keys;
  }

  // ── Selección ──────────────────────────────────────────────────────────────────────────────────
  const seleccion = q('.seleccion');
  function elegir(k) {
    viewer.elegir(k);
    if (k && panelAbierto() && pestana === 'piezas') filas.get(k)?.scrollIntoView({block: 'nearest', behavior: mqQuieto.matches ? 'auto' : 'smooth'});
  }
  for (const b of qa('[data-sel]')) b.addEventListener('click', () => {
    const k = viewer.estado.elegida; if (!k) return;
    const accion = b.dataset.sel;
    if (accion === 'enfocar') viewer.enfocar([k]);
    else if (accion === 'aislar') viewer.aislar([k]);
    else if (accion === 'ocultar') { viewer.alternarOculta(k, true); avisar('Oculta: ' + info.get(k).titulo); }
    else elegir(null);
  });

  // ── Vistas ─────────────────────────────────────────────────────────────────────────────────────
  const chips = qa('.vista');
  for (const b of chips) b.addEventListener('click', () => { viewer.irA(b.dataset.vista); ocultarAyuda(); });
  const nombreVista = id => chips.find(b => b.dataset.vista === id)?.getAttribute('aria-label') || id;

  // ── Estado del visor → interfaz ────────────────────────────────────────────────────────────────
  const aislado = q('.aislado');
  viewer.on('estado', s => {
    for (const b of chips) b.setAttribute('aria-pressed', b.dataset.vista === s.vista);
    canvas.setAttribute('aria-label', 'Modelo tridimensional del EBOX270-D1. Vista: ' + nombreVista(s.vista) + '.');
    let visibles = 0;
    for (const [k, li] of filas) {
      const oculta = s.ocultas.has(k), fuera = !!s.aislado && !s.aislado.has(k), sola = !!s.aislado && s.aislado.size === 1 && s.aislado.has(k);
      if (!oculta && !fuera) visibles++;
      li.classList.toggle('esta-oculta', oculta); li.classList.toggle('esta-fuera', fuera);
      li.classList.toggle('es-elegida', s.elegida === k);
      q('[data-accion=elegir]', li).setAttribute('aria-pressed', s.elegida === k);
      const ver = q('[data-accion=ver]', li), d = info.get(k);
      ver.setAttribute('aria-pressed', oculta); ver.setAttribute('aria-label', (oculta ? 'Mostrar: ' : 'Ocultar: ') + d.completo);
      q('use', ver).setAttribute('href', oculta ? '#i-ojo-no' : '#i-ojo');
      q('[data-accion=aislar]', li).setAttribute('aria-pressed', sola);
    }
    const total = filas.size;
    q('.piezas-estado').innerHTML = visibles === total ? '<b>' + total + '</b> piezas visibles' : '<b>' + visibles + '</b> de ' + total + ' visibles';
    q('[data-accion=mostrar-todo]').hidden = visibles === total;
    for (const f of qa('.fila')) f.classList.toggle('es-activa', !!(f._keys && s.aislado && f._keys.length === s.aislado.size && f._keys.every(k => s.aislado.has(k))));
    // Píldora de aislamiento
    if (s.aislado) {
      const keys = [...s.aislado];
      q('strong', aislado).textContent = keys.length === 1 ? info.get(keys[0]).titulo : keys.length + ' piezas';
      aislado.hidden = false;
    } else aislado.hidden = true;
    // Tarjeta de selección
    if (s.elegida) {
      const d = info.get(s.elegida);
      q('strong', seleccion).textContent = d.titulo; q('.seleccion-sub', seleccion).textContent = d.sub;
      q('[data-sel=aislar]', seleccion).setAttribute('aria-pressed', !!s.aislado && s.aislado.size === 1 && s.aislado.has(s.elegida));
      seleccion.hidden = false; ocultarAyuda();
    } else seleccion.hidden = true;
    q('[data-herr=auto]').setAttribute('aria-pressed', s.auto);
    q('[data-herr=rgb]').setAttribute('aria-pressed', s.rgb); app.classList.toggle('modo-rgb', s.rgb);
    q('[data-herr=aire]').setAttribute('aria-pressed', s.aire); q('.panel-aire').hidden = !s.aire; app.classList.toggle('modo-aire', s.aire);
    actualizarEtiqueta(); medir();
  });
  q('[data-accion=salir-aislado]').addEventListener('click', () => viewer.aislar(null));

  // ── Etiqueta flotante: sigue al puntero o señala la pieza resaltada desde el panel ─────────────
  let sobrePuntero = null;
  function mostrarEtiqueta(texto, x, y, modo, color) {
    q('.etiqueta-texto', etiqueta).textContent = texto;
    etiqueta.classList.toggle('puntero', modo === 'puntero');
    etiqueta.style.setProperty('--c', color || 'var(--celeste)');
    etiqueta.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    etiqueta.classList.add('visible');
  }
  function actualizarEtiqueta() {
    if (sobrePuntero && sobrePuntero.key) {
      mostrarEtiqueta(info.get(sobrePuntero.key).titulo, sobrePuntero.x, sobrePuntero.y, 'puntero'); return;
    }
    const s = viewer.estado;
    const objetivo = origenResalte || (s.elegida ? {keys: [s.elegida], rotulo: info.get(s.elegida).titulo, elegida: true} : null);
    const punto = objetivo && viewer.proyectar(objetivo.keys);
    if (punto) mostrarEtiqueta(objetivo.rotulo, punto.x, punto.y, 'pin', objetivo.elegida ? 'var(--verde)' : null);
    else etiqueta.classList.remove('visible');
  }
  viewer.on('cuadro', actualizarEtiqueta);
  viewer.on('sobre', ({key, x, y}) => {
    sobrePuntero = key ? {key, x, y} : null;
    canvas.classList.toggle('sobre-pieza', !!key);
    if (!origenResalte) viewer.resaltar(key ? [key] : []);
    for (const [k, li] of filas) li.classList.toggle('es-resaltada', k === key);
    actualizarEtiqueta();
  });
  viewer.on('toque', ({key}) => {
    if (key) { elegir(viewer.estado.elegida === key ? null : key); }
    else if (viewer.estado.elegida) elegir(null);
  });
  viewer.on('doble', ({key}) => { if (key) { elegir(key); viewer.aislar([key]); } });

  // ── Ayuda contextual ───────────────────────────────────────────────────────────────────────────
  function textoAyuda() {
    ayuda.innerHTML = mqTacto.matches
      ? 'Arrastra para girar · pellizca para acercar · toca una pieza'
      : 'Arrastra para girar · rueda para acercar · pulsa <kbd>?</kbd> para ver los atajos';
  }
  textoAyuda(); mqTacto.addEventListener('change', textoAyuda);
  let ayudaOculta = false;
  function ocultarAyuda() { if (!ayudaOculta) { ayudaOculta = true; setTimeout(() => ayuda.classList.add('tenue'), 900); } }
  viewer.on('interaccion', ocultarAyuda);

  // ── Herramientas ───────────────────────────────────────────────────────────────────────────────
  const herr = n => q('[data-herr=' + n + ']');
  function alternarAuto() {
    const v = !viewer.estado.auto; viewer.setAuto(v);
    avisar(v ? 'Autorrotación activada' : 'Autorrotación detenida');
  }
  herr('auto').addEventListener('click', alternarAuto);
  function alternarRgb() {
    if (!viewer.tieneRgb) return;
    const v = !viewer.estado.rgb; viewer.setRgb(v);
    avisar(v ? 'Ventiladores encendidos' : 'Luz de estudio');
  }
  herr('rgb').hidden = !viewer.tieneRgb; herr('rgb').addEventListener('click', alternarRgb);

  // Flujo de aire (aire.js): partículas que siguen el aire, temperatura del aire y de las piezas, y una
  // comparación de configuraciones de ventiladores.
  const panelAire = q('.panel-aire');
  const MODOS = {entra: 'Entra', sale: 'Sale', apagado: 'Apagado'}, SIGUIENTE = {entra: 'sale', sale: 'apagado', apagado: 'entra'};
  const cfm = v => Math.round(v) + ' CFM', grados = (v, d = 0) => v.toFixed(d).replace('.', ',') + ' °C';
  const nivel = (t, lim) => t >= lim ? 'alto' : t >= lim - 15 ? 'medio' : 'bien';
  function alternarAire() {
    if (!viewer.tieneAire) return;
    const v = !viewer.estado.aire;
    if (v && viewer.estado.vista === 'closed') viewer.irA('open');
    viewer.setAire(v);
    avisar(v ? 'Flujo de aire · azul es aire fresco, rojo es aire caliente' : 'Flujo de aire oculto');
  }
  herr('aire').hidden = !viewer.tieneAire; herr('aire').addEventListener('click', alternarAire);
  if (viewer.tieneAire) {
    const ul = q('.aire-vents', panelAire);
    for (const v of viewer.aire.ventiladores) {
      const li = document.createElement('li'); li.dataset.id = v.id;
      li.innerHTML = '<span class="aire-nombre"></span><span class="aire-dt"></span><button type="button" class="aire-modo"></button>';
      q('.aire-nombre', li).textContent = v.nombre; ul.append(li);
    }
    const tabla = q('.aire-tabla', panelAire);
    for (const c of viewer.aire.configuraciones) {
      const li = document.createElement('li');
      li.innerHTML = '<button type="button" class="aire-cfg"><span class="aire-cfg-texto"><span class="aire-cfg-nombre"></span><span class="aire-cfg-detalle"></span></span>'
        + '<span class="aire-cfg-t" data-k="cpu">—</span><span class="aire-cfg-t" data-k="gpu">—</span></button>';
      q('button', li).dataset.config = c.id;
      q('.aire-cfg-nombre', li).textContent = c.nombre; q('.aire-cfg-detalle', li).textContent = c.detalle;
      tabla.append(li);
    }
  }
  panelAire.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.carga) viewer.aire.setCarga(b.dataset.carga);
    else if (b.dataset.amb) viewer.aire.setAmbiente(viewer.aire.ambiente + +b.dataset.amb);
    else if (b.dataset.accion === 'comparar') viewer.aire.comparar();
    else if (b.dataset.config) { viewer.aire.usarConfiguracion(b.dataset.config); avisar('Configuración «' + q('.aire-cfg-nombre', b).textContent + '»'); }
    else if (b.classList.contains('aire-modo')) {
      const id = b.closest('li').dataset.id, v = viewer.aire.ventiladores.find(f => f.id === id);
      if (v) viewer.aire.setModo(id, SIGUIENTE[v.modo]);
    }
  });
  viewer.on('aire', d => {
    const dato = n => q('[data-dato=' + n + ']', panelAire);
    for (const b of qa('[data-carga]', panelAire)) b.setAttribute('aria-pressed', b.dataset.carga === d.carga);
    dato('ambiente').textContent = grados(d.ambiente);
    for (const k of ['cpu', 'gpu']) {
      const el = q('[data-pieza=' + k + ']', panelAire), p = d.piezas && d.piezas[k];
      q('strong', el).textContent = p ? grados(p.t) : '…';
      if (p) el.dataset.nivel = nivel(p.t, p.limite); else delete el.dataset.nivel;
      q('.aire-pieza-sub', el).textContent = p ? 'le llega aire a +' + grados(p.tin, 1) + ' · ' + cfm(p.cfm) + ' por sus aletas' : 'calculando…';
    }
    for (const v of d.ventiladores) {
      const li = q('li[data-id="' + v.id + '"]', panelAire); if (!li) continue;
      li.dataset.modo = v.modo;
      const b = q('.aire-modo', li); b.textContent = MODOS[v.modo];
      b.setAttribute('aria-label', v.nombre + ': ' + MODOS[v.modo].toLowerCase() + '. Cambiar');
      q('.aire-dt', li).textContent = v.dT == null ? '' : '+' + grados(v.dT, 1);
    }
    const r = d.rendijas;
    dato('entra').textContent = d.entra == null ? '…' : cfm(d.entra);
    dato('sale').textContent = d.sale == null ? '…' : cfm(d.sale);
    dato('presion').textContent = r == null ? '…' : Math.abs(r) < 4 ? 'Equilibrada'
      : r > 0 ? 'Positiva · ' + cfm(r) + ' salen por rendijas' : 'Negativa · ' + cfm(-r) + ' entran por rendijas';
    dato('presion').dataset.signo = r == null || Math.abs(r) < 4 ? '0' : r > 0 ? '+' : '-';
    // Comparación de configuraciones
    const cmp = d.comparacion, boton = q('[data-accion=comparar]', panelAire), tabla = q('.aire-tabla', panelAire);
    boton.disabled = cmp.estado === 'calculando';
    boton.textContent = cmp.estado === 'calculando' ? 'Comparando… ' + Math.round(cmp.progreso * 100) + ' %'
      : cmp.estado === 'listo' ? 'Volver a comparar' : 'Comparar configuraciones';
    tabla.hidden = q('.aire-tabla-cabeza', panelAire).hidden = cmp.estado === 'nada';
    const listas = cmp.filas.filter(f => f.piezas);
    const peor = f => Math.max(f.piezas.cpu.t - f.piezas.cpu.limite, f.piezas.gpu.t - f.piezas.gpu.limite);
    const mejor = listas.length && listas.length === cmp.filas.length ? listas.reduce((a, b) => peor(b) < peor(a) ? b : a).id : null;
    for (const f of cmp.filas) {
      const b = q('[data-config="' + f.id + '"]', tabla); if (!b) continue;
      b.classList.toggle('actual', f.actual); b.classList.toggle('mejor', f.id === mejor);
      for (const k of ['cpu', 'gpu']) {
        const c = q('[data-k=' + k + ']', b), p = f.piezas && f.piezas[k];
        c.textContent = p ? grados(p.t) : '…';
        if (p) c.dataset.nivel = nivel(p.t, p.limite); else delete c.dataset.nivel;
      }
    }
    q('.aire-estado', panelAire).textContent = d.calculando ? 'Calculando el aire y el calor… ' + Math.round(d.progreso * 100) + ' %'
      : r < -4 ? 'Con presión negativa el polvo entra por donde no hay filtro.' : r > 4 ? 'Con presión positiva el aire solo entra por los filtros.' : '';
  });
  function restablecer() { viewer.restablecer(); avisar('Vista restablecida'); }
  herr('restablecer').addEventListener('click', restablecer);
  for (const b of qa('[data-op]')) b.addEventListener('click', () => {
    const op = b.dataset.op;
    if (op === 'left') viewer.girar(-Math.PI / 8); else if (op === 'right') viewer.girar(Math.PI / 8);
    else viewer.acercar(op === 'in' ? 1.2 : 1 / 1.2);
    ocultarAyuda();
  });

  // Pantalla completa
  const raiz = document.documentElement;
  const puedeCompleta = !!(raiz.requestFullscreen || raiz.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  const btnCompleta = herr('completa');
  if (!puedeCompleta) btnCompleta.hidden = true;
  const enCompleta = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function alternarCompleta() {
    if (!puedeCompleta) return;
    try {
      const r = enCompleta() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
        : (raiz.requestFullscreen || raiz.webkitRequestFullscreen).call(raiz);
      if (r && r.catch) r.catch(() => avisar('Este navegador no permitió la pantalla completa'));
    } catch (err) { avisar('Este navegador no permitió la pantalla completa'); }
  }
  btnCompleta.addEventListener('click', alternarCompleta);
  const syncCompleta = () => {
    const v = enCompleta(); btnCompleta.setAttribute('aria-pressed', v);
    btnCompleta.setAttribute('aria-label', v ? 'Salir de pantalla completa' : 'Pantalla completa');
    btnCompleta.dataset.tip = (v ? 'Salir de pantalla completa' : 'Pantalla completa') + ' · F';
    q('use', btnCompleta).setAttribute('href', v ? '#i-contraer' : '#i-expandir');
  };
  document.addEventListener('fullscreenchange', syncCompleta); document.addEventListener('webkitfullscreenchange', syncCompleta);

  // Captura PNG del lienzo, con el fondo de estudio y un pie discreto
  function pintarFondo(g, w, h, s, cx) {
    g.fillStyle = '#060709'; g.fillRect(0, 0, w, h);
    const R = Math.max(w, h);
    let gr = g.createRadialGradient(cx, h * .42, 0, cx, h * .42, R * .78);
    gr.addColorStop(0, '#1d2126'); gr.addColorStop(.52, '#101216'); gr.addColorStop(1, '#060709');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    gr = g.createRadialGradient(cx, h * .47, 0, cx, h * .47, R * .4);
    gr.addColorStop(0, 'rgba(86,98,108,.42)'); gr.addColorStop(1, 'rgba(86,98,108,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const [x, y, r, c] of [[.12, .96, .34, 'rgba(138,238,85,.065)'], [.92, .04, .38, 'rgba(184,160,255,.075)']]) {
      gr = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, R * r);
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  }
  function capturar() {
    const previo = sobrePuntero; sobrePuntero = null; viewer.resaltar(origenResalte ? origenResalte.keys : []);
    const lienzo = viewer.capturar(pintarFondo), g = lienzo.getContext('2d');
    const s = lienzo.width / app.clientWidth, fuente = getComputedStyle(document.body).fontFamily;
    g.textBaseline = 'alphabetic';
    g.fillStyle = 'rgba(238,242,241,.92)'; g.font = '650 ' + 22 * s + 'px ' + fuente;
    g.fillText('ESGaming EBOX270-D1', 32 * s, lienzo.height - 50 * s);
    g.fillStyle = 'rgba(166,176,179,.85)'; g.font = '500 ' + 13 * s + 'px ' + fuente;
    g.fillText('Ryzen 5 5600X · Radeon RX 9070 GRE · 32 GB DDR4 · ' + nombreVista(viewer.estado.vista), 32 * s, lienzo.height - 28 * s);
    const raya = g.createLinearGradient(32 * s, 0, 62 * s, 0);
    raya.addColorStop(0, '#8aee55'); raya.addColorStop(.5, '#6cd5ff'); raya.addColorStop(1, '#b8a0ff');
    g.fillStyle = raya; g.fillRect(32 * s, lienzo.height - 86 * s, 30 * s, 2 * s);
    sobrePuntero = previo;
    const archivo = 'EBOX270-D1 - ' + nombreVista(viewer.estado.vista).replace(/[^\p{L}\p{N} ]+/gu, '').trim() + '.png';
    lienzo.toBlob(blob => {
      if (!blob) { avisar('No se pudo generar la captura'); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = archivo;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      avisar('Captura guardada · ' + archivo);
    }, 'image/png');
    if (!mqQuieto.matches) { const d = q('.destello'); d.classList.remove('activo'); void d.offsetWidth; d.classList.add('activo'); }
  }
  herr('captura').addEventListener('click', capturar);

  // Modo película (pelicula.js): esconde la interfaz y arma el PC pieza por pieza.
  let panelAntes = false;
  const pelicula = viewer.pelicula && typeof montarPelicula === 'function' ? montarPelicula(viewer, app, {
    antes() {
      panelAntes = panelAbierto(); setPanel(false); elegir(null); resaltarDesdePanel(null);
      sobrePuntero = null; etiqueta.classList.remove('visible');
      if (dialogo.open) dialogo.close();
    },
    despues(natural) {
      medir();
      if (natural) { viewer.setRgb(true); viewer.setAuto(true); avisar('Fin · el PC sigue encendido'); }
      if (panelAntes && !mqMovil.matches) setPanel(true);
    },
    completa: {puede: puedeCompleta, activa: enCompleta, alternar: alternarCompleta}
  }) : null;
  herr('pelicula').hidden = !pelicula;
  herr('pelicula').addEventListener('click', () => pelicula && pelicula.iniciar());

  // Atajos
  const dialogo = q('.atajos');
  const abrirAtajos = () => { if (!dialogo.open) dialogo.showModal(); };
  herr('atajos').addEventListener('click', abrirAtajos);
  dialogo.addEventListener('click', e => { if (e.target === dialogo) dialogo.close(); });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || dialogo.open) return;
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    const k = e.key, enLista = e.target.closest && e.target.closest('[role=tablist],.lista-piezas');
    if (/^[1-9]$/.test(k)) { const b = chips[+k - 1]; if (b) { e.preventDefault(); b.click(); } return; }
    const acciones = {
      a: alternarAuto, l: alternarRgb, w: alternarAire, v: () => pelicula && pelicula.iniciar(), r: restablecer, p: capturar, f: alternarCompleta,
      i: () => setPanel(!panelAbierto()),
      c: () => setPanel(!(panelAbierto() && pestana === 'piezas'), 'piezas'),
      e: () => setPanel(!(panelAbierto() && pestana === 'ficha'), 'ficha'),
      '?': abrirAtajos, h: abrirAtajos,
      '+': () => viewer.acercar(1.2), '=': () => viewer.acercar(1.2), '-': () => viewer.acercar(1 / 1.2), _: () => viewer.acercar(1 / 1.2),
      escape: () => {
        const s = viewer.estado;
        if (s.aislado && !s.aisladoPorVista) viewer.aislar(null);
        else if (s.elegida) elegir(null);
        else if (s.aislado) viewer.aislar(null);
        else if (mqMovil.matches && panelAbierto()) setPanel(false);
      }
    };
    if (!enLista) Object.assign(acciones, {
      arrowleft: () => viewer.girar(-Math.PI / 12), arrowright: () => viewer.girar(Math.PI / 12),
      arrowup: () => viewer.girar(0, .14), arrowdown: () => viewer.girar(0, -.14)
    });
    const f = acciones[k.toLowerCase()];
    if (f) { e.preventDefault(); f(); ocultarAyuda(); }
  });

  // ── Márgenes del encuadre según los paneles ────────────────────────────────────────────────────
  let primeraMedida = true;
  function medir() {
    if (!viewer || app.classList.contains('en-pelicula')) return;
    const W = app.clientWidth, H = app.clientHeight, movil = mqMovil.matches, abierto = panelAbierto();
    const der = !movil && abierto ? W - inspector.offsetLeft : 0;
    app.style.setProperty('--der', der + 'px');
    const dock = q('.dock'), pie = q('.pie');
    let t, b;
    if (movil) {
      t = q('.marca').getBoundingClientRect().bottom + 10;
      const accesos = q('.accesos-moviles');
      b = abierto ? H - inspector.offsetTop + 10 : H - (pie.offsetTop + accesos.offsetTop) + 12;
    } else {
      t = 98; b = H - (pie.offsetTop + dock.offsetTop) + 44;
    }
    viewer.setMargenes({l: movil ? 0 : 24, r: der ? der + 8 : (movil ? 0 : 24), t, b}, primeraMedida);
    primeraMedida = false;
  }
  window.addEventListener('resize', medir);
  app.addEventListener('scroll', () => { app.scrollTop = 0; app.scrollLeft = 0; }); // por si el foco intenta desplazarlo
  mqMovil.addEventListener('change', () => { if (mqMovil.matches) setPanel(false); else medir(); });

  // ── Integración con ChatGPT (window.openai): conserva la vista entre turnos ─────────────────────
  let guardarTimer;
  function guardar() {
    clearTimeout(guardarTimer);
    guardarTimer = setTimeout(() => {
      const host = window.openai; if (typeof host?.setWidgetState !== 'function') return;
      const c = viewer.camara;
      const r = host.setWidgetState({modelContent: {vista: nombreVista(c.vista)}, privateContent: {view: c.vista, yaw: c.a, elev: c.b, zoom: c.z}});
      if (r && r.catch) r.catch(() => {});
    }, 250);
  }
  function restaurar(st) {
    const p = st && st.privateContent; if (!p || !viewer.vistas.includes(p.view)) return false;
    viewer.irA(p.view, 0); viewer.fijarCamara({a: p.yaw, b: p.elev, z: p.zoom}); return true;
  }
  viewer.on('reposo', guardar);
  window.addEventListener('openai:set_globals', e => restaurar(e.detail?.globals?.widgetState));

  // ── Arranque ───────────────────────────────────────────────────────────────────────────────────
  setPanel(window.innerWidth >= 1100 && !mqMovil.matches, 'piezas');
  viewer.irA('closed', 0);
  if (!restaurar(window.openai?.widgetState)) viewer.intro();
  viewer.on('listo', () => requestAnimationFrame(() => { app.dataset.estado = 'listo'; }));
  viewer.on('perdido', () => {
    poster.hidden = false; canvas.hidden = true; app.dataset.estado = 'respaldo';
    ayuda.classList.remove('tenue'); ayuda.textContent = 'Se perdió el contexto WebGL. Recarga la página para volver al modelo interactivo.';
  });
}

mountUI(mountViewer(THREE, document.getElementById('horizontes-ebox')));
