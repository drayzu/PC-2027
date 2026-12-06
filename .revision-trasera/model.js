// Dimensions in millimetres. X runs rear to front, Y up, Z towards the side glass.
function buildEbox(T) {
  const root = new T.Group();
  root.name = 'ESGaming EBOX270-D1';
  const pieces = {};
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const tau = Math.PI * 2;
  let seed = 270560;
  function random() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }
  function part(id,name) {
    const g = new T.Group(); g.name = name; pieces[id] = g; root.add(g); return g;
  }
  function material(name,color,metalness=0,roughness=.45,extra={}) {
    const m = new T.MeshStandardMaterial({color,metalness,roughness,...extra}); m.name = name; return m;
  }
  const steel = material('Acero pintado · grafito',0x1b1e23,.25,.38);
  const satin = material('Aluminio anodizado',0x33373c,.64,.32);
  const abs = material('ABS negro',0x202328,.08,.36);
  const rubber = material('Goma negra',0x16181b,.0,.73);
  const dark = material('Interior · antracita',0x171b20,.28,.55);
  const silver = material('Aluminio cepillado',0xb8c1c7,.83,.29);
  const tin = material('Estaño y acero',0x82878e,.76,.32);
  const copper = material('Cobre de los heatpipes',0xc87546,.82,.23);
  const nickel = material('Herrajes niquelados',0xb2bac2,.85,.22);
  const gold = material('Contactos dorados',0xbb9959,.73,.32);
  const pcb = material('PCB · máscara de soldadura',0x242a29,.14,.46);
  const chip = material('Encapsulado de silicio',0x292b30,.04,.64);
  const green = material('GameMax · LED verde',0x77e843,.05,.28,{emissive:0x56e721,emissiveIntensity:1.0});
  const frost = material('Aspas opalinas ARGB',0xf6f8ff,.08,.42,{vertexColors:true, emissive:0x342d43,emissiveIntensity:.19, side:T.DoubleSide});
  const blackBlade = material('Rotor · polímero negro',0x373c41,.22,.31,{side:T.DoubleSide});
  const gammaBlade = material('GameMax · aspas ahumadas',0x373c38,.19,.28,{side:T.DoubleSide});
  const glass = material('Cristal templado · ahumado',0x778c95,.25,.09,{transparent:true,opacity:.105,depthWrite:false,side:T.FrontSide});
  const glassEdge = material('Canto de vidrio pulido',0x466867,.48,.16);
  const cavity = material('Hueco · negro profundo',0x07080a,0,.92);
  const knurl = material('Tornillo moleteado · negro',0x2a2e33,.72,.4);
  function mesh(g,geometry,m,x=0,y=0,z=0) {
    const ob = new T.Mesh(geometry,m); ob.position.set(x,y,z); g.add(ob); return ob;
  }
  const geoCache = new Map();
  function roundedGeometry(w,h,d,b) {
    const key = [w,h,d,b].join('/'); if(geoCache.has(key)) return geoCache.get(key);
    let geo;
    if (!b) geo = new T.BoxGeometry(w,h,d);
    else {
      b = Math.min(b,w/2*.98,h/2*.98,d/2*.98);
      geo = new T.BoxGeometry(2,2,2,5,5,5);
      const p=geo.attributes.position, n=geo.attributes.normal;
      for(let i=0;i<p.count;i++){
        const q=[p.getX(i),p.getY(i),p.getZ(i)];
        const normal = V(...q.map(v=>Math.sign(v)*Math.max(0,(Math.abs(v)-.201)/.799))).normalize();
        n.setXYZ(i,normal.x,normal.y,normal.z);
        p.setXYZ(i,Math.sign(q[0])*(w/2-b)+normal.x*b,Math.sign(q[1])*(h/2-b)+normal.y*b,Math.sign(q[2])*(d/2-b)+normal.z*b);
      }
    }
    geoCache.set(key,geo); return geo;
  }
  const box=(g,x,y,z,w,h,d,m=steel,b=0)=>mesh(g,roundedGeometry(w,h,d,b),m,x,y,z);
  function cyl(g,x,y,z,r,length,m,axis='y',segments=32,r2=r) {
    const key=['c',r,r2,length,segments].join('/');
    if(!geoCache.has(key))geoCache.set(key,new T.CylinderGeometry(r,r2,length,segments));
    const obj=mesh(g,geoCache.get(key),m,x,y,z);
    if(axis==='z')obj.rotation.x=Math.PI/2;
    if(axis==='x')obj.rotation.z=-Math.PI/2;
    return obj;
  }
  function group(g,x,y,z,face='z') {
    const sub=new T.Group();sub.position.set(x,y,z);
    if(face==='up')sub.rotation.x=-Math.PI/2;
    if(face==='down')sub.rotation.x=Math.PI/2;
    if(face==='front')sub.rotation.y=Math.PI/2;
    if(face==='rear')sub.rotation.y=-Math.PI/2;
    if(face==='back')sub.rotation.y=Math.PI;
    g.add(sub);return sub;
  }
  function tube(g,points,r,m,steps=26,sides=8) {
    const curve = new T.CatmullRomCurve3(points.map(a=>V(...a)),false,'centripetal');
    return mesh(g,new T.TubeGeometry(curve,steps,r,sides,false),m);
  }
  function rod(g,a,b,r,m,sides=12) {
    const av=V(...a), bv=V(...b),delta=bv.clone().sub(av),p=av.add(bv).multiplyScalar(.5);
    const o=cyl(g,p.x,p.y,p.z,r,delta.length(),m,'y',sides);
    o.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());return o;
  }
  function ring(g,x,y,z,r,b,m) {
    return mesh(g,new T.TorusGeometry(r,b,7,80),m,x,y,z);
  }
  function screw(g,x,y,z,r=2) {
    cyl(g,x,y,z,r,.7,tin,'z',16);
    const a=box(g,x,y,z+.38,r*1.2,.46,.15,dark);a.rotation.z=.6;
    const b=box(g,x,y,z+.39,.46,r*1.2,.15,dark);b.rotation.z=.6;
  }
  function texture(w,h,paint) {
    const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
  }
  function plane(g,x,y,z,w,h,m) {return mesh(g,new T.PlaneGeometry(w,h),m,x,y,z);}
  function label(g,x,y,z,w,h,str,color='#d2d8d9',weight=700,bg=null) {
    const tex=texture(768,128,(a,W,H)=>{
      if(bg){a.fillStyle=bg;a.fillRect(0,0,W,H);}
      a.fillStyle=color;a.textBaseline='middle';a.textAlign='center';
      a.font=weight+' 94px Arial';const width=a.measureText(str).width;
      a.translate(W/2,H/2+3);a.scale((W*.96)/Math.max(width,1),1);a.fillText(str,0,0);
    });
    const m=material(str,0xffffff,.06,.46,{map:tex,alphaTest:.40});
    return plane(g,x,y,z,w,h,m);
  }
  function badge(g,x,y,z,r,str) {
    cyl(g,x,y,z,r,.8,abs,'z',48);
    ring(g,x,y,z+.46,r*.89,.3,tin);
    label(g,x,y,z+.49,r*1.52,r*.51,str,'#ced3d3');
  }
  // Apertures are transparent, including in the exported glTF. UVs use a millimetre pitch.
  const perforatedTex=texture(128,222,(a,W,H)=>{
    a.fillStyle='#bfc3c6';a.fillRect(0,0,W,H);a.globalCompositeOperation='destination-out';
    for(const [x,y] of [[0,0],[W,0],[W/2,H/2],[0,H],[W,H]]){
      a.beginPath();a.arc(x,y,W*.383,0,tau);a.fill();
    }
  });
  perforatedTex.wrapS=perforatedTex.wrapT=T.RepeatWrapping;
  const meshMat=material('Filtro perforado de acero',0x34383c,.58,.44,{map:perforatedTex,alphaTest:.48,side:T.DoubleSide});
  // Same lattice with hexagonal cells, for the power supply's honeycomb vent.
  const honeyTex=texture(128,222,(a,W,H)=>{
    a.fillStyle='#c4c8cb';a.fillRect(0,0,W,H);a.globalCompositeOperation='destination-out';
    for(const [x,y] of [[0,0],[W,0],[W/2,H/2],[0,H],[W,H]]){
      a.beginPath();for(let k=0;k<6;k++){const t=Math.PI/6+k*Math.PI/3;a.lineTo(x+Math.cos(t)*W*.5,y+Math.sin(t)*W*.5);}a.closePath();a.fill();
    }
  });
  honeyTex.wrapS=honeyTex.wrapT=T.RepeatWrapping;
  const honeyMat=material('Rejilla hexagonal · fuente',0x41464c,.66,.38,{map:honeyTex,alphaTest:.48,side:T.DoubleSide});
  // CPU cooler: stamped aluminium fins (more matte than a machined part), a dark core that reads as the
  // shadow at the bottom of each slot, and a brushed top fin whose roughness map carries fine streaks
  // along its long side. Some diffuse is kept so the aluminium never turns into a black mirror.
  let grain=270;const rnd=()=>(grain=(grain*1664525+1013904223)>>>0)/4294967296; // own stream: random() stays untouched
  const brushedTex=texture(256,256,(a,W,H)=>{
    a.fillStyle='#c8c8c8';a.fillRect(0,0,W,H);
    for(let i=0;i<1800;i++){
      const x=rnd()*W,len=50+rnd()*200,y=rnd()*H-len/2,w=.5+rnd()*.9,v=150+rnd()*105|0;
      a.fillStyle='rgba('+v+','+v+','+v+','+(.2+rnd()*.4).toFixed(2)+')';
      for(const dy of [-H,0,H])a.fillRect(x,y+dy,w,len);
    }
  });
  brushedTex.colorSpace=T.NoColorSpace;brushedTex.wrapS=brushedTex.wrapT=T.RepeatWrapping;brushedTex.repeat.set(1/40,1/90);
  const brushed=material('Aluminio cepillado · tapa del disipador',0xd3d8dc,.84,.6,{roughnessMap:brushedTex});
  const finMetal=material('Aletas de aluminio estampado',0xaab1b6,.82,.45);
  const finShadow=material('Fondo entre aletas',0x111416,.35,.78);
  function grille(g,x,y,z,w,h,pitch,orientation='z',m=meshMat) {
    const frame=group(g,x,y,z,orientation);const o=plane(frame,0,0,0,w,h,m);
    const uv=o.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/pitch,uv.getY(i)*h/(pitch*Math.sqrt(3)));
  }
  function trim(g,x,y,z,w,h,band,depth,m=steel) {
    box(g,x,y+h/2-band/2,z,w,band,depth,m,.6);
    box(g,x,y-h/2+band/2,z,w,band,depth,m,.6);
    for(const s of [-1,1])box(g,x+s*(w/2-band/2),y,z,band,h-2*band,depth,m,.6);
  }
  function polygon(g,points,z,thickness,m) {
    const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
    const geo=new T.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:false,curveSegments:4});
    return mesh(g,geo,m,0,0,z);
  }
  // Same as polygon, with the outline given around (x,y).
  function poly(g,points,x,y,z,thickness,m) {return polygon(g,points.map(([u,v])=>[x+u,y+v]),z,thickness,m);}
  function rrect(x0,y0,x1,y1,r=1.5,n=4) {
    const pts=[];
    for(const [cx,cy,a0] of [[x1-r,y0+r,-Math.PI/2],[x1-r,y1-r,0],[x0+r,y1-r,Math.PI/2],[x0+r,y0+r,Math.PI]])
      for(let i=0;i<=n;i++){const a=a0+i*Math.PI/(2*n);pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}
    return pts;
  }
  // A flat sheet with real cut-outs, extruded towards +z of its group.
  function sheet(g,outline,holes,z,thickness,m) {
    const path=(P,pts)=>{pts.forEach(([u,v],i)=>i?P.lineTo(u,v):P.moveTo(u,v));P.closePath();return P;};
    const s=path(new T.Shape(),outline);for(const h of holes)s.holes.push(path(new T.Path(),h));
    return mesh(g,new T.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:false,curveSegments:8}),m,0,0,z);
  }
  function arcDisc(g,x,y,z,r,length,m,a0,a1) {
    const o=mesh(g,new T.CylinderGeometry(r,r,length,24,1,false,a0,a1-a0),m,x,y,z);o.rotation.x=Math.PI/2;return o;
  }
  function octagon(w,h,c) {return [[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2-c],[w/2-c,h/2],[-w/2+c,h/2],[-w/2,h/2-c],[-w/2,-h/2+c]];}
  // The vane surface twists progressively towards the tip. The trailing edge curls down.
  function blades(g,R,count,style,phase=0) {
    const positions=[],colors=[],indices=[];
    const palette= [0x77e9ed,0x719bff,0xb57df0,0xef9adc,0x9c9cf8,0x77e9ed].map(c=>new T.Color(c));
    for(let k=0;k<count;k++){
      const start=positions.length/3;
      for(let j=0;j<=8;j++)for(let i=0;i<=5;i++){
        const t=j/8,u=i/5;
        const ang=k*tau/count+t*(.55+.16*t)+(u-.45)*(.68-.18*t)+.065*Math.sin(u*Math.PI)*t*t+phase;
        const r=R*(.27+.721*t+.012*Math.sin(Math.PI*u)*t-.048*t*t*Math.pow(Math.abs(2*u-1),3));
        positions.push(Math.cos(ang)*r,Math.sin(ang)*r,R*(.045*Math.sin(t*Math.PI)+(.5-u)*(.17-.055*t)+.025*Math.sin(Math.PI*u)));
        const q=((ang/tau+1.12)%1)*5;const shade=palette[Math.floor(q)].clone().lerp(palette[Math.floor(q)+1],q%1).multiplyScalar(.56+.43*t);
        colors.push(shade.r,shade.g,shade.b);
        if(j<8&&i<5){let a=start+j*6+i;indices.push(a,a+6,a+1,a+1,a+6,a+7);}
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    if(style==='argb')geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();return mesh(g,geo,style==='argb'?frost:style==='gamma'?gammaBlade:blackBlade);
  }
  // Lit fans, for the viewer's RGB mode: the four diffuser segments of each ARGB ring and the GameMax crown.
  const litFans=[];
  function fan(g,x,y,z,size,thickness,face,style,phase=0) {
    const f=group(g,x,y,z,face),r=size*.465,d=thickness/2;
    // Annular shroud with a square, chamfered outline and a genuine through-bore.
    const contour=new T.Shape();octagon(size-.8,size-.8,size*.063).forEach(([u,v],i)=>i?contour.lineTo(u,v):contour.moveTo(u,v));contour.closePath();
    const hole=new T.Path();hole.absarc(0,0,r,0,tau,true);contour.holes.push(hole);
    mesh(f,new T.ExtrudeGeometry(contour,{depth:thickness-1.4,bevelEnabled:true,bevelThickness:.65,bevelSize:.65,bevelSegments:1,curveSegments:36}),abs,0,0,-d+.7);
    for(let k=0;k<4;k++){
      const a=(k+.5)*Math.PI/2, co=Math.cos(a),si=Math.sin(a);
      rod(f,[co*r*.18,si*r*.18,-d+2],[co*r*1.03,si*r*1.03,-d+2.3],1.65,dark,7);
      const px=Math.sign(co)*size*.4375,py=Math.sign(si)*size*.4375;
      cyl(f,px,py,d-.2,size*.043,.55,rubber,'z',20);screw(f,px,py,d+.13,size*.022);
    }
    const rot=group(f,0,0,1.3);rot.name='Rotor';rot.userData.giro=style==='gamma'?1.25:style==='argb'?1:.9;blades(rot,r,style==='gamma'?9:style==='argb'?9:7,style,phase);
    cyl(rot,0,0,.1,r*.318,d*.95,abs,'z',48,r*.342);
    badge(rot,0,0,d*.49+.4,r*.289,style==='gamma'?'GAMEMAX':style==='argb'?'ESGAMING':'CYCOM');
    if(style==='gamma') {ring(f,0,0,d-.2,r+1.0,1.05,green);ring(f,0,0,d-1.05,r-1.0,.55,green);litFans.push({f,mats:[green],tipo:'gamma'});}
    if(style==='argb'){
      const cols=[0x79d7e0,0x8ab7ff,0xc89af2,0xd49ada],segments=[];litFans.push({f,mats:segments,tipo:'argb'});
      for(let k=0;k<4;k++){
        const a=cols[k],m=material('Difusor ARGB '+k,a,.07,.32,{emissive:a,emissiveIntensity:.56});segments.push(m);
        const edge=new T.TorusGeometry(r+.55,.88,6,22,Math.PI/2-.09);
        mesh(f,edge,m,0,0,d-.2).rotation.z=k*Math.PI/2+.05;
        const stem=group(f,0,0,0);stem.rotation.z=k*Math.PI/2;
        tube(stem,[[size*.49,-size*.31,d-.16],[size*.49,-size*.21,d-.16],[size*.48,-size*.18,d-.16],[size*.48,size*.17,d-.16],[size*.49,size*.21,d-.16],[size*.49,size*.31,d-.16]],.69,m,14,6);
      }
    }
    return f;
  }
  const chassis=part('chassis','01 · Chasis y anclajes');
  const sideGlass=part('glassSide','02 · Cristal lateral');
  const frontGlass=part('glassFront','03 · Cristal frontal');
  const service=part('service','04 · Tapa de la segunda cámara');
  // Exposed outer envelope: 325 deep, 270 wide, 317 high, including the four feet.
  for(const x of [-140,140])for(const z of [-113,113]){
    cyl(chassis,x,3.3,z,10,6.6,rubber,'y',32,9.6);cyl(chassis,x,9.0,z,11.4,5,abs,'y',40);
  }
  const floorFrame=group(chassis,0,16.1,0,'up');trim(floorFrame,0,0,0,325,270,9.5,10);
  box(chassis,0,19.9,-69.4,306,2.4,112,steel,1);
  grille(floorFrame,0,-63,2.7,307,123,3.2);
  for(const x of [-138,139])box(chassis,x,20,49,25,2.4,151,steel,.75);
  for(const z of [-12.6,113.5])box(chassis,0,20,z,303,2.4,12,steel,.6);
  const roof=group(chassis,0,315,0,'up');
  // The top filter covers the glass-side chamber. I/O sits on the solid roof strip.
  const top=group(roof,0,-30,0);trim(top,0,0,0,325,209,12,4);
  grille(top,0,0,.86,302,186,2.9);
  box(roof,0,104.5,-.64,325,61,4,steel,1);
  const io=group(chassis,0,316.45,-93,'up');
  for(const [x,c] of [[7,0x2084ca],[81,0x202327]]){
    box(io,x,0,.12,15.5,6.8,.15,abs,.07);box(io,x,0,.25,14.1,5.3,.16,tin);box(io,x,0,.35,13.2,4.35,.14,dark);
    box(io,x,1.0,.46,11.8,1.15,.15,material('Lengüeta USB',c,.15,.4));
  }
  for(const x of [42,58]){cyl(io,x,0,.16,2.9,.32,tin,'z');cyl(io,x,0,.38,2.18,.18,dark,'z');}
  for(const [x,r] of [[105,3.7],[131,7.3]]){cyl(io,x,0,.05,r+.6,.14,dark,'z');cyl(io,x,0,.24,r,.24,satin,'z');}
  const flank=group(sideGlass,0,165,133.65);
  for(const y of [-144.5,144.5])box(flank,0,y,-.4,325,11,2.35,steel,.6);
  box(flank,-156.5,0,-.4,12,278,2.35,steel,.55);
  plane(flank,5.35,0,.45,311.7,278,glass);box(flank,161.45,0,.4,.85,278,1.1,glassEdge,.25);
  const front=group(frontGlass,161.28,165,0,'front');
  for(const y of [-144.5,144.5])box(front,0,y,0,270,11,2.4,steel,.55);
  box(front,121,0,-.1,28,278,2.4,steel,.4);
  plane(front,-13.3,0,.54,240.6,278,glass);
  const wall=group(service,0,166,-133.7,'back');
  trim(wall,0,0,0,325,300,9,2.4,steel);
  // Solid rear half with a perforated intake facing the power supply fan.
  sheet(wall,rrect(-22,-141,152,141,1),[rrect(19.6,-126,137.6,-8,3)],-1.07,2.2,steel);
  grille(wall,78.6,-67,.03,120,120,3.6);
  grille(wall,-87,0,.44,130,282,4.1);
  // Stepped board tray leaves a recessed mounting for the two side fans.
  box(chassis,-65,161,-47,185,273,2.1,steel,1.2);
  box(chassis,27,164,-78.5,2.1,268,64,steel,1.1);
  for(const y of [48,158,277])box(chassis,55,y,-47,56,8,2.1,steel,.9);
  const tray=group(chassis,122,161,-112);trim(tray,0,0,0,76,273,4.4,2.6);
  for(const y of [25,298])box(chassis,0,y,-64,318,5.6,129,dark,1.0);
  box(chassis,-158,166,129.5,6,292,4,steel,1);
  box(chassis,157,166,-126,7,292,8,steel,1);
  // Rear panel, laid out from the official ESGaming photographs: one painted sheet with real cut-outs.
  // Local axes of `back`: x = world Z (towards the side glass), y = world Y, +z points out of the case.
  // From behind, the power supply chamber is on the left and the glass side on the right.
  const back=group(chassis,-160.9,0,0,'rear');
  trim(back,0,165,0,270,298,7,3);
  const slotY=[124,103.68,83.36,63.04,42.72]; // 20.32 mm pitch, slot 1 under the I/O.
  const cutouts={psuVent:[-121,187,-59,298],psu:[-122,34,-58,164],fan:[9,150,123,264],band:[14,273,118,302],strip:[99,31,117,141]};
  const holes=Object.values(cutouts).map(([a,b,c,d])=>rrect(a,b,c,d,2.2));
  holes.push(rrect(-40.5,135,3.95,293.75,.4)); // I/O aperture, 44.45 × 158.75
  for(const y of slotY)holes.push(rrect(-33,y-6.6,67,y+6.6,1.2));
  sheet(back,rrect(-131,20,131,310,1),holes,-.6,1.2,steel);
  for(const k of ['psuVent','fan','band','strip']){
    const [a,b,c,d]=cutouts[k];grille(back,(a+c)/2,(b+d)/2,0,c-a+2,d-b+2,k==='fan'?4.3:3.5);
  }
  for(const sx of [-1,1])for(const sy of [-1,1])screw(back,66+sx*52.5,207+sy*52.5,.75,2.3);
  for(const x of [-126,-54])for(const y of [30,168])screw(back,x,y,.75,2.2);
  // Thumbscrews holding the glass panel (right) and the service panel (left).
  for(const x of [-129.5,129.5])for(const y of [62,268]){
    cyl(back,x,y,2.2,5.2,1.2,satin,'z',28);cyl(back,x,y,5.1,4.3,4.6,knurl,'z',24);cyl(back,x,y,7.45,3.6,.3,satin,'z',24);
  }
  // Vented covers in slots 3 to 5. The Radeon bracket fills slots 1 and 2.
  const coverMat=material('Tapas de ranura · acero negro',0x15181c,.35,.5);
  for(const y of slotY.slice(2)){
    box(back,17,y,-1.15,104,18.2,.9,coverMat,.3);
    for(let k=0;k<14;k++)cyl(back,-27.8+k*6.9,y,-.67,1.55,.1,cavity,'z',12);
  }
  const includedFans=[['ladoInf','05 · ESGaming lateral inferior',97,95,-99,'z'],['ladoSup','06 · ESGaming lateral superior',97,217,-99,'z'],['trasero','07 · ESGaming trasero',-146.4,207,66,'front']];
  for(const [id,n,x,y,z,face] of includedFans)fan(part(id,n),x,y,z,120,25,face,'argb',y*.04);
  for(const [i,x] of [-65,57].entries()){
    fan(part('suelo'+i,'CYCOM · base '+(i+1)),x,34,51,120,25,'up','cycom',i*.28);
    fan(part('techo'+i,'CYCOM · techo '+(i+1)),x,298.5,51,120,25,'down','cycom',i*.52);
  }
  const board=part('board','ASUS PRIME B550M-A AC · micro-ATX');
  box(board,-33,163,-38.8,244,244,1.6,pcb,.65);
  const boardTexture=texture(1024,1024,(a,w,h)=>{
    a.fillStyle='#282a29';a.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){const v=Math.floor(30+random()*44);a.fillStyle='rgba('+v+','+v+','+v+',0.24)';a.fillRect(random()*w,random()*h,1.8,1.8);}
    for(let net=0;net<115;net++){
      const x=random()*w,y=random()*h,bend=15+random()*101,len=34+random()*92,sgn=random()>.5?1:-1;
      a.lineWidth=1;a.strokeStyle=net%4?'#3b3b35':'#48483e';
      for(let lane=0;lane<4;lane++){const yy=y+lane*3;a.beginPath();a.moveTo(x,yy);a.lineTo(x+len,yy);a.lineTo(x+len+bend,yy+sgn*bend);a.lineTo(x+len+bend+20,yy+sgn*bend);a.stroke();}
    }
    a.save();a.beginPath();a.moveTo(0,590);a.lineTo(360,590);a.lineTo(730,1024);a.lineTo(0,1024);a.clip();
    for(let i=-900;i<1500;i+=31){a.fillStyle=(i%2?'#9b9e9b':'#696d6d');a.beginPath();a.moveTo(i,550);a.lineTo(i+8,550);a.lineTo(i+598,1070);a.lineTo(i+584,1070);a.fill();}a.restore();
    a.font='bold 25px Arial';a.fillStyle='#b8bbb6';a.fillText('PRIME B550M-A AC',280,668);
    a.font='bold 36px Arial';a.fillText('ASUS',520,634);
    a.font='13px monospace';
    for(const [str,x,y] of [['DIGI+ VRM',88,100],['DDR4   A1   A2   B1   B2',628,70],['M.2 PCIe 4.0',354,525],['PCIEX16',75,600],['SATA6G',899,856],['AAFP',83,970],['USB 3.2',597,964]])a.fillText(str,x,y);
  });
  plane(board,-33,163,-37.96,244,244,material('Serigrafía PRIME',0xffffff,.13,.49,{map:boardTexture}));
  for(const xx of [-148,-6,80])for(const yy of [49,153,277]){
    cyl(board,xx,yy,-43,2.7,7,gold,'z',6);cyl(board,xx,yy,-37.6,3.6,.4,gold,'z',24);screw(board,xx,yy,-37.1);
  }
  // ASUS PRIME B550M-A AC rear I/O, from the manual (section 1.2.2), top to bottom:
  // PS/2 + USB, VGA + DVI-D, HDMI, USB 10 Gb/s, Wi-Fi, LAN + USB, audio.
  // p is the distance along the 158.75 mm aperture, o the height above the board's surface.
  const ioY=p=>293.75-(4+.95*p), ioZ=o=>-38+o;
  for(const [p,o,h,m] of [[10.7,38.5,13.4,tin],[42,37.5,38,tin],[75,9.5,15.5,tin],[98,15,13.4,tin],[117.8,36,9,gold],[136.4,38,16.4,tin],[153.6,37.5,10.6,abs]]){
    box(board,-147.6,ioY(p),ioZ(o/2),24.8,h,o,m,.5);
  }
  // VRM heatsink, inductors, MOSFETs, and capacitors.
  box(board,-117,218,-31,18,70,13,silver,1.3);
  for(let k=0;k<7;k++)box(board,-125.3+k*2.8,218,-21.8,1.6,69,6.9,nickel,.4);
  for(let k=0;k<7;k++){
    const yy=185+k*9;box(board,-102.5,yy,-34,7.4,7.2,7.6,satin,.9);
    cyl(board,-94,yy,-33.5,2.8,8,tin,'z',14);cyl(board,-94,yy,-29.4,2.25,.25,silver,'z',14);
  }
  for(let k=0;k<6;k++){box(board,-87+k*9.2,258,-34.6,7.4,7,6.7,satin,.8);box(board,-87+k*9.2,267,-36,5.4,4.8,3.6,chip);}
  for(let k=0;k<190;k++){
    const x=-145+random()*221,y=46+random()*229;
    const w=1.15+random()*2.4,h=.75+random()*1.3;
    box(board,x,y,-37.46,w,h,.62,k%3?tin:gold);
    if(k%3===0)box(board,x,y,-37.09,w*.6,h*.87,.25,chip);
  }
  for(const [x,y,w,h] of [[-121,102,12,14],[-116,68,7,9],[-64,76,18,18],[45,88,21,21],[23,153,9,8],[49,265,8,8]]){
    box(board,x,y,-36.6,w,h,2.5,chip,.6);
    for(let k=1;k<=7;k++)for(const side of [-1,1])box(board,x+side*(w*.5+.35),y-h/2+k*h/8,-37.1,1.5,.43,.48,tin);
  }
  const chipset=group(board,45,94,-36.8);
  box(chipset,0,0,2,35,30,4,silver,1.5);
  for(let i=0;i<8;i++)box(chipset,-14+i*4,0,5.2,2.7,28,3.4,silver,.4);
  const stamp=label(chipset,0,-.5,7,19,5,'ASUS','#41474b');stamp.rotation.z=-.06;
  cyl(board,-81,96,-34.8,10.6,4.9,abs,'z');cyl(board,-81,96,-32,9.7,1.9,nickel,'z');
  for(const y of [138,117,82]){const w=y===138?89:26;box(board,-113+w/2,y,-32.9,w,7.5,9.6,y===138?tin:abs,.65);box(board,-113+w/2,y,-27.98,w-3,2,.35,dark);}
  for(const x of [38,58])box(board,x,46,-34,15.5,7.3,7.5,abs,.5);
  for(let k=0;k<4;k++)box(board,79,72+k*10,-32.8,12,8,10,abs,.7);
  // I/O shield and connector faces, as seen through the rear aperture. Same axes as `back`.
  const ioPlate=group(board,-160.9,0,0,'rear');
  box(ioPlate,-18.3,214.4,-.35,44.2,158.5,.6,material('Placa I/O · acero satinado',0x8f969c,.78,.36),.2);
  const usbBlue=material('USB 5 Gb/s · azul',0x2c63b8,.05,.42), usbTeal=material('USB 10 Gb/s · turquesa',0x1d9c9c,.05,.42);
  function shell(x,y,w,h,inner=[w-.9,h-.9],dx=0) {
    box(ioPlate,x,y,-.02,w+1.2,h+1.2,.08,cavity);
    box(ioPlate,x,y,.12,w,h,.5,tin,.2);
    box(ioPlate,x+dx,y,.38,inner[0],inner[1],.04,cavity);
  }
  function usb(o,p,m) {const x=ioZ(o),y=ioY(p);shell(x,y,5.9,13.2);box(ioPlate,x+1.05,y,.42,1.8,11.2,.06,m);}
  function standoffs(x,y,spread) {
    for(const s of [-1,1]){cyl(ioPlate,x,y+s*spread,.65,2.55,1.3,nickel,'z',6);cyl(ioPlate,x,y+s*spread,1.32,1.15,.06,cavity,'z',12);}
  }
  for(const o of [3.2,10])usb(o,10.7,usbBlue);
  {const x=ioZ(32.5),y=ioY(10.7);
    box(ioPlate,x,y,.05,12.2,12.2,.4,abs,.8);
    arcDisc(ioPlate,x,y,.33,4.7,.3,material('PS/2 · morado',0x7d5bc0,.05,.45),0,Math.PI);
    arcDisc(ioPlate,x,y,.33,4.7,.3,material('PS/2 · verde',0x58a64a,.05,.45),Math.PI,tau);
    cyl(ioPlate,x,y,.5,3.3,.06,cavity,'z',24);}
  {const x=ioZ(5.6),y=ioY(42),ivory=material('Conector DVI · marfil',0xe6e4dc,.02,.5);
    box(ioPlate,x,y,0,11.6,39,.3,tin,.3);
    poly(ioPlate,[[-4.7,-13.4],[4.7,-13.4],[4.7,13.4],[-2.1,13.4],[-4.7,10.8]],x,y,.15,.4,tin);
    poly(ioPlate,[[-3.7,-12.4],[3.7,-12.4],[3.7,12.4],[-1.8,12.4],[-3.7,10.4]],x,y,.56,.04,ivory);
    for(let r=0;r<3;r++)for(let c=0;c<8;c++)box(ioPlate,x-2.2+r*2.2,y-9.8+c*2.15,.61,.9,.9,.03,cavity);
    box(ioPlate,x,y+9.2,.61,.7,5.4,.03,cavity);
    standoffs(x,y,16.4);}
  {const x=ioZ(31),y=ioY(42);
    box(ioPlate,x,y,0,11.8,31,.3,tin,.3);
    const dsub=[[-4.2,-8.45],[4.2,-7.15],[4.2,7.15],[-4.2,8.45]];
    poly(ioPlate,dsub,x,y,.15,.45,tin);
    poly(ioPlate,dsub.map(([u,v])=>[u*.78,v*.86]),x,y,.61,.04,material('Conector VGA · azul',0x2f5fa8,.04,.46));
    for(let r=0;r<3;r++)for(let c=0;c<5;c++)box(ioPlate,x-2.4+r*2.4,y-4.6+c*2.3+(r===1?-1.1:0),.66,.75,.75,.03,cavity);
    standoffs(x,y,12.5);}
  {const x=ioZ(6.5),y=ioY(75),hd=[[2.8,-7.5],[2.8,7.5],[.2,7.5],[-2.8,5.2],[-2.8,-5.2],[.2,-7.5]];
    poly(ioPlate,hd.map(([u,v])=>[u*1.2,v*1.1]),x,y,-.06,.08,cavity);
    poly(ioPlate,hd,x,y,-.13,.5,tin);
    poly(ioPlate,hd.map(([u,v])=>[u*.8,v*.88]),x,y,.38,.04,cavity);
    box(ioPlate,x+.6,y,.43,1.3,10,.05,abs);}
  for(const o of [3.6,10.8])usb(o,98,usbTeal);
  for(const o of [6.5,32]){
    const x=ioZ(o),y=ioY(117.8);
    cyl(ioPlate,x,y,.3,4.3,1.0,nickel,'z',6);cyl(ioPlate,x,y,4.1,3.1,6.8,gold,'z',20);
    for(let k=0;k<6;k++)ring(ioPlate,x,y,1.6+k*.95,3.12,.16,gold).scale.set(1,1,.6);
    cyl(ioPlate,x,y,7.56,2.05,.12,material('Dieléctrico PTFE',0xe9e7df,.0,.6),'z',16);cyl(ioPlate,x,y,7.63,.55,.06,cavity,'z',10);
  }
  {const x=ioZ(31),y=ioY(136.4);
    shell(x,y,13.4,16.2,[8.2,11.8],-.6);
    box(ioPlate,x-5.2,y,.39,2.8,6,.04,cavity);
    for(const [dy,c] of [[-5.9,0xf0a030],[5.9,0x63d063]])box(ioPlate,x+5.15,y+dy,.42,1.7,3.1,.06,material('LED LAN '+c.toString(16),c,.1,.4,{emissive:c,emissiveIntensity:.5}));}
  for(const o of [3.6,10.8])usb(o,136.4,usbBlue);
  {box(ioPlate,ioZ(20.5),ioY(153.6),.05,37,10.6,.4,abs,.6);
    for(const [o,c] of [[8,0xe48bb6],[20.5,0x8fd14f],[32.5,0x6cc3e8]]){
      cyl(ioPlate,ioZ(o),ioY(153.6),.38,4.2,.3,material('Audio '+c.toString(16),c,.04,.42),'z',28);
      cyl(ioPlate,ioZ(o),ioY(153.6),.55,1.9,.06,cavity,'z',20);
    }}
  const socket=part('cpu','AMD Ryzen 5 5600X · AM4');
  box(socket,-62,211,-35,54,53,5,rubber,1.6);box(socket,-62,211,-31.2,40,40,2.8,pcb,1);
  box(socket,-62,211,-28.8,37.5,37.5,2.3,nickel,2.5);label(socket,-62,211,-27.58,25,8,'RYZEN','#51555b');
  const modules=[['patriot','Patriot Signature 16 GB',7.8,false],['hyper1','Kingston HyperX 8 GB · 1',18.1,true],['hyper2','Kingston HyperX 8 GB · 2',38.7,true]];
  for(const x of [7.8,18.1,28.4,38.7]){
    box(board,x,210,-34.1,5.6,143,7.6,abs,.5);
    box(board,x,210,-30.2,2.1,130,.45,dark);
    for(const y of [141,279])box(board,x,y,-31.4,6.2,7.8,10.6,satin,.85);
  }
  for(const [id,name,x,spreader] of modules){
    const ram=part(id,name),m=spreader?pcb:material('Patriot · PCB verde',0x284c35,.1,.48);
    box(ram,x,210,-15.7,1.5,132.7,30,m,.6);
    for(let i=0;i<8;i++)box(ram,x+1.05,155+i*15.6,-16.2,1.6,10.8,14.2,chip,.35);
    if(spreader) {
      for(const side of [-1,1])box(ram,x+side*1.57,210,-14.5,1.8,132,28.3,satin,.8);
      for(let k=0;k<10;k++)box(ram,x,151+k*12.9,.35,4.8,9,3.3,steel,.6);
      const side=group(ram,x+2.6,206,-13,'front');const tag=label(side,0,0,.1,28,5.2,'HYPERX');tag.rotation.z=Math.PI/2;
    } else {
      const side=group(ram,x+2.0,211,-13,'front');const tag=label(side,0,0,.18,30,10,'PATRIOT','#1f2528',700,'#d0d2c9');tag.rotation.z=Math.PI/2;
    }
  }
  const nvme=part('nvme','Kioxia BG6 · M.2 2280 · 512 GB');
  box(nvme,-47,158,-32.7,80,22,1.1,pcb,.5);
  box(nvme,-47,158,-31.2,35,15,1.7,chip,.5);
  label(nvme,-47,158,-30.27,44,12,'KIOXIA  BG6','#25292b',700,'#d4d6d1');
  screw(nvme,-84,158,-31.5,2.1);
  const cooler=part('cooler','GameMax Gamma 500 Green · torre y cinco heatpipes');
  box(cooler,-62,211,-24.1,39,41,7,copper,1.8);
  for(let i=0;i<5;i++){
    const xx=-81+i*9.4,yy=211+(i%2?3:-3);
    tube(cooler,[[xx,yy-35,116.0],[xx,yy-35,5],[xx,yy-31,-10],[xx,yy-17,-22.4],[xx,yy,-23.1],[xx,yy+17,-22.4],[xx,yy+31,-10],[xx,yy+35,5],[xx,yy+35,116.0]],2.78,copper,74,12);
  }
  const finShape=[[-29,-52],[-22,-62],[16,-62],[27,-55],[29,-36],[25,-31],[29,-26],[29,26],[25,31],[29,36],[27,55],[16,62],[-22,62],[-29,52],[-29,24],[-26,19],[-29,14],[-29,-14],[-26,-19],[-29,-24]];
  const finGroup=group(cooler,-62,211,0);
  for(let i=0;i<45;i++)polygon(finGroup,finShape,1+i*2.5,.46,finMetal);
  polygon(finGroup,finShape,113.1,1.2,brushed);
  polygon(finGroup,finShape.map(([x,y])=>[x*.91,y*.96]),1.2,111.6,finShadow); // 2.5 mm inside the outline
  for(const sign of [-1,1])for(let i=0;i<5;i++){
    const xx=-19+i*9.4, yy=(i%2?3:-3)+sign*35;
    cyl(finGroup,xx,yy,115.9,3.05,3.3,copper,'z',20,3.3);
    cyl(finGroup,xx,yy,118,1.75,1.5,copper,'z',14,2.7);
  }
  label(finGroup,0,0,114.36,39,8.5,'GAMEMAX','#565b5a',700);
  fan(cooler,-19.7,211,55.5,120,25,'front','gamma',.22);
  for(const yy of [-1,1])for(const zz of [-1,1]){
    tube(cooler,[[-14,211+yy*54,55.5+zz*49],[-26,211+yy*58,55.5+zz*49],[-30,211+yy*59.5,55.5+zz*46],[-37,211+yy*62.8,55.5+zz*43],[-47,211+yy*61.8,55.5+zz*43]],.72,nickel,18,8);
  }
  const gpu=part('gpu','Gigabyte Radeon RX 9070 GRE GAMING OC 12G');
  const gpuTop=group(gpu,-15,138,34,'up');
  // The PCB stops before the opening in the backplate. Air can pass out through its fins.
  box(gpu,-47,135,-.5+34,210,2.2,125,pcb,.9);
  box(gpu,-61,131.6,30,88,4.5,75,copper,1.7);
  for(let j=0;j<4;j++)tube(gpu,[[-140,126,-14+j*22],[-103,124,-16+j*22],[-47,125,1+j*22],[49,128,3+j*20],[113,127,-5+j*22]],2.6,nickel,43,10);
  for(let i=0;i<130;i++){
    const x=-152+i*2.11;
    if(x> -35 && x< -30)continue;
    box(gpu,x,120.5,33,.62,26,120,silver);
  }
  const plateOutline=[[-142,-61],[-137,-65],[130,-65],[142,-53],[142,54],[132,65],[-135,65],[-142,59]];
  const backShape=new T.Shape();plateOutline.forEach(([u,v],i)=>i?backShape.lineTo(u,v):backShape.moveTo(u,v));backShape.closePath();
  const opening=new T.Path();[[76,-40],[76,44],[110,44],[132,28],[132,-45],[87,-45]].forEach(([u,v],i)=>i?opening.lineTo(u,v):opening.moveTo(u,v));opening.closePath();backShape.holes.push(opening);
  mesh(gpuTop,new T.ExtrudeGeometry(backShape,{depth:1.45,bevelEnabled:true,bevelSize:.5,bevelThickness:.5,bevelSegments:1}),satin);
  const backPrint=label(gpuTop,-55,18,2.02,46,9,'GIGABYTE','#a4adb1',800);
  backPrint.rotation.z=0;
  label(gpuTop,-67,33,2.04,70,10,'GAMING','#2a3034',800);
  label(gpuTop,-83,-43,2.07,31,6.5,'AMD','#b2bac0',800);
  label(gpuTop,-83,-51,2.07,31,5.8,'RADEON','#aab2b8',700);
  const overprint=material('Serigrafía de la placa trasera',0x262b30,.32,.48);
  polygon(gpuTop,[[-124,46],[40,46],[65,22],[65,5],[34,32],[-124,32]],1.99,.09,overprint);
  for(let i=0;i<4;i++)polygon(gpuTop,[[-122+i*2,-62],[-99+i*2,-37],[-97+i*2,-37],[-120+i*2,-62]],2.01,.11,steel);
  label(gpuTop,-6,-54,2.11,26,2.7,'PERFORMANCE / SILENT','#adb3b5',500);
  box(gpuTop,14,-55,2.5,8,3.4,1.05,abs,.25);box(gpuTop,13,-55,3.54,2.3,2,1,steel,.22);
  for(let i=0;i<8;i++){
    const x=8+i*4.4;polygon(gpuTop,[[x,-62],[x+1.1,-62],[x+26,-30],[x+24.9,-30]],2.03,.08,steel);
  }
  for(const [x,v] of [[-131,-54],[-130,53],[63,-53],[63,53],[132,45],[-42,-14],[-42,30],[-83,-14],[-83,30]])screw(gpuTop,x,v,2.10,2.25);
  // The fan side faces the bottom intake. The rings and fins remain visible when orbiting underneath.
  const under=group(gpu,-15,94.4,34,'down');
  const coverShape=new T.Shape();octagon(287,131,9).forEach(([u,v],i)=>i?coverShape.lineTo(u,v):coverShape.moveTo(u,v));coverShape.closePath();
  for(const x of [-93,0,93]){const hole=new T.Path();hole.absarc(x,0,43,0,tau,true);coverShape.holes.push(hole);}
  mesh(under,new T.ExtrudeGeometry(coverShape,{depth:4.1,bevelEnabled:true,bevelSize:.45,bevelThickness:.45,bevelSegments:1,curveSegments:32}),abs);
  for(const [idx,x] of [-93,0,93].entries()){
    const rotor=group(under,x,0,2.6);rotor.rotation.z=idx*.23;rotor.name='Rotor';rotor.userData.giro=.85;blades(rotor,43,11,'gpu');
    cyl(rotor,0,0,.5,13.8,5.3,dark,'z',48);badge(rotor,0,0,3.35,12.9,'GIGABYTE');
    ring(under,x,0,4.5,44,.9,satin);
  }
  for(const s of [-1,1]){
    polygon(under,[[-142,s*51],[-134,s*61],[-36,s*61],[-45,s*51]],4.52,.5,satin);
    polygon(under,[[45,s*51],[36,s*61],[134,s*61],[142,s*51]],4.52,.5,satin);
    for(const x of [-129,-122,-115,112,119,126])polygon(under,[[x,s*48],[x+2,s*48],[x+10,s*58],[x+8,s*58]],5.12,.15,silver);
  }
  const edge=group(gpu,0,0,98.5);
  polygon(edge,[[-157,91],[-147,89.7],[120,89.7],[130,98],[121,105],[-147,105],[-157,100]],-5,5,abs);
  polygon(edge,[[-153,105],[-142,115],[-92,115],[-83,105]],-3,3,satin);
  polygon(edge,[[-91,104],[-78,119],[-12,119],[-2,107],[-9,103]],-2.3,3,steel);
  label(edge,-46,111.3,1.0,54,8.7,'GIGABYTE','#b7ecf0',800);
  label(edge,81,97.35,.32,43,6.6,'RADEON','#d8dde0',800);
  const nose=group(gpu,129.7,117,34,'front');
  polygon(nose,[[-60,-23],[-65,-17],[-65,15],[-57,22],[58,22],[65,16],[65,-14],[58,-23]],-2.7,2.75,abs);
  for(const y of [-8,6])for(let k=0;k<11;k++){
    const x=-51+k*9.5;
    polygon(nose,[[x-2,y-4.1],[x+1.1,y-4.1],[x+5.4,y+4.1],[x+2.3,y+4.1]],.07,.08,dark);
  }
  for(const x of [-51,50])screw(nose,x,16,.33,1.7);
  for(const x of [14,33]){
    box(gpu,x,134.4,88.7,17.3,8,12.5,abs,.85);
    box(gpu,x,140.4,89,16,6.4,10.5,rubber,.7);
    box(gpu,x,141.9,95.0,5.4,4.1,2.2,steel,.45);
  }
  // Two-slot bracket behind the rear panel: DisplayPort ×2 and HDMI ×2 in slot 1, vents in slot 2.
  const bracket=group(gpu,-160.9,0,0,'rear');
  box(bracket,17,114.2,-1.15,106,40.2,.9,material('Bracket PCIe · acero cepillado',0x8a9096,.8,.34),.3);
  const dp=[[-8,-2.55],[8,-2.55],[8,1.05],[6.5,2.55],[-8,2.55]];
  const hdmi=[[-7.25,2.75],[7.25,2.75],[7.25,.4],[5.1,-2.75],[-5.1,-2.75],[-7.25,.4]];
  for(const [x,shape] of [[-21,dp],[-1,dp],[19.5,hdmi],[39.5,hdmi]]){
    poly(bracket,shape.map(([u,v])=>[u*1.1,v*1.3]),x,125.5,-.72,.08,cavity);
    poly(bracket,shape,x,125.5,-1.6,1.95,tin);
    poly(bracket,shape.map(([u,v])=>[u*.86,v*.7]),x,125.5,.36,.05,cavity);
    box(bracket,x,125.8,.42,shape===dp?11.5:10,.9,.06,abs);
  }
  for(let k=0;k<13;k++)poly(bracket,rrect(-1.7,-5.4,1.7,5.4,1.65),-27.5+k*7.4,103.7,-.72,.08,cavity);
  const loom=part('loom','Cableado · alimentación y datos');
  const sleeve=material('Funda textil de alimentación',0x25292f,.13,.63);
  for(let bank=0;bank<2;bank++)for(let i=0;i<8;i++){
    const x=14+bank*19+(i%4-1.5)*3.25,rank=Math.floor(i/4);
    tube(loom,[[x,143.3,87+rank*4],[x,149+rank*1.7,97+rank*3],[x+.8,144.1,109+i%4*1.2+rank*2.9],[x+2.2,124,117+i%4*.65+rank*2.7],[x+5,89,112+rank*2.6],[x+13,71.5,91+rank*2.7],[x+26,65.5,32+rank*3.2],[x+39,63,-6+rank*3],[x+52,76,-51]],1.53,sleeve,47,8);
  }
  for(let bank=0;bank<2;bank++){const comb=box(loom,17+bank*19,113,119.8,14.3,3.0,2.3,abs,.5);comb.rotation.z=.08;}
  box(board,77,192,-32,12,52,11.7,abs,.7);
  for(let i=0;i<12;i++){
    const yy=173+i*3.5;
    tube(loom,[[77,yy,-24],[78,yy,-14],[86,yy-2,-7],[92,yy-6,-13],[96,yy-11,-34],[91,yy-16,-56],[75,yy-20,-63],[54,yy-25,-63],[29,yy-30,-67],[16,yy-37,-84]],1.23,sleeve,34,8);
  }
  const ties=material('Guías de cable',0x22262a,.07,.61);
  box(loom,94,189,-27,3.6,43.5,3.1,ties,1.0);
  for(let i=0;i<4;i++)tube(loom,[[-117+i*2,278,-31],[-116+i*2,284,-20],[-118+i*2,290,-15],[-121+i*2,293,-32],[-120+i*2,292,-59]],1.12,sleeve,22,6);
  const psu=part('psu','Xilence Performance X+ · 750 W (carcasa aproximada)');
  // Mounted flush against the rear panel, between the board tray and the perforated service panel.
  box(psu,-78.6,99,-82.5,163.2,150,69.2,steel,2.1);
  for(const x of [-159.2,2])box(psu,x,99,-124.1,2,149,15.4,steel,.6);
  for(const y of [25,173])box(psu,-78.6,y,-124.1,161.2,2,15.4,steel,.6);
  const powerFace=group(psu,-78.6,99,-131.5,'back');
  const fanFace=new T.Shape();octagon(162,149,2).forEach(([u,v],i)=>i?fanFace.lineTo(u,v):fanFace.moveTo(u,v));fanFace.closePath();
  const airIn=new T.Path();airIn.absarc(0,0,56.5,0,tau,true);fanFace.holes.push(airIn);
  mesh(powerFace,new T.ExtrudeGeometry(fanFace,{depth:1.0,bevelEnabled:false,curveSegments:48}),steel);
  cyl(powerFace,0,0,-14.1,59.8,.65,dark,'z',72);
  const psuRotor=group(powerFace,0,0,-7);psuRotor.name='Rotor';psuRotor.userData.giro=.6;blades(psuRotor,53.4,9,'gpu',.17);
  for(let k=1;k<9;k++)ring(powerFace,0,0,1.25,k*6.65,.8,satin);
  for(let k=0;k<4;k++){const a=Math.PI*(.25+.5*k);rod(powerFace,[0,0,1.35],[Math.cos(a)*55,Math.sin(a)*55,1.35],.9,satin,8);}
  badge(powerFace,0,0,1.55,13,'XILENCE');
  for(const x of [-62,62])for(const y of [-61,61])screw(powerFace,x,y,1.0);
  // Rear face seen through the case: honeycomb vent, IEC C14 inlet and rocker switch.
  // Local x = world Z, y = height from the middle of the unit.
  const powerBack=group(psu,-160.25,99,-90.2,'rear');
  box(powerBack,0,23,.02,64,78,.04,cavity);
  grille(powerBack,0,23,.12,66,80,3.3,'z',honeyMat);
  box(powerBack,0,-34,.35,19.5,27,.7,abs,1.2);
  poly(powerBack,[[-6.6,-12],[6.6,-12],[6.6,9.2],[3.6,12],[-3.6,12],[-6.6,9.2]],0,-34,.72,.05,cavity);
  for(const [x,y] of [[3.1,0],[-2.6,-6.9],[-2.6,6.9]])box(powerBack,x,y-34,.9,3.6,1.4,.5,nickel,.2);
  box(powerBack,0,-57,.4,9.4,13.4,.8,abs,.8);
  const rocker=box(powerBack,0,-57,1.2,6.8,11.2,1.2,rubber,.6);rocker.rotation.x=.14;
  box(powerBack,0,-53.6,1.92,.7,2.4,.05,material('Serigrafía · blanco',0xe8e8e2,0,.5));
  const drive=part('wd','Western Digital Blue · HDD SATA 3,5″ · 1 TB');
  box(drive,-76,226,-65,147,101.6,25.3,abs,2.6);
  const hdd=group(drive,-76,226,-78,'back');
  box(hdd,0,0,0,144,99,1.8,silver,2.1);
  cyl(hdd,14,0,1.15,42.4,1.0,tin,'z',64);
  ring(hdd,14,0,1.9,36.5,1.0,silver);
  const wdBlue = material('WD Blue · etiqueta',0x296daa,.04,.51);
  box(hdd,-24,0,2.1,72,76,.6,material('Etiqueta gris',0xe1e0d7),1.3);
  box(hdd,-24,25,2.51,70,19,.25,wdBlue,.10);
  label(hdd,-24,25,2.69,51,12,'WD Blue','#f2f2ee');
  label(hdd,-24,4,2.62,44,10,'1.0 TB','#20242b');
  label(hdd,-24,-9,2.62,60,4,'WESTERN DIGITAL','#33383b');
  for(let i=0;i<31;i++)box(hdd,-52+i*1.8,-22,2.61,.43+(i%3)*.27,7,.12,abs);
  for(const x of [-64,64])for(const y of [-44,44])screw(hdd,x,y,1.0,2.3);
  // Thin 2.5-inch devices on an illustrative carrier behind the motherboard.
  for(const [id,name,y,m] of [['bx','BX500 · 1 TB',238,abs],['mx','MX100 · 256 GB',237,silver]]){
    const g=part(id,'Crucial '+name);
    const dx=id==='bx'?-109:-35,zz=-110;
    box(g,dx,y,zz,69.8,100.45,7,m,2.2);
    const face=group(g,dx,y,zz-3.57,'back');
    const blu=material('Crucial · azul',id==='bx'?0x335068:0x36536e,.25,.38);
    box(face,0,0,.06,56,77,.2,blu,1.3);
    label(face,0,15,.23,43,10,'crucial','#e9eef1',700);
    label(face,0,-9,.24,41,8,id==='bx'?'BX500':'MX100','#e9eef1',600);
    label(face,0,-21,.24,29,4,id==='bx'?'1000 GB':'256 GB','#d7e1e7',500);
    for(const x of [-30,30])for(const v of [-39,39])screw(face,x,v,.3,1.6);
  }
  for(const [i,x] of [-109,-35].entries())tube(loom,[[x,187,-111],[x,177,-112],[x+8,170,-112],[x+50,169,-108],[15+i*3,150,-94],[19+i*3,106,-78],[22+i*3,82,-54]],1.75,rubber,32,7);
  // Everyday cables at the back: IEC power cord, DisplayPort to the LG monitor, USB keyboard and mouse.
  const cables=part('cablesTraseros','Cables traseros · corriente, monitor, teclado y mouse');
  const pvc=material('Cable · PVC negro',0x141619,.05,.6);
  function plug(x,y,z,len,h,w,relief,cable,r) {
    box(cables,x-len/2,y,z,len,h,w,abs,Math.min(2.4,h/3,w/3));
    cyl(cables,x-len-relief/2,y,z,Math.min(h,w)*.32,relief,abs,'x',16,r*1.15);
    tube(cables,[[x-len-relief+.5,y,z],...cable],r,pvc,90,10);
  }
  plug(-161.2,65,-90.2,40,30,20,14,[[-224,58,-91],[-231,38,-93],[-236,14,-96],[-247,4,-100],[-280,3.6,-106],[-335,3.6,-103],[-395,3.6,-95]],3.6);
  plug(-161.8,125.5,-21,28,10,22,10,[[-210,120,-20],[-219,96,-17],[-226,50,-12],[-232,14,-6],[-245,3,2],[-292,2.8,20],[-372,2.8,40]],2.8);
  for(const z of [-34.4,-27.2])box(cables,-163.2,160.15,z,4,12.6,5.4,tin,.3);
  plug(-165.2,160.15,-34.4,24,15.5,6.8,9,[[-208,150,-36],[-216,110,-40],[-222,50,-46],[-228,12,-52],[-241,2,-58],[-292,1.9,-70],[-362,1.9,-74]],1.9);
  plug(-165.2,160.15,-27.2,24,15.5,6.8,9,[[-208,148,-26],[-217,105,-24],[-224,45,-20],[-230,12,-16],[-244,1.8,-12],[-302,1.6,-8],[-372,1.6,-14]],1.6);
  // Batch each material within each physical component. Preserve component hierarchy for CAD/DCC editors.
  // Rotors (userData.giro) are batched on their own and kept as child nodes, so they can spin about their local Z.
  const spinners=[];
  function consolidate(node) {
    node.updateMatrixWorld(true);
    const inv=node.matrixWorld.clone().invert(), buckets=new Map();
    const rotors=[];node.traverse(o=>{if(o!==node&&o.userData.giro)rotors.push([o,inv.clone().multiply(o.matrixWorld)]);});
    for(const [r] of rotors){r.removeFromParent();r.updateMatrixWorld(true);consolidate(r);}
    node.traverse(o=>{
      if(!o.isMesh)return;
      const mat=o.material, key=mat.uuid;
      if(!buckets.has(key))buckets.set(key,{mat,p:[],n:[],uv:[],color:[],indices:[]});
      const b=buckets.get(key),geo=o.geometry, offset=b.p.length/3;
      const xf=inv.clone().multiply(o.matrixWorld), normal=new T.Matrix3().getNormalMatrix(xf);
      const pos=geo.attributes.position,norm=geo.attributes.normal,uv=geo.attributes.uv,col=geo.attributes.color;
      const v=V(0,0,0);
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(xf);b.p.push(v.x,v.y,v.z);
        v.fromBufferAttribute(norm,i).applyMatrix3(normal).normalize();b.n.push(v.x,v.y,v.z);
        if(mat.map)b.uv.push(uv.getX(i),uv.getY(i));
        if(col)b.color.push(col.getX(i),col.getY(i),col.getZ(i));
      }
      const idx=geo.index;
      for(let i=0;i<(idx?idx.count:pos.count);i++)b.indices.push(offset+(idx?idx.getX(i):i));
    });
    node.clear();
    for(const b of buckets.values()){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      if(b.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      if(b.color.length)geo.setAttribute('color',new T.Float32BufferAttribute(b.color,3));
      geo.setIndex(b.indices);geo.computeBoundingSphere();const ob=mesh(node,geo,b.mat);
      ob.name=b.mat.name;ob.renderOrder=b.mat===glass?3:0;
      ob.castShadow=!b.mat.transparent;ob.receiveShadow=!b.mat.transparent;
    }
    for(const [r,m] of rotors){m.decompose(r.position,r.quaternion,r.scale);node.add(r);spinners.push(r);}
  }
  root.updateMatrixWorld(true);
  const glow=litFans.map(({f,mats,tipo})=>({tipo,mats,centro:f.getWorldPosition(V(0,0,0)),normal:f.getWorldDirection(V(0,0,0))}));
  Object.values(pieces).forEach(consolidate);
  root.userData={modelo:'EBOX270-D1',unidadDeDiseno:'mm',dimensionesNominales:'325 × 270 × 317 mm',detalle:'Reconstrucción visual de referencia. Ventiladores CYCOM, anclajes de discos y cableado aproximados.'};
  return {root,pieces,rgb:{ventiladores:glow,aspas:frost,rotores:spinners}};
}

