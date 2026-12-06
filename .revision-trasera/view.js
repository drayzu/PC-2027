function mountViewer(T) {
  const container=document.getElementById('horizontes-ebox');
  const stage=container.querySelector('.escena-ebox'), canvas=stage.querySelector('canvas');
  const poster=stage.querySelector('img');
  const select=container.querySelector('select'),help=container.querySelector('.ayuda-ebox');
  let renderer;
  try {renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});}
  catch(err) {
    poster.hidden=false;canvas.hidden=true;
    container.querySelector('.mandos-ebox').hidden=true;help.textContent='Vista renderizada del montaje. El modo interactivo necesita WebGL.';return;
  }
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.0;renderer.setClearColor(0x000000,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,1,6500);
  const {root,pieces}=buildEbox(T);scene.add(root);
  // A floating-point studio environment supplies broad gradients in reflective metal and glass.
  const W=192,H=96,data=new Float32Array(W*H*4);
  const boxes=[[-2.02,.65,.50,.59,4.8,[.95,.98,1.0]],[.65,.36,.38,.66,3.8,[1,.93,.86]],[2.68,.47,.19,.7,4.2,[.79,.90,1]],[-.25,1.19,1.1,.15,3.1,[1,1,1]]];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const lon=(x/W-.5)*Math.PI*2,lat=(y/H-.5)*Math.PI;
    const color=[.115+.08*Math.sin(lat),.126+.08*Math.sin(lat),.143+.08*Math.sin(lat)];
    for(const [a,b,sw,sh,energy,hue] of boxes){
      const delta=Math.atan2(Math.sin(lon-a),Math.cos(lon-a));
      const light=energy*Math.exp(-Math.pow(delta/sw,6)-Math.pow((lat-b)/sh,6));
      for(let i=0;i<3;i++)color[i]+=light*hue[i];
    }
    data.set([...color,1],(y*W+x)*4);
  }
  const env=new T.DataTexture(data,W,H,T.RGBAFormat,T.FloatType);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
  const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(env).texture;pm.dispose();env.dispose();
  scene.add(new T.HemisphereLight(0xf3f7ff,0x979080,.57));
  function direct(x,y,z,color,energy){
    const l=new T.DirectionalLight(color,energy);l.position.set(x,y,z);l.target.position.set(0,145,0);scene.add(l,l.target);return l;
  }
  const key=direct(330,510,540,0xfff5e9,1.75);key.castShadow=true;key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-278,right:278,top:275,bottom:-275,near:90,far:1180});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.50;key.shadow.bias=-.00018;
  direct(-320,340,160,0xdce9ff,.98);direct(190,260,-430,0xe3edff,.85);
  const shadeCanvas=document.createElement('canvas');shadeCanvas.width=256;shadeCanvas.height=256;
  const ctx=shadeCanvas.getContext('2d'),img=ctx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const u=(x-128)/128,v=(y-128)/128;
    const distance=Math.pow(Math.pow(Math.abs(u),4)+Math.pow(Math.abs(v),4),.25);
    img.data[(y*256+x)*4+3]=Math.round(103*Math.exp(-Math.pow(distance/.76,5)));
  }
  ctx.putImageData(img,0,0);const shadow=new T.Mesh(new T.PlaneGeometry(538,439),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,toneMapped:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(-5,-.3,-3);scene.add(shadow);
  const views={
    closed:{t:[0,155,0],a:.74,b:.237,f:463,w:480},
    open:{t:[-13,158,10],a:.59,b:.12,f:386,w:458},
    service:{t:[-9,157,-41],a:-2.96,b:.13,f:392,w:433},
    gpu:{t:[-15,117,33],a:.28,b:-.88,f:219,w:350},
    cooler:{t:[-49,211,49],a:1.06,b:.33,f:205,w:219}
  };
  let view='closed',yaw=0,elev=0,zoom=1,scheduled=false;
  const target=new T.Vector3();
  function draw(){
    scheduled=false;const rect=stage.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    camera.aspect=rect.width/rect.height;
    const p=views[view],h=Math.max(p.f,p.w/camera.aspect)/zoom,r=h/(2*Math.tan(Math.PI/15)); // half of 24 degrees
    target.set(...p.t);
    camera.position.set(target.x+r*Math.sin(yaw)*Math.cos(elev),target.y+r*Math.sin(elev),target.z+r*Math.cos(yaw)*Math.cos(elev));
    camera.lookAt(target);camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(rect.width,rect.height,false);
    renderer.render(scene,camera);
  }
  function requestDraw(){if(!scheduled){scheduled=true;requestAnimationFrame(draw);}}
  function choose(id) {
    if(!views[id])id='closed';view=id;select.value=id;
    yaw=views[id].a;elev=views[id].b;zoom=1;
    const isolated=id==='gpu'||id==='cooler';
    for(const [key,g] of Object.entries(pieces))g.visible=isolated?key===id:true;
    if(id==='open'){pieces.glassSide.visible=false;pieces.glassFront.visible=false;}
    if(id==='service')pieces.service.visible=false;
    poster.hidden=!(id==='closed'&&poster.hasAttribute('src'));
    shadow.visible=!isolated;renderer.shadowMap.needsUpdate=true;requestDraw();
  }
  const limit=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  function save(){
    const host=window.openai;if(typeof host?.setWidgetState==='function')host.setWidgetState({modelContent:{vista:select.selectedOptions[0].textContent},privateContent:{view,yaw,elev,zoom}}).catch(()=>{});
  }
  function restore(s){
    const p=s?.privateContent;if(!p||!views[p.view])return;
    choose(p.view);
    if(Number.isFinite(p.yaw))yaw=p.yaw;if(Number.isFinite(p.elev))elev=limit(p.elev,-1.48,1.48);
    if(Number.isFinite(p.zoom))zoom=limit(p.zoom,.55,3.8);
    if(yaw!==views[view].a||elev!==views[view].b||zoom!==1)poster.hidden=true;
    requestDraw();
  }
  choose('closed');restore(window.openai?.widgetState);
  window.addEventListener('openai:set_globals',e=>restore(e.detail?.globals?.widgetState));
  select.addEventListener('change',()=>{choose(select.value);save();});
  const pointers=new Map();let pinch=0;
  const span=()=>{const [a,b]=Array.from(pointers.values());return Math.hypot(a.x-b.x,a.y-b.y);};
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2)pinch=span();});
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;poster.hidden=true;
    if(pointers.size===2){const next=span();if(pinch>2&&next>2)zoom=limit(zoom*next/pinch,.55,3.8);pinch=next;}
    else {yaw-=dx*.009;elev=limit(elev+dy*.008,-1.48,1.48);}requestDraw();
  });
  function up(e){if(pointers.delete(e.pointerId)){pinch=0;save();}}
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  let wheelTimer;
  canvas.addEventListener('wheel',e=>{e.preventDefault();poster.hidden=true;zoom=limit(zoom*Math.exp(-e.deltaY*.00115),.55,3.8);requestDraw();clearTimeout(wheelTimer);wheelTimer=setTimeout(save,220);},{passive:false});
  for(const b of container.querySelectorAll('[data-op]'))b.addEventListener('click',()=>{
    poster.hidden=true;const op=b.dataset.op;if(op==='left')yaw-=Math.PI/8;else if(op==='right')yaw+=Math.PI/8;else zoom=limit(zoom*(op==='in'?1.2:1/1.2),.55,3.8);
    requestDraw();save();
  });
  new ResizeObserver(requestDraw).observe(stage);
}

mountViewer(THREE);
