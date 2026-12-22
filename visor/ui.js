// Interfaz del visor: vistas, lista de componentes, ficha técnica, selección, atajos,
// autorrotación, modo RGB, modo película, pantalla completa y captura. Usa la API que devuelve mountViewer (view.js).
function mountUI(viewer) {
  const app = document.getElementById('horizontes-ebox');
  const q = (s, r = app) => r.querySelector(s), qa = (s, r = app) => Array.from(r.querySelectorAll(s));
  const canvas = q('canvas'), poster = q('.respaldo-ebox'), ayuda = q('.ayuda-ebox');
  const inspector = q('.inspector'), lista = q('.lista-piezas'), etiqueta = q('.etiqueta-3d');
  const mqMovil = matchMedia('(max-width: 720px)'), mqTacto = matchMedia('(hover: none)');
  const mqQuieto = matchMedia('(prefers-reduced-motion: reduce)');
  const secciones = {piezas: q('#sec-piezas'), ficha: q('#sec-ficha'), aire: q('#sec-aire')};
  const MODULOS = {
    piezas: {titulo: 'Componentes', meta: mqTacto.matches ? 'Toca una pieza para verla en el modelo.' : 'Pasa el puntero sobre una pieza para verla en el modelo.'},
    ficha: {titulo: 'Ficha técnica', meta: 'Lo esencial del equipo, de un vistazo.'},
    aire: {titulo: 'Flujo de aire', meta: 'Simulación aproximada · cámara lenta ×15'}
  };
  const rielBtns = qa('.riel-btn[data-modulo]');

  // ── Módulos: el riel abre cada uno en el mismo panel (también sirve sin WebGL) ─────────────────
  let modulo = 'piezas', syncAire = () => {};
  function setModulo(nombre) {
    modulo = nombre;
    for (const [n, s] of Object.entries(secciones)) s.hidden = n !== nombre;
    q('#inspector-titulo').textContent = MODULOS[nombre].titulo;
    q('.inspector-meta').textContent = MODULOS[nombre].meta;
    sincronizarRiel();
  }
  const panelAbierto = () => app.dataset.panel === 'abierto';
  function setPanel(abierto, nombre) {
    if (nombre) setModulo(nombre);
    app.dataset.panel = abierto ? 'abierto' : 'cerrado';
    sincronizarRiel(); syncAire(); medir();
  }
  const alternarModulo = n => setPanel(!(panelAbierto() && modulo === n), n);
  function sincronizarRiel() {
    for (const b of rielBtns) b.setAttribute('aria-pressed', panelAbierto() && modulo === b.dataset.modulo);
  }
  for (const b of rielBtns) b.addEventListener('click', () => alternarModulo(b.dataset.modulo));
  q('[data-herr=cerrar-panel]').addEventListener('click', () => setPanel(false));

  // ── Ventana emergente: menú de opciones ────────────────────────────────────────────────────────
  const emergentes = {menu: [q('[data-herr=menu]'), q('.menu')]};
  function cerrarEmergentes(salvo) {
    for (const [n, [b, el]] of Object.entries(emergentes)) if (n !== salvo && !el.hidden) { el.hidden = true; b.setAttribute('aria-expanded', 'false'); }
  }
  function alternarEmergente(n) {
    const [b, el] = emergentes[n], abrir = el.hidden;
    cerrarEmergentes(n); el.hidden = !abrir; b.setAttribute('aria-expanded', abrir);
    if (abrir && n === 'menu') q('.menu-item:not([hidden])', el)?.focus({preventScroll: true});
  }
  emergentes.menu[0].addEventListener('click', () => alternarEmergente('menu'));
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.menu,[data-herr=menu]')) cerrarEmergentes();
  });
  q('.menu').addEventListener('click', e => { if (e.target.closest('.menu-item')) cerrarEmergentes(); });
  q('.menu').addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault(); e.stopPropagation();
    const items = qa('.menu-item', q('.menu')).filter(b => !b.hidden && b.offsetParent), i = items.indexOf(document.activeElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
  });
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
    for (const b of rielBtns) b.hidden = b.dataset.modulo !== 'ficha';
    q('.riel [data-herr=buscar]').hidden = true; q('.riel-sep').hidden = true;
    setPanel(!mqMovil.matches, 'ficha');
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
    if (/chasis|chassis|cristal|glass|tapa|gabinete|panel|antipolvo/i.test(s)) return 'gabinete';
    if (/ventilador|\bfan|xigmatek|g20a/i.test(s)) return 'aire';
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
    if (k && panelAbierto() && modulo === 'piezas') filas.get(k)?.scrollIntoView({block: 'nearest', behavior: mqQuieto.matches ? 'auto' : 'smooth'});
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
  // La cinta del dock trae las diez en orden (atajos 1–9 y 0).
  const chips = qa('.vistas [data-vista]');
  for (const b of chips) b.addEventListener('click', () => { viewer.irA(b.dataset.vista); ocultarAyuda(); cerrarEmergentes(); });
  const nombreVista = id => chips.find(b => b.dataset.vista === id)?.getAttribute('aria-label') || id;
  // Vistas ya recorridas en esta visita: pierden su punto.
  const recorridas = new Set();
  function marcarRecorrida(vista) {
    if (recorridas.has(vista)) return;
    recorridas.add(vista);
    for (const b of chips) b.classList.toggle('ya-vista', recorridas.has(b.dataset.vista));
  }

  // ── Estado del visor → interfaz ────────────────────────────────────────────────────────────────
  const aislado = q('.aislado');
  viewer.on('estado', s => {
    for (const b of chips) b.setAttribute('aria-pressed', b.dataset.vista === s.vista);
    marcarRecorrida(s.vista);
    app.classList.toggle('modo-rayos', s.vista === 'rayos');
    canvas.setAttribute('aria-label', 'Modelo tridimensional del PC-2027 en el Xigmatek Alphard. Vista: ' + nombreVista(s.vista) + '.');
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
    q('[data-herr=auto]').setAttribute('aria-checked', s.auto);
    q('[data-herr=rgb]').setAttribute('aria-pressed', s.rgb); app.classList.toggle('modo-rgb', s.rgb);
    app.classList.toggle('modo-aire', s.aire);
    actualizarEtiqueta(); medir();
  });
  q('[data-accion=salir-aislado]').addEventListener('click', () => viewer.aislar(null));

  // ── Etiqueta flotante: sigue al puntero o señala la pieza resaltada desde el panel ─────────────
  let sobrePuntero = null;
  function mostrarEtiqueta(texto, x, y, modo, color) {
    q('.etiqueta-texto', etiqueta).textContent = texto;
    etiqueta.classList.toggle('puntero', modo === 'puntero');
    etiqueta.style.setProperty('--c', color || 'var(--acento)');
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
  // Lectura de la cámara (esquina inferior izquierda): solo toca el DOM cuando cambia una cifra.
  const lectura = {a: q('[data-l=a]'), b: q('[data-l=b]'), z: q('[data-l=z]')}, lecturaPrev = {};
  function actualizarLectura() {
    const c = viewer.camara, g = r => Math.round(r * 180 / Math.PI);
    const a = String(((g(c.a) % 360) + 360) % 360).padStart(3, '0') + '°';
    const eb = g(c.b), b = (eb < 0 ? '−' : '+') + String(Math.abs(eb)).padStart(2, '0') + '°';
    const z = c.z.toFixed(2) + '×';
    for (const [k, v] of Object.entries({a, b, z})) if (lecturaPrev[k] !== v) { lecturaPrev[k] = v; lectura[k].textContent = v; }
  }
  viewer.on('cuadro', actualizarLectura);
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
    avisar(v ? 'RGB arcoíris encendido' : 'Luz de estudio');
  }
  herr('rgb').hidden = !viewer.tieneRgb; herr('rgb').addEventListener('click', alternarRgb);

  // Flujo de aire (aire.js): partículas que siguen el aire, temperatura del aire y de las piezas, y una
  // comparación de configuraciones de ventiladores.
  // La simulación corre mientras el módulo «Flujo de aire» está abierto.
  const panelAire = q('#sec-aire');
  const MODOS = {entra: 'Entra', sale: 'Sale', apagado: 'Apagado'}, SIGUIENTE = {entra: 'sale', sale: 'apagado', apagado: 'entra'};
  const cfm = v => Math.round(v) + ' CFM', grados = (v, d = 0) => v.toFixed(d).replace('.', ',') + ' °C';
  const nivel = (t, lim) => t >= lim ? 'alto' : t >= lim - 15 ? 'medio' : 'bien';
  syncAire = () => {
    if (!viewer.tieneAire || app.classList.contains('en-pelicula')) return;
    const v = panelAbierto() && modulo === 'aire';
    if (v === viewer.estado.aire) return;
    if (v && viewer.estado.vista === 'closed') viewer.irA('open');
    viewer.setAire(v);
    if (v) avisar('Azul es aire fresco · rojo es aire caliente');
  };
  const alternarAire = () => { if (viewer.tieneAire) alternarModulo('aire'); };
  q('.riel-btn[data-modulo=aire]').hidden = !viewer.tieneAire;
  if (viewer.tieneAire) {
    const ul = q('.aire-vents', panelAire);
    for (const v of viewer.aire.ventiladores) {
      const li = document.createElement('li'); li.dataset.id = v.id;
      li.innerHTML = '<span class="aire-nombre"></span><span class="aire-cfm"></span><span class="aire-dt"></span><button type="button" class="aire-modo"></button>';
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
    else if (b.dataset.corte != null) viewer.aire.setCorte(b.dataset.corte || null);
    else if (b.dataset.amb) viewer.aire.setAmbiente(viewer.aire.ambiente + +b.dataset.amb);
    else if (b.dataset.accion === 'comparar') viewer.aire.comparar();
    else if (b.dataset.config) { viewer.aire.usarConfiguracion(b.dataset.config); avisar('Configuración «' + q('.aire-cfg-nombre', b).textContent + '»'); }
    else if (b.classList.contains('aire-modo')) {
      const id = b.closest('li').dataset.id, v = viewer.aire.ventiladores.find(f => f.id === id);
      if (v) viewer.aire.setModo(id, SIGUIENTE[v.modo]);
    }
  });
  const rangoCorte = q('.aire-corte-pos input', panelAire);
  rangoCorte.addEventListener('input', () => {
    const b = q('[data-corte][aria-pressed=true]', panelAire);
    if (b && b.dataset.corte) viewer.aire.setCorte(b.dataset.corte, +rangoCorte.value);
  });
  viewer.on('aire', d => {
    const dato = n => q('[data-dato=' + n + ']', panelAire);
    for (const b of qa('[data-carga]', panelAire)) b.setAttribute('aria-pressed', b.dataset.carga === d.carga);
    dato('ambiente').textContent = grados(d.ambiente);
    const ct = d.corte;
    for (const b of qa('[data-corte]', panelAire)) b.setAttribute('aria-pressed', b.dataset.corte === (ct.cual || ''));
    q('.aire-corte-pos', panelAire).hidden = !ct.cual;
    if (ct.cual) {
      rangoCorte.value = ct.pos; rangoCorte.setAttribute('aria-valuetext', 'a ' + ct.mm + ' mm ' + ct.desde);
      dato('corte-mm').textContent = 'a ' + ct.mm + ' mm ' + ct.desde;
      dato('corte-media').textContent = ct.media == null ? '' : 'media +' + grados(ct.media, 1);
    }
    for (const k of ['cpu', 'gpu']) {
      const el = q('[data-pieza=' + k + ']', panelAire), p = d.piezas && d.piezas[k];
      q('strong', el).textContent = p ? grados(p.t) : '…';
      if (p) el.dataset.nivel = nivel(p.t, p.limite); else delete el.dataset.nivel;
      q('.aire-pieza-sub', el).textContent = p ? 'le llega aire a +' + grados(p.tin, 1) + ' · ' + cfm(p.cfm) + ' por sus aletas' : 'calculando…';
      const fan = q('.aire-pieza-fan', el);
      fan.textContent = !p ? '' : (p.ventilador < .02 ? 'Ventilador detenido' : 'Ventilador al ' + Math.round(p.ventilador * 100) + ' %')
        + (p.limitada ? ' · baja a ' + Math.round(p.potencia) + ' W' : '');
      fan.toggleAttribute('data-limita', !!(p && p.limitada));
    }
    for (const v of d.ventiladores) {
      const li = q('li[data-id="' + v.id + '"]', panelAire); if (!li) continue;
      li.dataset.modo = v.modo;
      const b = q('.aire-modo', li); b.textContent = MODOS[v.modo];
      b.setAttribute('aria-label', v.nombre + ': ' + MODOS[v.modo].toLowerCase() + '. Cambiar');
      // Caudal real del ventilador (con la presión del interior y su filtro); un apagado deja pasar aire.
      const c = v.cfm == null || Math.abs(v.cfm) < 1 ? '' : v.modo === 'apagado' ? (v.cfm > 0 ? 'entran ' : 'salen ') + cfm(Math.abs(v.cfm)) : cfm(Math.abs(v.cfm));
      q('.aire-cfm', li).textContent = c;
      q('.aire-dt', li).textContent = v.dT == null ? '' : '+' + grados(v.dT, 1);
    }
    const r = d.rendijas, pa = d.presion == null ? '' : ' · ' + (d.presion > 0 ? '+' : '−') + Math.abs(d.presion).toFixed(1).replace('.', ',') + ' Pa';
    dato('entra').textContent = d.entra == null ? '…' : cfm(d.entra);
    dato('sale').textContent = d.sale == null ? '…' : cfm(d.sale);
    dato('presion').textContent = r == null ? '…' : Math.abs(r) < 4 ? 'Equilibrada' + pa
      : r > 0 ? 'Positiva' + pa + ' · ' + cfm(r) + ' salen por rendijas' : 'Negativa' + pa + ' · ' + cfm(-r) + ' entran por rendijas';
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
    const v = enCompleta(); btnCompleta.setAttribute('aria-checked', v);
    q('span', btnCompleta).textContent = v ? 'Salir de pantalla completa' : 'Pantalla completa';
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
    g.fillText('PC-2027 · Xigmatek Alphard', 32 * s, lienzo.height - 50 * s);
    g.fillStyle = 'rgba(166,176,179,.85)'; g.font = '500 ' + 13 * s + 'px ' + fuente;
    g.fillText('Ryzen 5 5600X · Radeon RX 9070 GRE · 32 GB DDR4 · ' + nombreVista(viewer.estado.vista), 32 * s, lienzo.height - 28 * s);
    const raya = g.createLinearGradient(32 * s, 0, 62 * s, 0);
    raya.addColorStop(0, '#8aee55'); raya.addColorStop(.5, '#6cd5ff'); raya.addColorStop(1, '#b8a0ff');
    g.fillStyle = raya; g.fillRect(32 * s, lienzo.height - 86 * s, 30 * s, 2 * s);
    sobrePuntero = previo;
    const archivo = 'PC-2027 - ' + nombreVista(viewer.estado.vista).replace(/[^\p{L}\p{N} ]+/gu, '').trim() + '.png';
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
      panelAntes = panelAbierto() && modulo !== 'aire'; setPanel(false); elegir(null); resaltarDesdePanel(null);
      sobrePuntero = null; etiqueta.classList.remove('visible'); cerrarEmergentes();
      if (dialogo.open) dialogo.close();
      if (buscador.open) buscador.close();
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

  // ── Buscador (Ctrl K): piezas, vistas, módulos y acciones en un solo lugar ─────────────────────
  const buscador = q('.buscador'), entrada = q('input', buscador), resultados = q('.buscador-lista', buscador);
  const normal = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const icono = id => '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>';
  const ICONO_VISTA = {closed: 'v-closed', open: 'v-open', service: 'v-service', rear: 'v-rear', gpu: 'v-gpu', cooler: 'v-cooler', placa: 'i-capas', cableado: 'v-cableado', explosion: 'v-explosion', rayos: 'v-rayos', perfil: 'v-perfil', contrapicado: 'v-contrapicado', sinchasis: 'v-sinchasis'};
  function opciones() {
    const lista = [];
    for (const b of chips) lista.push({grupo: 'Vistas', titulo: b.getAttribute('aria-label'), extra: 'Vista ' + String(chips.indexOf(b) + 1).padStart(2, '0'), icono: ICONO_VISTA[b.dataset.vista] || 'v-closed', hacer: () => b.click()});
    for (const b of rielBtns) if (!b.hidden) lista.push({grupo: 'Módulos', titulo: MODULOS[b.dataset.modulo].titulo, extra: 'Panel', icono: q('use', b).getAttribute('href').slice(1), hacer: () => setPanel(true, b.dataset.modulo)});
    const acc = (titulo, id, extra, hacer, ok = true) => ok && lista.push({grupo: 'Acciones', titulo, extra, icono: id, hacer});
    acc('Ver la película del armado', 'i-play', 'V', () => pelicula && pelicula.iniciar(), !!pelicula);
    acc(viewer.estado.rgb ? 'Apagar el modo RGB' : 'Encender el modo RGB', 'i-rgb', 'L', alternarRgb, viewer.tieneRgb);
    acc(viewer.estado.auto ? 'Detener la autorrotación' : 'Autorrotación', 'i-orbita', 'A', alternarAuto);
    acc('Restablecer la vista', 'i-restablecer', 'R', restablecer);
    acc('Guardar captura PNG', 'i-camara', 'P', capturar);
    acc('Pantalla completa', 'i-expandir', 'F', alternarCompleta, puedeCompleta);
    acc('Atajos de teclado', 'i-teclado', '?', abrirAtajos, !mqTacto.matches);
    if (viewer.estado.aislado || viewer.estado.ocultas.size) acc('Mostrar todas las piezas', 'i-ojo', '', () => viewer.mostrarTodo());
    for (const [k, d] of info) lista.push({grupo: 'Piezas', titulo: d.titulo, extra: d.sub, icono: 'i-aislar', hacer: () => { elegir(k); viewer.enfocar([k]); }});
    return lista;
  }
  let todas = [], visibles = [], marcada = 0;
  function pintarResultados() {
    const t = normal(entrada.value.trim()).split(/\s+/).filter(Boolean);
    visibles = todas.filter(o => { const h = normal(o.titulo + ' ' + o.extra + ' ' + o.grupo); return t.every(p => h.includes(p)); });
    if (!t.length) visibles = visibles.filter(o => o.grupo !== 'Piezas').concat(visibles.filter(o => o.grupo === 'Piezas').slice(0, 6));
    marcada = Math.min(marcada, Math.max(0, visibles.length - 1));
    resultados.textContent = '';
    if (!visibles.length) { resultados.innerHTML = '<li class="buscador-vacio">Nada coincide con «' + entrada.value.replace(/[<&>]/g, '') + '».</li>'; return; }
    let grupo = null;
    visibles.forEach((o, i) => {
      if (o.grupo !== grupo) { grupo = o.grupo; const g = document.createElement('li'); g.className = 'buscador-grupo'; g.setAttribute('role', 'presentation'); g.textContent = grupo; resultados.append(g); }
      const li = document.createElement('li');
      li.className = 'buscador-item'; li.id = 'opcion-' + i; li.setAttribute('role', 'option'); li.dataset.i = i;
      li.innerHTML = icono(o.icono) + '<b></b><small></small>';
      q('b', li).textContent = o.titulo; q('small', li).textContent = o.extra;
      resultados.append(li);
    });
    marcar(marcada);
  }
  function marcar(i) {
    marcada = i;
    for (const li of qa('.buscador-item', resultados)) li.setAttribute('aria-selected', +li.dataset.i === i);
    const li = q('#opcion-' + i, resultados);
    if (li) { entrada.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({block: 'nearest'}); }
  }
  function ejecutar(i) { const o = visibles[i]; if (!o) return; buscador.close(); o.hacer(); ocultarAyuda(); }
  function abrirBuscador() {
    if (buscador.open || app.classList.contains('en-pelicula')) return;
    cerrarEmergentes(); if (dialogo.open) dialogo.close();
    todas = opciones(); entrada.value = ''; marcada = 0; pintarResultados();
    buscador.showModal(); entrada.focus();
  }
  q('.riel [data-herr=buscar]').addEventListener('click', abrirBuscador);
  entrada.addEventListener('input', () => { marcada = 0; pintarResultados(); });
  entrada.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (visibles.length) marcar((marcada + (e.key === 'ArrowDown' ? 1 : visibles.length - 1)) % visibles.length); }
    else if (e.key === 'Enter') { e.preventDefault(); ejecutar(marcada); }
  });
  resultados.addEventListener('click', e => { const li = e.target.closest('.buscador-item'); if (li) ejecutar(+li.dataset.i); });
  resultados.addEventListener('pointermove', e => { const li = e.target.closest('.buscador-item'); if (li && +li.dataset.i !== marcada) marcar(+li.dataset.i); });
  buscador.addEventListener('click', e => { if (e.target === buscador) buscador.close(); });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); buscador.open ? buscador.close() : abrirBuscador(); return; }
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || dialogo.open || buscador.open) return;
    if (e.key === 'Escape' && !q('.menu').hidden) {
      cerrarEmergentes(); e.preventDefault();
      q('[data-herr=menu]').focus({preventScroll: true}); return;
    }
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    const k = e.key, enLista = e.target.closest && e.target.closest('.lista-piezas,.menu');
    if (/^[0-9]$/.test(k)) { const b = chips[k === '0' ? 9 : +k - 1]; if (b) { e.preventDefault(); b.click(); } return; }
    const acciones = {
      a: alternarAuto, l: alternarRgb, w: alternarAire, v: () => pelicula && pelicula.iniciar(), r: restablecer, p: capturar, f: alternarCompleta,
      i: () => setPanel(!panelAbierto()),
      c: () => alternarModulo('piezas'),
      e: () => alternarModulo('ficha'),
      '/': abrirBuscador,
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
    if (!enLista && FLECHAS[k]) {
      e.preventDefault();
      if (!e.repeat) { flechas.add(k); giroFlechas(); ocultarAyuda(); }
      return;
    }
    const f = acciones[k.toLowerCase()];
    if (f) { e.preventDefault(); f(); ocultarAyuda(); }
  });
  // Flechas: se gira mientras estén pulsadas (ver giroTeclas en el motor).
  const FLECHAS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}, flechas = new Set();
  function giroFlechas() {
    let a = 0, b = 0;
    for (const k of flechas) { a += FLECHAS[k][0]; b += FLECHAS[k][1]; }
    viewer.giroTeclas(a, b);
  }
  document.addEventListener('keyup', e => { if (flechas.delete(e.key)) giroFlechas(); });
  window.addEventListener('blur', () => { if (flechas.size) { flechas.clear(); giroFlechas(); } });

  // ── Márgenes del encuadre según los paneles ────────────────────────────────────────────────────
  let primeraMedida = true;
  function medir() {
    if (!viewer || app.classList.contains('en-pelicula')) return;
    const W = app.clientWidth, H = app.clientHeight, movil = mqMovil.matches, abierto = panelAbierto();
    const der = !movil && abierto ? W - inspector.offsetLeft : 0;
    app.style.setProperty('--der', der + 'px');
    const dock = q('.dock'), pie = q('.pie'), riel = q('.riel');
    let t, b, l;
    if (movil) {
      t = q('.marca').getBoundingClientRect().bottom + 10;
      b = abierto ? H - inspector.offsetTop + 10 : H - riel.offsetTop + 12;
      l = 0;
    } else {
      t = 104; b = H - (pie.offsetTop + dock.offsetTop) + 40;
      l = riel.offsetLeft + riel.offsetWidth + 8;
    }
    viewer.setMargenes({l, r: der ? der + 8 : (movil ? 0 : l), t, b}, primeraMedida);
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
  setPanel(false, 'piezas');
  viewer.irA('closed', 0);
  viewer.preparar().then(() => {
    if (restaurar(window.openai?.widgetState)) return;
    app.classList.add('entrada'); viewer.intro();
    setTimeout(() => app.classList.remove('entrada'), 6500);
  });
  viewer.on('listo', () => requestAnimationFrame(() => { app.dataset.estado = 'listo'; }));
  viewer.on('perdido', () => {
    poster.hidden = false; canvas.hidden = true; app.dataset.estado = 'respaldo';
    ayuda.classList.remove('tenue'); ayuda.textContent = 'Se perdió el contexto WebGL. Recarga la página para volver al modelo interactivo.';
  });
}

mountUI(mountViewer(THREE, document.getElementById('horizontes-ebox')));
