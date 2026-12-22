// Imagen final del visor: la escena se pinta en HDR y pasa por oclusión ambiental, halo y revelado de película.
// También pone el piso del estudio (refleja el equipo y recibe su luz) y, con la cámara quieta, acumula
// muestras con la luz principal repartida en un área: sombras blandas y bordes limpios como en un render.
// view.js lo crea y le pide cada cuadro; rgb.js y pelicula.js solo aportan intensidades.
function crearImagen(T, {renderer, scene, camera, key}) {
  const tacto = matchMedia('(pointer: coarse)').matches;
  // Calidad: baja sola si el equipo no sostiene la animación. 0 = completa.
  const NIVELES = [
    {dprMin: 1.5, dprMax: 2, msaa: 4, reflejo: .5, ao: true, muestras: 48},
    {dprMin: 1, dprMax: 1.5, msaa: 4, reflejo: .34, ao: true, muestras: 24},
    {dprMin: 1, dprMax: 1, msaa: 2, reflejo: 0, ao: false, muestras: 12}
  ];
  let nivel = tacto ? 1 : 0, lentos = 0;
  const N = () => NIVELES[nivel];

  // ── Pasadas a pantalla completa ────────────────────────────────────────────────────────────────
  const vert = 'varying vec2 vUv;\nvoid main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pasada = (frag, uniforms = {}, extra = {}) => new T.ShaderMaterial({
    uniforms: {tMap: {value: null}, texel: {value: new T.Vector2()}, ...uniforms}, vertexShader: vert,
    fragmentShader: 'uniform sampler2D tMap;uniform vec2 texel;varying vec2 vUv;\n' + frag,
    depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, ...extra});
  const m = 'vec3 m(float x,float y){return texture2D(tMap,vUv+texel*vec2(x,y)).rgb;}\n';
  const tienda9 = '(m(-1.,-1.)+m(1.,-1.)+m(-1.,1.)+m(1.,1.)+2.*(m(0.,-1.)+m(0.,1.)+m(-1.,0.)+m(1.,0.))+4.*m(0.,0.))*.0625';

  // Oclusión: puntos en espiral alrededor de cada píxel; lo que asoma por encima de la superficie tapa luz.
  const oclusion = pasada(`uniform sampler2D tFondo;uniform mat4 inversa;uniform mat4 proy;uniform float giro,radio;uniform vec2 alto;
vec3 pos(vec2 uv){float z=texture2D(tFondo,uv).x;vec4 p=inversa*vec4(vec3(uv,z)*2.-1.,1.);return p.xyz/p.w;}
void main(){
  float z0=texture2D(tFondo,vUv).x;if(z0>=1.){gl_FragColor=vec4(1.,1e5,0.,1.);return;}
  vec3 p=pos(vUv);
  vec3 r=pos(vUv+vec2(alto.x,0.))-p,l=p-pos(vUv-vec2(alto.x,0.)),u=pos(vUv+vec2(0.,alto.y))-p,d=p-pos(vUv-vec2(0.,alto.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
  float azar=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+giro)*6.2831853;
  float suma=0.;
  for(int e=0;e<2;e++){
    float R=e==0?radio:radio*.22,s=0.;
    vec2 pr=vec2(proy[0][0],proy[1][1])*.5*R/-p.z;
    for(int i=0;i<9;i++){
      float k=(float(i)+.5)/9.,a=azar+float(i)*2.3999632+float(e);
      vec3 v=pos(vUv+vec2(cos(a),sin(a))*pr*sqrt(k))-p;
      float vv=dot(v,v),vn=dot(v,n)-.012*R;
      float f=max(1.-vv/(R*R),0.);
      s+=f*f*max(vn/sqrt(vv+.01*R*R),0.);
    }
    suma+=s/9.*(e==0?2.9:2.);
  }
  gl_FragColor=vec4(clamp(1.-suma,0.,1.),-p.z,0.,1.);
}`, {tFondo: {value: null}, inversa: {value: new T.Matrix4()}, proy: {value: new T.Matrix4()}, giro: {value: 0}, radio: {value: 46}, alto: {value: new T.Vector2()}});
  const suaviza = pasada(`void main(){vec2 c=texture2D(tMap,vUv).xy;float s=0.,w=0.;
  for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(tMap,vUv+(vec2(float(x),float(y))+.5)*texel).xy;float k=1./(.4+abs(q.y-c.y));s+=q.x*k;w+=k;}
  gl_FragColor=vec4(s/w,c.y,0.,1.);}`);

  // Une color y oclusión. Con la cámara quieta, `mezcla` promedia el resultado con lo acumulado (peso 1/n).
  const une = pasada(`uniform sampler2D tAo;uniform float fuerzaAo;
void main(){
  vec4 c=min(texture2D(tMap,vUv),vec4(64.));
  float ao=mix(1.,texture2D(tAo,vUv).x,fuerzaAo);
  ao=mix(ao,1.,smoothstep(.5,1.6,max(c.r,max(c.g,c.b)))); // lo que emite luz no se oscurece
  gl_FragColor=vec4(c.rgb*ao,clamp(c.a,0.,1.));
}`, {tAo: {value: null}, fuerzaAo: {value: 1}});
  const mezcla = pasada('void main(){gl_FragColor=texture2D(tMap,vUv);}', {},
    {blending: T.CustomBlending, blendSrc: T.ConstantAlphaFactor, blendDst: T.OneMinusConstantAlphaFactor, transparent: true});

  // Halo: umbral suave, cadena de mitades y vuelta sumando.
  const umbral = pasada(m + `uniform float corte,rodilla;
void main(){
  vec3 c=min((m(-1.,-1.)+m(1.,-1.)+m(-1.,1.)+m(1.,1.))*.25,vec3(24.));
  float l=max(c.r,max(c.g,c.b)),s=clamp(l-corte+rodilla,0.,2.*rodilla);s=s*s/(4.*rodilla+1e-4);
  gl_FragColor=vec4(c*max(s,l-corte)/max(l,1e-4),1.);
}`, {corte: {value: .95}, rodilla: {value: .45}});
  const baja = pasada(m + 'void main(){gl_FragColor=vec4((m(0.,0.)*4.+m(-1.,-1.)+m(1.,-1.)+m(-1.,1.)+m(1.,1.))*.125,1.);}');
  const sube = pasada(m + 'void main(){gl_FragColor=vec4(' + tienda9 + ',1.);}', {}, {blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true});

  // Revelado: ACES, grano fino que además rompe las bandas, y alfa premultiplicado sobre el fondo CSS.
  const revela = pasada(`uniform sampler2D tHalo;uniform float halo,crudo,azar,exposicion;uniform vec2 texelHalo;
vec3 h(float x,float y){return texture2D(tHalo,vUv+texelHalo*vec2(x,y)).rgb;}
vec3 aces(vec3 c){
  c*=exposicion/.6;
  c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
}
vec3 srgb(vec3 c){return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
void main(){
  vec4 c=texture2D(tMap,vUv);
  vec3 b=(h(-1.,-1.)+h(1.,-1.)+h(-1.,1.)+h(1.,1.)+2.*(h(0.,-1.)+h(0.,1.)+h(-1.,0.)+h(1.,0.))+4.*h(0.,0.))*.0625*halo;
  vec3 col=c.rgb+b*.42;
  col=crudo>.5?clamp(c.rgb+b*.12,0.,1.):srgb(aces(col)); // la radiografía ya viene en valores de pantalla
  float r=fract(52.9829189*fract(dot(gl_FragCoord.xy+azar*61.,vec2(.06711056,.00583715))))-.5;
  float a=max(c.a,max(col.r,max(col.g,col.b)));
  col+=r*.016*a*(1.-.6*dot(col,vec3(.333)));
  gl_FragColor=vec4(clamp(col,0.,1.),a);
}`, {tHalo: {value: null}, halo: {value: 0}, crudo: {value: 0}, azar: {value: 0}, exposicion: {value: 1.18}, texelHalo: {value: new T.Vector2()}});

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), une); quad.frustumCulled = false;
  const escenaPasada = new T.Scene(); escenaPasada.add(quad);
  const orto = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function aplicar(mat, desde, hacia) {
    quad.material = mat; mat.uniforms.tMap.value = desde.texture; mat.uniforms.texel.value.set(1 / desde.width, 1 / desde.height);
    renderer.setRenderTarget(hacia); renderer.render(escenaPasada, orto);
  }

  // ── Lienzos ────────────────────────────────────────────────────────────────────────────────────
  let hdr = null, aoA, aoB, unido, junta, reflejo = null, medida = ''; const mips = [];
  const tam = new T.Vector2();
  const HF = {type: T.HalfFloatType};
  function preparar() {
    renderer.getDrawingBufferSize(tam);
    const w = tam.x, h = tam.y, id = w + 'x' + h + '/' + nivel; if (id === medida) return; medida = id;
    for (const r of [hdr, aoA, aoB, unido, junta, reflejo, ...mips]) if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); }
    mips.length = 0;
    hdr = new T.WebGLRenderTarget(w, h, {...HF, samples: N().msaa, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType)});
    const w2 = Math.max(2, w >> 1), h2 = Math.max(2, h >> 1);
    aoA = new T.WebGLRenderTarget(w2, h2, {...HF, depthBuffer: false}); aoB = aoA.clone();
    unido = new T.WebGLRenderTarget(w, h, {...HF, depthBuffer: false}); junta = unido.clone();
    const k = N().reflejo || .1;
    reflejo = new T.WebGLRenderTarget(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)),
      {...HF, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter});
    piso.material.userData.u.tReflejo.value = reflejo.texture;
    const b = Math.min(.5, 1100 / Math.max(w, h));
    for (let i = 0, mw = Math.round(w * b), mh = Math.round(h * b); i < 6; i++) {
      mips.push(new T.WebGLRenderTarget(Math.max(1, mw), Math.max(1, mh), {...HF, depthBuffer: false})); mw >>= 1; mh >>= 1;
    }
  }

  // ── Piso: resina oscura satinada ───────────────────────────────────────────────────────────────
  // El reflejo pierde nitidez con la distancia al gabinete, como en un material real.
  const uPiso = {tReflejo: {value: null}, matReflejo: {value: new T.Matrix4()}, reflejo: {value: 1}, color: {value: 0}, visible: {value: 1}, caja: {value: new T.Vector2(212, 118)}};
  const matPiso = new T.MeshStandardMaterial({color: 0x2f3237, roughness: 1, metalness: 0, transparent: true, envMapIntensity: 0});
  matPiso.userData.u = uPiso;
  matPiso.onBeforeCompile = s => {
    Object.assign(s.uniforms, uPiso);
    s.vertexShader = 'varying vec3 vMundo;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvMundo=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D tReflejo;uniform mat4 matReflejo;uniform float reflejo,visible,color;uniform vec2 caja;varying vec3 vMundo;\n' + s.fragmentShader
      .replace('#include <opaque_fragment>', `
float lejos=length(max(abs(vMundo.xz)-caja,0.));
float borde=exp(-pow(length(vMundo.xz*vec2(.86,1.))/470.,2.2));
vec4 pr=matReflejo*vec4(vMundo,1.);vec2 uvR=pr.xy/pr.w;
float lod=1.2+4.6*smoothstep(0.,520.,lejos);
vec2 paso=exp2(lod)/vec2(textureSize(tReflejo,0))*.75;
float az=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;
vec3 rf=vec3(0.);
for(int i=0;i<6;i++){float a=az+float(i)*2.3999632;rf+=min(textureLod(tReflejo,uvR+vec2(cos(a),sin(a))*paso*sqrt((float(i)+.5)/6.),lod).rgb,vec3(6.));}
// El color que derrama el gabinete: lo que hay a media altura justo encima del borde más cercano.
vec4 pd=matReflejo*vec4(clamp(vMundo.x,-caja.x,caja.x),265.,clamp(vMundo.z,-caja.y,caja.y),1.);
vec3 derrame=min(textureLod(tReflejo,pd.xy/pd.w,5.2).rgb,vec3(2.))*exp(-lejos/300.);
float rasante=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
float espejo=.10+.52*pow(rasante,4.);
outgoingLight+=(rf/6.*espejo*(1.+1.2*color)+derrame*.25*(1.-color))*reflejo;
// Cada ventilador tiñe el piso con su color; el zócalo del gabinete le hace sombra de cerca.
#if NUM_POINT_LIGHTS > 0
vec3 bano=vec3(0.);
for(int i=0;i<NUM_POINT_LIGHTS;i++){vec3 d=pointLights[i].position+vViewPosition;float d2=dot(d,d);bano+=pointLights[i].color*max(dot(d,normal),0.)/(d2*sqrt(d2)+1e4);}
bano=max(mix(vec3(dot(bano,vec3(.3333))),bano,1.7),0.);
outgoingLight+=bano*.27*color*(.3+.7*smoothstep(0.,190.,lejos));
#endif
diffuseColor.a=borde*visible;
#include <opaque_fragment>`);
  };
  const piso = new T.Mesh(new T.PlaneGeometry(2400, 2400), matPiso);
  piso.rotation.x = -Math.PI / 2; piso.position.y = -.7; piso.receiveShadow = true; piso.renderOrder = -5; scene.add(piso);

  const espejo = new T.PerspectiveCamera(), mira = new T.Vector3();
  const sesgo = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function pintarReflejo(ocultos) {
    const y0 = piso.position.y;
    camera.updateMatrixWorld();
    espejo.position.copy(camera.position); espejo.position.y = 2 * y0 - camera.position.y;
    camera.getWorldDirection(mira).add(camera.position); mira.y = 2 * y0 - mira.y;
    espejo.up.set(0, 1, 0).applyQuaternion(camera.quaternion); espejo.up.y *= -1;
    espejo.lookAt(mira); espejo.near = camera.near; espejo.far = camera.far;
    espejo.projectionMatrix.copy(camera.projectionMatrix); espejo.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    espejo.updateMatrixWorld();
    uPiso.matReflejo.value.copy(sesgo).multiply(espejo.projectionMatrix).multiply(espejo.matrixWorldInverse);
    const antes = ocultos.map(o => o.visible); ocultos.forEach(o => { o.visible = false; });
    renderer.setRenderTarget(reflejo); renderer.render(scene, espejo);
    ocultos.forEach((o, i) => { o.visible = antes[i]; });
  }

  // ── Cuadro ─────────────────────────────────────────────────────────────────────────────────────
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const keyBase = key.position.clone(), lado = new T.Vector3(), arriba = new T.Vector3(), eje = new T.Vector3();
  eje.copy(keyBase).normalize(); lado.crossVectors(eje, new T.Vector3(0, 1, 0)).normalize(); arriba.crossVectors(lado, eje);
  // n: número de muestra con la cámara quieta (0 = cuadro normal). o: {piso, halo, led, crudo, contacto}
  function pintar(n, o) {
    preparar();
    const previo = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true;
    if (n) {
      // Corre la proyección menos de un píxel y mueve la luz principal dentro de un panel de 260 mm.
      camera.projectionMatrix.elements[8] += (halton(n, 2) - .5) * 2 / tam.x; camera.projectionMatrix.elements[9] += (halton(n, 3) - .5) * 2 / tam.y;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const r = 130 * Math.sqrt(halton(n, 5)), a = halton(n, 7) * Math.PI * 2;
      key.position.copy(keyBase).addScaledVector(lado, r * Math.cos(a)).addScaledVector(arriba, r * Math.sin(a));
      renderer.shadowMap.needsUpdate = true;
    } else if (!key.position.equals(keyBase)) { key.position.copy(keyBase); renderer.shadowMap.needsUpdate = true; }
    // Desde abajo del piso no hay piso: se desvanece al acercarse la cámara a su plano.
    const v = o.piso * Math.min(1, Math.max(0, (camera.position.y - 25) / 110));
    piso.visible = v > .004; uPiso.visible.value = v; uPiso.color.value = o.led; uPiso.reflejo.value = N().reflejo ? 1 : 0;
    if (piso.visible && N().reflejo) pintarReflejo([piso, o.contacto]);
    renderer.setRenderTarget(hdr); renderer.render(scene, camera);
    const conAo = N().ao && !o.crudo;
    if (conAo) {
      const u = oclusion.uniforms; u.tFondo.value = hdr.depthTexture; u.inversa.value.copy(camera.projectionMatrixInverse); u.proy.value.copy(camera.projectionMatrix);
      u.giro.value = halton(n, 11); u.alto.value.set(1 / tam.x, 1 / tam.y);
      aplicar(oclusion, hdr, aoA); aplicar(suaviza, aoA, aoB);
    }
    une.uniforms.tAo.value = aoB.texture; une.uniforms.fuerzaAo.value = conAo ? .92 : 0;
    aplicar(une, hdr, unido);
    let fin = unido;
    if (n) {
      renderer.autoClear = false; mezcla.blendAlpha = 1 / n; aplicar(mezcla, unido, junta); renderer.autoClear = true; fin = junta;
    }
    aplicar(umbral, fin, mips[0]);
    for (let i = 1; i < mips.length; i++) aplicar(baja, mips[i - 1], mips[i]);
    renderer.autoClear = false;
    for (let i = mips.length - 2; i >= 0; i--) aplicar(sube, mips[i + 1], mips[i]);
    renderer.autoClear = true;
    const u = revela.uniforms; u.tHalo.value = mips[0].texture; u.texelHalo.value.set(1 / mips[0].width, 1 / mips[0].height);
    u.halo.value = o.halo; u.crudo.value = o.crudo ? 1 : 0; u.azar.value = o.anima ? Math.random() : 0;
    aplicar(revela, fin, null);
    renderer.autoClear = auto; renderer.setRenderTarget(previo);
  }

  return {
    pintar, piso,
    get muestras() { return N().muestras; },
    dpr: d => Math.min(N().dprMax, Math.max(N().dprMin, d)),
    // Compila todo para el lienzo HDR sin congelar la página.
    async compilar() {
      preparar(); const previo = renderer.getRenderTarget(), v = piso.visible; piso.visible = true;
      renderer.setRenderTarget(hdr);
      const espera = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
      renderer.setRenderTarget(previo); piso.visible = v; await espera;
    },
    // Tiempo entre cuadros animados: si se sostiene bajo ~26 por segundo, baja un nivel.
    medir(s) {
      if (s > .3) return false; // pausa o pestaña en segundo plano
      lentos = Math.max(0, lentos + (s > .038 ? 1 : -1));
      if (lentos < 45 || nivel >= NIVELES.length - 1) return false;
      lentos = 0; nivel++; return true;
    }
  };
}
