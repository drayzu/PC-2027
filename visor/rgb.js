// Modo RGB: atenúa el estudio y anima un arcoíris en el GameMax y los siete ventiladores del gabinete.
// Derrama su color sobre las piezas cercanas con luces puntuales, hace girar los rotores y
// suma un halo propio: una pasada a baja resolución con umbral, una cadena de mipmaps y una mezcla aditiva.
// view.js lo crea con lo que devuelve buildEbox (rgb), le avisa en cada cuadro y le pide el halo al pintar.
function crearModoRgb(T, {renderer, scene, camera, rgb, parts, copias, estudio, quieto, aplicarBrillo, giraOtro = () => false}) {
  const K_ARGB = 2.1, K_ASPAS = .42, K_GAMMA = 2.35;     // brillo del marco, las aspas opalinas y el aro GameMax
  const I_ARGB = 2.2e4, I_GAMMA = 1.5e4;                 // candelas en mm: lo que alcanza a la GPU y la RAM
  const HALO = .6, GIRO = 8.5, GIRO_GABINETE = 50;       // halo y velocidades visuales de los rotores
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
  // tiempos: lista explícita (segundos, en el mismo orden); si no, base + orden · paso.
  function escalonar({base = .35, paso = .38, rampa: r = .45, tiempos = null} = {}) {
    for (const f of fans) f.retardo = tiempos ? tiempos[Math.min(f.orden, tiempos.length - 1)] : base + f.orden * paso;
    ultimoRetardo = Math.max(0, ...fans.map(f => f.retardo)); rampa = r;
  }
  escalonar();
  const nivel = f => escalon === null ? 1 : suave(Math.min(1, Math.max(0, (escalon - f.retardo) / rampa)));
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
    for (const {l, i} of luces) l.intensity = i * mezclar(1, .12, k) * (1 - penumbra);
    for (const {m, e} of entornos) m.envMapIntensity = e * mezclar(1, .3, k) * (1 - penumbra * .94);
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
    const kTodos = suave(mezcla);
    for (const f of fans) {
      const k = kTodos * nivel(f);
      const fase = (t * .10 + f.desfase) % 1;
      if (f.tipo === 'g20a') {
        for (const [i, offset] of fasesTiras.entries()) iluminar(f.segmentos[i], fase + offset, K_ARGB * .82, k);
        iluminar(f.segmentos[4], fase, 1.65, k);
        tono(tinteAspa, fase + .18);
        col.copy(tinteAspa).multiplyScalar(.54 * brillo);
        for (const r of f.aspas) {
          r.base.emissive.copy(r.orig).lerp(col, k);
          r.material.color.copy(r.color).lerp(tinteAspa, k * .62);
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
    if (logoGpu.length) iluminar(logoGpu, t * .10 + .63, 1.27, kTodos * nivel(ultimoVentilador));
    for (const p of afectadas) aplicarBrillo(p);
  }
  function paso(dt, transcurrido) {
    const cambio = mezcla !== meta;
    if (cambio) {
      mezcla = quieto.matches ? meta : meta > mezcla ? Math.min(meta, mezcla + transcurrido / subida) : Math.max(meta, mezcla - transcurrido / .6);
      aplicarEstudio();
    }
    if (mezcla <= 0 && !cambio) return false;
    if (escalon !== null) { escalon += transcurrido; if (escalon > ultimoRetardo + rampa + .2) escalon = null; }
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

  // ── Halo ───────────────────────────────────────────────────────────────────────────────────────
  const vert = 'varying vec2 vUv;\nvoid main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const tienda = 'uniform sampler2D tMap;uniform vec2 texel;varying vec2 vUv;\nvec3 m(float x,float y){return texture2D(tMap,vUv+texel*vec2(x,y)).rgb;}\n';
  const tienda9 = '(m(-1.,-1.)+m(1.,-1.)+m(-1.,1.)+m(1.,1.)+2.*(m(0.,-1.)+m(0.,1.)+m(-1.,0.)+m(1.,0.))+4.*m(0.,0.))*.0625';
  const pasada = (frag, extra = {}, uniforms = {}) => new T.ShaderMaterial({
    uniforms: {tMap: {value: null}, texel: {value: new T.Vector2()}, ...uniforms}, vertexShader: vert, fragmentShader: frag,
    depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, ...extra});
  const suma = {blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor};
  // Umbral suave sobre el promedio de cuatro muestras; se recorta lo muy intenso para que no parpadee.
  const umbral = pasada(tienda + `uniform float corte,rodilla;
void main(){
  vec3 c=min((m(-1.,-1.)+m(1.,-1.)+m(-1.,1.)+m(1.,1.))*.25,vec3(48.));
  float l=max(c.r,max(c.g,c.b)),s=clamp(l-corte+rodilla,0.,2.*rodilla);s=s*s/(4.*rodilla+1e-4);
  gl_FragColor=vec4(c*max(s,l-corte)/max(l,1e-4),1.);
}`, {}, {corte: {value: .95}, rodilla: {value: .45}});
  const baja = pasada(tienda + 'void main(){gl_FragColor=vec4((m(0.,0.)*4.+m(-1.,-1.)+m(1.,-1.)+m(-1.,1.)+m(1.,1.))*.125,1.);}');
  const sube = pasada(tienda + 'void main(){gl_FragColor=vec4(' + tienda9 + ',1.);}', suma);
  // Al lienzo: color premultiplicado y alfa igual al canal más fuerte, para que el halo se vea también
  // sobre el fondo transparente (el fondo del estudio es CSS, detrás del canvas).
  const alLienzo = pasada(tienda + `uniform float fuerza;
void main(){
  gl_FragColor=vec4(1.-exp(-` + tienda9 + `*fuerza),1.);
  #include <colorspace_fragment>
  gl_FragColor.a=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));
}`, {...suma, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor}, {fuerza: {value: 0}});
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), baja); quad.frustumCulled = false;
  const escenaPasada = new T.Scene(); escenaPasada.add(quad);
  const orto = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), tam = new T.Vector2();
  let fuente = null, medida = ''; const mips = [];
  function preparar() {
    renderer.getDrawingBufferSize(tam);
    const k = Math.min(.5, 1100 / Math.max(tam.x, tam.y, 1));
    const w = Math.max(8, Math.round(tam.x * k)), h = Math.max(8, Math.round(tam.y * k)), id = w + 'x' + h;
    if (id === medida) return; medida = id;
    if (fuente) fuente.dispose(); for (const r of mips) r.dispose(); mips.length = 0;
    fuente = new T.WebGLRenderTarget(w, h, {type: T.HalfFloatType});
    for (let i = 0, mw = w, mh = h; i < 5; i++) {
      mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1);
      mips.push(new T.WebGLRenderTarget(mw, mh, {type: T.HalfFloatType, depthBuffer: false}));
    }
  }
  function aplicar(mat, desde, hacia) {
    quad.material = mat; mat.uniforms.tMap.value = desde.texture; mat.uniforms.texel.value.set(1 / desde.width, 1 / desde.height);
    renderer.setRenderTarget(hacia); renderer.render(escenaPasada, orto);
  }
  // Se llama después de pintar la escena en el lienzo: la vuelve a pintar en lineal (HDR) a baja
  // resolución, extrae lo que brilla, lo difumina y lo suma encima.
  function pintar() {
    if (mezcla <= 0) return;
    preparar();
    const previo = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(fuente); renderer.render(scene, camera);
    aplicar(umbral, fuente, mips[0]);
    for (let i = 1; i < mips.length; i++) aplicar(baja, mips[i - 1], mips[i]);
    renderer.autoClear = false;
    for (let i = mips.length - 2; i >= 0; i--) aplicar(sube, mips[i + 1], mips[i]);
    alLienzo.uniforms.fuerza.value = HALO * suave(mezcla) * brillo;
    aplicar(alLienzo, mips[0], null);
    renderer.autoClear = auto; renderer.setRenderTarget(previo);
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
    get cantidad() { return encendidos.length; },
    get penumbra() { return penumbra; },
    set penumbra(v) { if (v !== penumbra) { penumbra = v; aplicarEstudio(); } },
    get brillo() { return brillo; },
    set brillo(v) { brillo = v; },
    // Suma ya las luces de los ventiladores (apagadas), para que los shaders no se recompilen a mitad de algo.
    prepararLuces: ponerLuces,
    // El halo pinta la escena en un búfer lineal sin tone mapping: three.js arma otro programa por material
    // para eso, y compilarlos todos en el primer cuadro del modo RGB congela la imagen un par de segundos.
    // Esto los compila antes (y las cuatro pasadas del halo), dentro del mismo compileAsync de quien llama.
    async compilarHalo() {
      ponerLuces(); preparar();
      const previo = renderer.getRenderTarget();
      const espera = [];
      const c = (esc, cam) => espera.push(renderer.compileAsync ? renderer.compileAsync(esc, cam) : Promise.resolve(renderer.compile(esc, cam)));
      renderer.setRenderTarget(fuente); c(scene, camera);
      for (const m of [umbral, baja, sube]) { quad.material = m; renderer.setRenderTarget(mips[0]); c(escenaPasada, orto); }
      quad.material = alLienzo; renderer.setRenderTarget(null); c(escenaPasada, orto);
      renderer.setRenderTarget(previo);
      await Promise.all(espera);
    },
    paso, pintar
  };
}
