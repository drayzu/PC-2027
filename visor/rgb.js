// Modo RGB: atenúa el estudio, enciende los aros ARGB (cada uno recorre el arcoíris), los G20A en rojo
// (una ola de brillo recorre sus tramos), los LED del ventilador del piso y la corona verde del GameMax.
// Derrama su color sobre las piezas cercanas con luces puntuales, hace girar los rotores y
// suma un halo propio: una pasada a baja resolución con umbral, una cadena de mipmaps y una mezcla aditiva.
// view.js lo crea con lo que devuelve buildEbox (rgb), le avisa en cada cuadro y le pide el halo al pintar.
function crearModoRgb(T, {renderer, scene, camera, rgb, parts, copias, estudio, quieto, aplicarBrillo}) {
  const K_ARGB = 2.1, K_ASPAS = .42, K_GAMMA = 3.4;      // brillo de los LED: aro, aspas opalinas y corona verde
  const I_ARGB = 2.2e4, I_GAMMA = 1.5e4;                 // candelas en mm: lo que alcanza a la GPU y la RAM
  const HALO = .6, GIRO = 8.5, GIRO_GABINETE = 50;       // halo y velocidades visuales de los rotores
  const mezclar = (a, b, k) => a + (b - a) * k, suave = k => k * k * (3 - 2 * k);
  const parteDe = m => parts.find(p => p.mats.includes(m));
  const afectadas = new Set();
  const registro = c => { const p = parteDe(c); if (p) afectadas.add(p); return {base: c.userData.base, orig: c.userData.base.emissive.clone()}; };

  const fans = rgb.ventiladores.map((v, i) => {
    const clones = v.mats.map(m => copias.get(m) || []);
    const parte = clones[0][0] && parteDe(clones[0][0]);
    const aspasOriginales = v.aspas || (v.tipo === 'argb' ? rgb.aspas : null);
    const aspas = aspasOriginales && parte ? (copias.get(aspasOriginales) || []).filter(c => parte.mats.includes(c)) : [];
    let barrido = null;
    if (v.barrido && parte) {
      const mat = (copias.get(v.barrido) || []).find(c => parte.mats.includes(c));
      parte.group.traverse(o => { if (o.isMesh && o.material === mat) barrido = {objeto: o, mat}; });
    }
    const luz = new T.PointLight(v.tipo === 'argb' ? 0xffffff : v.tipo === 'gamma' ? 0x62ff2e : 0xff2a1c, 0, 0, 2);
    luz.position.copy(v.centro).addScaledVector(v.normal, v.tipo === 'gamma' ? 32 : 72);
    const fichasAspas = aspas.map(c => ({...registro(c), material: c, color: c.color.clone()}));
    return {tipo: v.tipo, desfase: i * .29, segmentos: clones.map(l => l.map(registro)), aspas: fichasAspas, parte, barrido, luz, retardo: 0};
  });
  // Encendido escalonado (lo usa el modo película): primero la corona del GameMax, luego un ventilador tras otro.
  [...fans].sort((a, b) => (b.tipo === 'gamma') - (a.tipo === 'gamma')).forEach((f, i) => { f.orden = i; });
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
  const col = new T.Color(), tinteAspaG20a = new T.Color(0xf45c56);
  function aplicarEstudio() {
    const k = suave(mezcla);
    for (const {l, i} of luces) l.intensity = i * mezclar(1, .12, k) * (1 - penumbra);
    for (const {m, e} of entornos) m.envMapIntensity = e * mezclar(1, .3, k) * (1 - penumbra * .94);
    // Las luces puntuales entran la primera vez: así el modo estudio no paga su costo hasta que se usa.
    if (mezcla > 0) ponerLuces();
  }
  function ponerLuces() { if (!lucesPuestas) { lucesPuestas = true; for (const f of fans) scene.add(f.luz); } }
  function dibujarBarrido(f, nivelLed) {
    const {objeto, mat} = f.barrido;
    const k = quieto.matches || objeto.material !== mat ? 0 : suave(Math.max(0, (nivelLed - .18) / .82));
    const alfa = f.parte.alpha;
    const aspas = f.aspas[0];
    for (const r of f.aspas) r.material.opacity = r.base.opacity * alfa * (1 - .80 * k);
    objeto.visible = alfa * k > .003;
    mat.opacity = alfa * k;
    mat.color.copy(aspas.material.color);
    mat.emissive.copy(aspas.base.emissive);
  }
  function colorear() {
    const kTodos = suave(mezcla);
    for (const f of fans) {
      const k = kTodos * nivel(f);
      if (f.tipo === 'g20a') {
        // Rojo fijo; el brillo de cada tramo sube y baja, desfasado, como una ola que da la vuelta.
        let suma = 0;
        f.segmentos.forEach((lista, j) => {
          const ola = .55 + .45 * Math.sin(t * 2.4 - j * Math.PI / 2 + f.desfase * 6);
          suma += ola / 4;
          col.setRGB(1, .023, .036).multiplyScalar(K_ARGB * brillo * ola);
          for (const r of lista) r.base.emissive.copy(r.orig).lerp(col, k);
        });
        col.setRGB(.74,.021,.034).multiplyScalar((.55+.34*suma)*brillo);
        for (const r of f.aspas) {
          r.base.emissive.copy(r.orig).lerp(col, k);
          r.material.color.copy(r.color).lerp(tinteAspaG20a,k*.77);
        }
        f.luz.color.setRGB(1, .048, .049);
        f.luz.intensity = I_ARGB * .8 * k * brillo * (.6 + .4 * suma);
      } else if (f.tipo === 'rojo') {
        const intensidades = [3.0, .19, .33]; // LED de esquina, marco y aspas iluminadas
        f.segmentos.forEach((lista, i) => {
          col.setRGB(1, .029, .025).multiplyScalar(intensidades[i] * brillo);
          for (const r of lista) r.base.emissive.copy(r.orig).lerp(col, k);
        });
        f.luz.color.setRGB(1, .09, .055);
        f.luz.intensity = I_GAMMA * k * brillo;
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
      } else {
        for (const lista of f.segmentos) for (const r of lista) r.base.emissive.copy(r.orig).multiplyScalar(mezclar(1, K_GAMMA * brillo, k));
        f.luz.intensity = I_GAMMA * k * brillo;
      }
      if (f.barrido) dibujarBarrido(f, k);
    }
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
      for (const r of rgb.rotores) {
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
    get cantidad() { return fans.length; },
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
