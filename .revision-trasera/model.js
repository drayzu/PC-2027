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
  // Staggered punched sheet. Each cell shares its outer boundary with the next.
  // The rolled edge and the bore have independent normals, so the edge catches light at grazing angles.
  function punchedPanel(g,x,y,z,w,h,nominalPitch,hexagonal,m) {
    const positions=[], normals=[], indices=[];
    const cols=Math.round(w/nominalPitch),px=w/cols,rows=Math.round(h/(px*.866)),py=h/rows;
    const steps=hexagonal?6:16, halfX=px/2,halfY=py/2;
    const angles=Array.from({length:steps},(_,i)=>i*tau/steps+(hexagonal?Math.PI/6:0));
    for(const sx of [-1,1])for(const sy of [-1,1])angles.push((Math.atan2(sy*halfY,sx*halfX)+tau)%tau);
    angles.sort((a,b)=>a-b);
    const innerR=Math.min(px*(hexagonal?.487:.397),py*(hexagonal?.49:.463));
    const sides=angles.map(a=>{
      const co=Math.cos(a),si=Math.sin(a);
      const t=Math.min(halfX/Math.max(1e-9,Math.abs(co)),halfY/Math.max(1e-9,Math.abs(si)));
      let radius=innerR;
      if(hexagonal)radius*=Math.cos(Math.PI/6)/Math.cos((a+Math.PI/6)%(Math.PI/3)-Math.PI/6);
      return {co,si,edgeX:co*t,edgeY:si*t,r:radius};
    });
    function join(a,b){for(let i=0;i<sides.length;i++){const j=(i+1)%sides.length;indices.push(a+i,a+j,b+i,a+j,b+j,b+i);}}
    for(let row=0;row<rows;row++){
      const offset=row%2,cy=-h/2+(row+.5)*py;
      if(offset)for(const s of [-1,1])box(g,x+s*(w/2-px/4),y+cy,z-.3,px*.5,py,.6,m);
      for(let c=0;c<cols-offset;c++){
        const cx=-w/2+(c+.5+.5*offset)*px,first=positions.length/3;
        for(let k=0;k<5;k++)for(const {co,si,edgeX,edgeY,r} of sides){
          const radius=r+(k===1||k===2?.13:0);
          const dz=k===4?-.72:k===3?-.15:0;
          positions.push(cx+(k===0?edgeX:co*radius),cy+(k===0?edgeY:si*radius),dz);
          if(k<2)normals.push(0,0,1);
          else if(k===2)normals.push(-co*.45,-si*.45,.893);
          else normals.push(-co,-si,0);
        }
        const n=sides.length;join(first,first+n);join(first+2*n,first+3*n);join(first+3*n,first+4*n);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(indices);mesh(g,geo,m,x,y,z);
  }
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
    // CYCOM ARGB keeps its seven-blade rotor and badge but gets the opal blades and the diffuser ring.
    const lit=style==='argb'||style==='cycomArgb';
    const rot=group(f,0,0,1.3);rot.name='Rotor';rot.userData.giro=style==='gamma'?1.25:style==='argb'?1:.9;blades(rot,r,style==='gamma'?9:style==='argb'?9:7,lit?'argb':style,phase);
    cyl(rot,0,0,.1,r*.318,d*.95,abs,'z',48,r*.342);
    badge(rot,0,0,d*.49+.4,r*.289,style==='gamma'?'GAMEMAX':style==='argb'?'ESGAMING':'CYCOM');
    if(style==='gamma') {ring(f,0,0,d-.2,r+1.0,1.05,green);ring(f,0,0,d-1.05,r-1.0,.55,green);litFans.push({f,mats:[green],tipo:'gamma'});}
    if(lit){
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
  for(const k of ['psuVent','band','strip']){
    const [a,b,c,d]=cutouts[k];grille(back,(a+c)/2,(b+d)/2,0,c-a+2,d-b+2,k==='fan'?4.3:3.5);
  }
  const ventFinish=material('Chapa perforada · extractor',0x292c32,.34,.38,{side:T.DoubleSide});
  punchedPanel(back,66,207,.27,115.6,115.6,4.7,false,ventFinish);
  for(const sx of [-1,1])for(const sy of [-1,1])screw(back,66+sx*52.5,207+sy*52.5,.75,2.3);
  for(const x of [-126,-54])for(const y of [30,168])screw(back,x,y,.75,2.2);
  // Thumbscrews holding the glass panel (right) and the service panel (left).
  for(const x of [-129.5,129.5])for(const y of [62,268]){
    cyl(back,x,y,2.2,5.2,1.2,satin,'z',28);cyl(back,x,y,5.1,3.96,4.6,knurl,'z',36);cyl(back,x,y,7.45,3.8,.3,satin,'z',32);
    for(let i=0;i<24;i++){const a=tau*i/24;cyl(back,x+Math.cos(a)*3.96,y+Math.sin(a)*3.96,5.1,.34,3.85,knurl,'z',6);}
  }
  // M.2_1 occupies the space above PCIEX16. The Radeon uses case positions 2 and 3.
  const coverMat=material('Tapas de ranura · acero negro',0x15181c,.35,.5);
  for(const y of [slotY[0],slotY[3],slotY[4]]){
    const vents=[];
    for(let k=0;k<12;k++){const x=-27+k*7.45;vents.push(rrect(x-1.85,y-4.1,x+1.85,y+4.1,1.65));}
    sheet(back,rrect(-35,y-8.7,71,y+8.7,.85),vents,-1.45,.8,coverMat);
    box(back,18,y-7.8,-2.25,103,.85,2.6,coverMat,.24);
  }
  // Folded expansion-slot latch and the five fasteners on the free end of the brackets.
  box(back,77.2,83.6,1.15,11.2,100.2,1.0,steel,.45);
  box(back,82.5,83.6,2.1,.95,99,2.7,steel,.3);
  for(const y of slotY){cyl(back,77,y,2.0,3.2,.64,satin,'z',24);screw(back,77,y,2.68,2.28);}
  const includedFans=[['ladoInf','05 · ESGaming lateral inferior',97,95,-99,'z'],['ladoSup','06 · ESGaming lateral superior',97,217,-99,'z'],['trasero','07 · ESGaming trasero',-146.4,207,66,'front']];
  for(const [id,n,x,y,z,face] of includedFans)fan(part(id,n),x,y,z,120,25,face,'argb',y*.04);
  for(const [i,x] of [-65,57].entries()){
    fan(part('suelo'+i,'CYCOM ARGB · base '+(i+1)),x,34,51,120,25,'up','cycomArgb',i*.28);
    fan(part('techo'+i,'CYCOM ARGB · techo '+(i+1)),x,298.5,51,120,25,'down','cycomArgb',i*.52);
  }
  const board=part('board','ASUS PRIME B550M-A AC · micro-ATX');
  board.position.y=9;
  box(board,-33,163,-38.8,244,244,1.6,pcb,.65);
  const boardTexture=texture(1024,1024,(a,w,h)=>{
    a.fillStyle='#282a29';a.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){const v=Math.floor(30+random()*44);a.fillStyle='rgba('+v+','+v+','+v+',0.24)';a.fillRect(random()*w,random()*h,1.8,1.8);}
    for(let net=0;net<115;net++){
      const x=random()*w,y=random()*h,bend=15+random()*101,len=34+random()*92,sgn=random()>.5?1:-1;
      a.lineWidth=.78;a.strokeStyle=net%4?'#32352f':'#3a3d34';
      for(let lane=0;lane<4;lane++){const yy=y+lane*3;a.beginPath();a.moveTo(x,yy);a.lineTo(x+len,yy);a.lineTo(x+len+bend,yy+sgn*bend);a.lineTo(x+len+bend+20,yy+sgn*bend);a.stroke();}
    }
    a.save();a.beginPath();a.moveTo(0,590);a.lineTo(360,590);a.lineTo(730,1024);a.lineTo(0,1024);a.clip();
    for(let i=-900;i<1500;i+=31){a.fillStyle=(i%2?'#939793':'#626662');a.beginPath();a.moveTo(i,550);a.lineTo(i+6,550);a.lineTo(i+593,1070);a.lineTo(i+584,1070);a.fill();}a.restore();
    // Silkscreen landmarks registered to the connector footprints in the ASUS layout.
    const S=w/244;
    function traces(x,y,points,count,gap){
      a.save();a.translate((x+155)*S,(285-y)*S);a.scale(S,-S);
      for(let i=0;i<count;i++){
        const d=(i-(count-1)*.5)*gap;a.strokeStyle=i%4?'#41463a':'#45493b';a.lineWidth=.17;
        a.beginPath();for(let j=0;j<points.length;j++){const [u,v]=points[j];if(j===0)a.moveTo(u,v+d);else a.lineTo(u,v+d);}
        a.stroke();const end=points[points.length-1];a.beginPath();a.fillStyle='#746d4e';a.arc(end[0],end[1]+d,.24,0,tau);a.fill();
      }a.restore();
    }
    traces(-5,220,[[0,0],[7,0],[13,-6],[17,-6],[22,-11],[30,-11]],20,.46);
    traces(-6,167,[[0,0],[9,0],[20,11],[25,11],[28,14],[40,14]],23,.45);
    traces(-110,96,[[0,0],[37,0],[47,-10],[61,-10],[77,-26],[98,-26]],17,.46);
    traces(-58,114,[[0,0],[14,0],[20,6],[40,6],[48,14]],12,.43);
    traces(27,72,[[0,0],[7,0],[14,-7],[24,-7],[34,-17]],14,.43);
    traces(-101,239,[[0,0],[9,0],[19,10],[34,10],[37,7]],12,.50);
    function silk(x,y,str,size=2.05,angle=0,bold=false){
      a.save();a.translate((x+155)*S,(285-y)*S);a.rotate(angle);a.fillStyle='#d0d0bf';
      a.font=(bold?'bold ':'')+(size*S)+'px '+(bold?'Arial':'monospace');a.fillText(str,0,0);a.restore();
    }
    for(const [x,y,s] of [[-121,259,'DIGI+ VRM'],[-108,272,'EATX12V'],[-141,53,'AAFP'],[-79,54,'COM'],[-48,54,'USB_E12'],[-19,54,'USB_E34'],[2,55,'SPDIF_OUT'],[56,56,'SATA6G_1~4'],[-2,127,'M.2_1(SOCKET3)'],[-2,78,'M.2_2(SOCKET3)'],[-122,145,'CHA_FAN1'],[72,190,'EATXPWR']])silk(x,y,s,1.8);
    silk(-78,109,'PRIME B550M-A AC',4.1,0,true);silk(-66,136,'ASUS',4.5,0,true);
    for(const [x,mark] of [[-116.3,'22110'],[-86.3,'2280'],[-66.3,'2260'],[-48.3,'2242']])silk(x-2.8,117.4,mark,1.48);
    for(const [i,x] of [29.4,38.7,48.0,57.3].entries())silk(x-2.2,169,'DDR4 DIMM_'+['A1','A2','B1','B2'][i],1.64,-Math.PI/2);
    for(const [x,y] of [[-105,142],[-12,250],[67,199],[-118,88],[-77,68],[36,81]]){
      for(let i=0;i<12;i++){const px=(x+155)*S+i*3.6,py=(285-y)*S;a.beginPath();a.fillStyle='#988f6e';a.arc(px,py+(i%3)*3.6,1.12,0,tau);a.fill();}
    }
  });
  plane(board,-33,163,-37.96,244,244,material('Serigrafía PRIME',0xffffff,.13,.49,{map:boardTexture}));
  const solderMask=texture(1024,1024,(a,w,h)=>{
    a.fillStyle='#292d27';a.fillRect(0,0,w,h);
    const S=w/244;
    function pad(x,y,r=.55){
      const u=(89-x)*S,v=(285-y)*S;
      a.beginPath();a.fillStyle='#a8aaa0';a.ellipse(u,v,r*S,r*S*.76,0,0,tau);a.fill();
      a.beginPath();a.fillStyle='#51534b';a.arc(u,v,r*S*.29,0,tau);a.fill();
    }
    a.lineWidth=.77;a.strokeStyle='#41463b';
    for(let k=0;k<110;k++){
      const u=rnd()*w,v=rnd()*h,len=10+rnd()*78,bend=9+rnd()*31;
      a.beginPath();a.moveTo(u,v);a.lineTo(u+len,v);a.lineTo(u+len+bend,v-bend);a.lineTo(u+len+bend+12,v-bend);a.stroke();
    }
    for(const x of [29.4,38.7,48.0,57.3])for(let i=0;i<144;i++)for(const s of [-1,1])pad(x+s*1.53,128.4+i*.89,.46);
    for(const [y,n] of [[103.2,82],[82.35,18],[63.4,18]])for(let i=0;i<n;i++)for(const s of [-1,1])pad(-111+i*1.02,y+s*1.35,.53);
    for(let i=0;i<12;i++)for(const x of [74.8,79])pad(x,161+i*4.2,.83);
    for(let k=0;k<9;k++)for(let i=0;i<12;i++)pad(-126+14*k,70+i*.95,.39);
  });
  plane(board,-33,163,-39.63,244,244,material('Cara de soldadura del PCB',0xffffff,.21,.52,{map:solderMask})).rotation.y=Math.PI;
  const am4=group(board,-26,191.5,-37.9);
  for(const sign of [-1,1]){
    box(am4,0,sign*44.9,3,62,7.6,6.1,rubber,1.1);
    box(am4,0,sign*43.7,7.15,16,7.4,3.5,abs,1);
    for(const x of [-27,27]){cyl(am4,x,sign*45,5.8,3.7,.85,satin,'z');screw(am4,x,sign*45,6.48,2.55);}
  }
  const socketBack=group(board,-26,191.5,-40,'back');
  polygon(socketBack,octagon(64,100,5),.03,1.34,satin);
  polygon(socketBack,octagon(52,59,6),1.39,.75,rubber);
  for(const x of [-27,27])for(const y of [-45,45])cyl(socketBack,x,y,1.93,3.9,1.6,tin,'z',24);
  for(const [xx,yy] of [[-121,277.5],[10.2,277.5],[82.4,277.5],[-144.5,120],[10.2,120],[82.4,120],[-144.5,74.5],[10.2,54.2]]){
    cyl(board,xx,yy,-43,2.7,7,gold,'z',6);cyl(board,xx,yy,-37.6,3.6,.4,gold,'z',24);screw(board,xx,yy,-37.1);
  }
  // ASUS PRIME B550M-A AC rear I/O, from the manual (section 1.2.2), top to bottom:
  // PS/2 + USB, VGA + DVI-D, HDMI, USB 10 Gb/s, Wi-Fi, LAN + USB, audio.
  // p is the distance along the 158.75 mm aperture, o the height above the board's surface.
  const ioY=p=>293.75-(4+.95*p), ioZ=o=>-38+o;
  for(const [p,o,h,m] of [[10.7,38.5,13.4,tin],[42,37.5,38,tin],[75,9.5,15.5,tin],[98,15,13.4,tin],[117.8,36,9,gold],[136.4,38,16.4,tin],[153.6,37.5,10.6,abs]]){
    box(board,-144.4,ioY(p)-9,ioZ(o/2),18.4,h,o,m,.5);
  }
  // VRM heatsink, inductors, MOSFETs, and capacitors.
  const vrm=group(board,24,-4,0);
  box(vrm,-117,218,-31,18,70,13,silver,1.3);
  for(let k=0;k<7;k++){
    const fin=box(vrm,-125.3+k*2.8,218,-21.8,1.6,69,6.9,nickel,.4);fin.rotation.x=.013*(k-3);
  }
  for(let k=0;k<7;k++){
    const yy=185+k*9;box(vrm,-102.5,yy,-34,7.4,7.2,7.6,satin,.9);
    cyl(vrm,-94,yy,-33.5,2.8,8,tin,'z',16);cyl(vrm,-94,yy,-29.4,2.25,.25,silver,'z',16);
  }
  for(let k=0;k<6;k++){box(board,-52+k*9.2,244.4,-34.6,7.4,7,6.7,satin,.8);box(board,-52+k*9.2,252.7,-36,5.4,4.8,3.6,chip);}
  for(let k=0;k<190;k++){
    const x=-145+random()*221,y=46+random()*229;
    const w=1.15+random()*2.4,h=.75+random()*1.3;
    box(board,x,y,-37.46,w,h,.62,k%3?tin:gold);
    if(k%3===0)box(board,x,y,-37.09,w*.6,h*.87,.25,chip);
  }
  const tan=material('Condensador cerámico multicapa',0x968263,.13,.51);
  for(const [x,y,cols,rows] of [[-83,241,5,3],[-59,249,6,3],[-50,156,8,2],[17,145,4,5],[-108,90,6,3],[38,87,4,6],[-19,55,6,3]]){
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const xx=x+i*2.15,yy=y+j*2.05;
      box(board,xx,yy,-37.55,1.42,.79,.51,tin);
      box(board,xx,yy,-37.27,.79,.75,.39,(i+j)%4===0?chip:tan);
    }
  }
  for(const [x,y,w,h] of [[-121,102,12,14],[-116,68,7,9],[-64,76,18,18],[45,88,21,21],[23,153,9,8],[49,265,8,8]]){
    box(board,x,y,-36.6,w,h,2.5,chip,.6);
    for(let k=1;k<=7;k++)for(const side of [-1,1])box(board,x+side*(w*.5+.35),y-h/2+k*h/8,-37.1,1.5,.43,.48,tin);
  }
  const chipset=group(board,21.4,83.4,-36.8);
  polygon(chipset,octagon(34.8,30,3.1),.15,3.3,silver);
  for(let i=0;i<9;i++){
    const x=-15.1+i*3.55;const fin=box(chipset,x,0,4.95,2.05,24.7,3.3,nickel,.32);fin.rotation.z=-.13;
  }
  polygon(chipset,[[-15,-12],[4,-12],[14,0],[14,7],[8,7],[-3,-3],[-15,-3]],6.64,.56,silver);
  label(chipset,-4.3,-7.2,7.26,13,3.4,'ASUS','#42494d');
  cyl(board,-105.6,154.4,-34.8,10.6,4.9,abs,'z');cyl(board,-105.6,154.4,-32,9.7,1.9,nickel,'z');
  label(board,-105.6,154.5,-31.0,13.8,3.0,'CR2032','#62696b');
  box(board,-115.2,154.4,-31.5,2.8,4.8,2.6,tin,.35);
  for(const [y,w] of [[103.2,90],[82.35,26],[63.4,26]]){
    const x=-113+w/2;
    box(board,x,y,-33.7,w,7.4,8.4,abs,.5);
    box(board,x,y,-29.28,w-3,2.2,.53,cavity);
    for(let k=0;k<Math.floor(w/.98)-4;k++)box(board,x-w/2+2.7+k*.98,y+.84,-28.97,.34,.4,.15,tin);
    box(board,-103.2,y,-28.94,1.55,2.35,.6,abs,.2);
    if(w>30)poly(board,[[-4,-2.7],[1,-2.7],[5,-5],[6,-4],[4,2.8],[-4,2.8]],x+w/2,y,-31,2.1,satin);
  }
  for(let i=0;i<4;i++){
    const x=26.4+i*16.1;
    box(board,x,46.5,-32.6,14,7.2,10.4,abs,.45);
    box(board,x,46.5,-27.3,11.5,3.25,.28,cavity);
    box(board,x-1.1,45.8,-27.1,7.8,.75,.28,tin);
  }
  function header(x,y,count,color=abs){
    box(board,x,y,-36.6,count*2.54+1,5.9,2.5,color,.3);
    for(const yy of [-1.27,1.27])for(let i=0;i<count;i++){
      if(i===count-1&&yy>0)continue;
      box(board,x+(i-(count-1)/2)*2.54,y+yy,-33.7,.62,.62,5.2,gold,.12);
    }
  }
  for(const x of [-103,-69,-46,-23,3])header(x,48,5);
  header(-83,145,4);header(13,263,2);header(13,273,2);
  const usb19=group(board,81,140,-37.8);
  sheet(usb19,rrect(-4.4,-10.8,4.4,10.8,.45),[rrect(-3.28,-9.65,3.28,9.65,.25)],.1,7.5,abs);
  for(let j=0;j<10;j++)for(const sx of [-1,1]){
    if(j===9&&sx>0)continue;
    box(usb19,sx*1.02,-9+2*j,3.15,.49,.49,5.8,tin,.10);
  }
  for(let i=0;i<4;i++){const y=60+i*9;cyl(board,-145,y,-33,3.15,9,tin,'z',20);cyl(board,-145,y,-28.35,2.7,.42,gold,'z',20);}
  const eps=group(board,-104.5,274.5,-37.9);
  box(eps,0,0,4.3,17.5,9.6,8.6,abs,.48);
  for(let i=0;i<4;i++)for(const y of [-2.1,2.1])box(eps,-6.3+4.2*i,y,8.68,3.2,3.2,.16,cavity);
  // I/O shield and connector faces, as seen through the rear aperture. Same axes as `back`.
  const ioPlate=group(board,-160.9,-9,0,'rear'),ioHoles=[];
  const ioFinish=material('Placa I/O · acero satinado',0xa0a6a8,.72,.39);
  const usbBlue=material('USB 5 Gb/s · azul',0x2c63b8,.05,.42), usbTeal=material('USB 10 Gb/s · turquesa',0x1d9c9c,.05,.42);
  function shell(x,y,w,h,inner=[w-.9,h-.9],dx=0) {
    ioHoles.push(rrect(x-w/2-.08,y-h/2-.08,x+w/2+.08,y+h/2+.08,.26));
    sheet(ioPlate,rrect(x-w/2,y-h/2,x+w/2,y+h/2,.27),
      [rrect(x+dx-inner[0]/2,y-inner[1]/2,x+dx+inner[0]/2,y+inner[1]/2,.20)],-4.9,5.35,tin);
    box(ioPlate,x+dx,y,-4.98,inner[0],inner[1],.15,cavity);
  }
  function usb(o,p,m) {
    const x=ioZ(o),y=ioY(p);shell(x,y,5.9,13.2);
    box(ioPlate,x+1.05,y,-2.08,1.45,11.2,3.95,m,.18);
    for(let j=0;j<4;j++)box(ioPlate,x+.29,y-3.6+j*2.4,-1.5,.12,.61,2.5,gold);
  }
  function standoffs(x,y,spread) {
    for(const s of [-1,1]){cyl(ioPlate,x,y+s*spread,.65,2.55,1.3,nickel,'z',6);cyl(ioPlate,x,y+s*spread,1.32,1.15,.06,cavity,'z',12);}
  }
  for(const o of [3.2,10])usb(o,10.7,usbBlue);
  {const x=ioZ(32.5),y=ioY(10.7);
    box(ioPlate,x,y,.05,12.2,12.2,.4,abs,.8);
    arcDisc(ioPlate,x,y,.33,4.7,.3,material('PS/2 · morado',0x7d5bc0,.05,.45),0,Math.PI);
    arcDisc(ioPlate,x,y,.33,4.7,.3,material('PS/2 · verde',0x58a64a,.05,.45),Math.PI,tau);
    for(const [dx,dy] of [[-2.5,0],[-1.36,2.26],[1.36,2.26],[2.5,0],[-1.15,-2.35],[1.15,-2.35]])cyl(ioPlate,x+dx,y+dy,.51,.46,.06,cavity,'z',12);
    box(ioPlate,x,y-.58,.52,1.23,1.9,.06,cavity);}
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
    for(let i=0;i<8;i++)rod(ioPlate,[x-2.9,y-4.5+i*1.22,-4.2],[x-1.3,y-4.5+i*1.22,-2.0],.13,gold,6);
    box(ioPlate,x-5.2,y,.39,2.8,6,.04,cavity);
    for(const [dy,c] of [[-5.9,0xf0a030],[5.9,0x63d063]])box(ioPlate,x+5.15,y+dy,.42,1.7,3.1,.06,material('LED LAN '+c.toString(16),c,.1,.4,{emissive:c,emissiveIntensity:.5}));}
  for(const o of [3.6,10.8])usb(o,136.4,usbBlue);
  {box(ioPlate,ioZ(20.5),ioY(153.6),.05,37,10.6,.4,abs,.6);
    for(const [o,c] of [[8,0xe48bb6],[20.5,0x8fd14f],[32.5,0x6cc3e8]]){
      cyl(ioPlate,ioZ(o),ioY(153.6),.38,4.2,.3,material('Audio '+c.toString(16),c,.04,.42),'z',28);
      cyl(ioPlate,ioZ(o),ioY(153.6),.55,1.9,.06,cavity,'z',20);
    }}
  sheet(ioPlate,rrect(-40.4,135.15,3.8,293.65,.35),ioHoles,-.65,.60,ioFinish);
  for(const [x,y,w,txt] of [[-16,218,10,'HDMI'],[-14,197,11,'SS 10'],[-17,178,7,'Wi-Fi']])label(ioPlate,x,y,.07,w,2.7,txt,'#52565a');
  // The AM4 socket and its retention lever belong to the board; the 'cpu' part is only the processor,
  // so it can be lifted out (or fly in) on its own. Same coordinates as the processor group.
  const zocaloCpu=group(board,36,-10.5-board.position.y,0);
  box(zocaloCpu,-62,211,-35,54,53,5,rubber,1.6);
  // Lever closed: a straight rod along the socket's side, on a small pivot block.
  box(zocaloCpu,-87.3,235.2,-33.4,3.2,3.6,3.2,rubber,.6);
  rod(zocaloCpu,[-87.3,235,-31.4],[-87.3,187,-31.4],.62,nickel,10);
  const socket=part('cpu','AMD Ryzen 5 5600X · AM4');socket.position.set(36,-10.5,0);
  box(socket,-62,211,-31.2,40,40,2.8,pcb,1);
  box(socket,-62,211,-28.8,37.5,37.5,2.3,nickel,2.5);label(socket,-62,211,-27.58,25,8,'RYZEN','#51555b');
  label(socket,-62,201.8,-27.56,20,2.3,'AMD Ryzen 5 5600X','#545a5a',500);
  // The board drawing is 244 mm square. Its primary M.2 socket is above PCIEX16,
  // with the connector on the DIMM side and the 2280 mounting eye towards the rear I/O.
  const dimmXs=[29.4,38.7,48.0,57.3],dimmY=192.6;
  const slotGrey=material('DIMM A2/B2 · gris',0x626367,.13,.43);
  for(const [i,x] of dimmXs.entries()){
    const finish=i%2?slotGrey:abs;
    for(const side of [-1,1])box(board,x+side*1.96,dimmY,-33.6,2.35,142,8.6,finish,.45);
    box(board,x,dimmY,-36.35,4,136,2.2,cavity);
    box(board,x,dimmY+4.4,-31.9,2,1.5,7.4,finish,.18);
    for(const s of [-1,1]){
      const latch=box(board,x,dimmY+s*69.8,-31,5.4,6.7,11.2,finish,.85);latch.rotation.x=-s*.1;
      box(board,x,dimmY+s*67.4,-25.6,4.2,2.4,1.1,finish,.35);
    }
    if(i===2)for(let j=0;j<76;j++)box(board,x+.06,dimmY-62.5+j*1.66,-33.7,1.55,.31,.55,tin);
  }
  const dimmPCB=material('UDIMM · laminado negro',0x222623,.11,.51);
  const spreaderMetal=material('HyperX · aluminio negro',0x24272b,.62,.34);
  const memLabel=texture(640,224,(a,w,h)=>{
    a.fillStyle='#e9e8de';a.fillRect(0,0,w,h);a.fillStyle='#252a2b';a.font='italic bold 54px Arial';a.fillText('PATRIOT',18,61);
    a.font='23px Arial';a.fillText('SIGNATURE LINE',20,94);a.font='bold 31px Arial';a.fillText('16 GB DDR4',20,145);
    a.font='22px monospace';a.fillText('3200 MT/s   CL22',20,186);
    for(let i=0;i<60;i++){a.fillRect(375+i*4,34,1+(i*7%3),100);}
    a.font='19px monospace';a.fillText('DDR4 UDIMM',380,164);
  });
  const inventory=material('Etiqueta Signature Line',0xffffff,0,.59,{map:memLabel});
  const contactsTex=texture(1536,64,(a,w,h)=>{
    a.fillStyle='#262a24';a.fillRect(0,0,w,h);
    for(const [start,end,count] of [[0,.527,76],[.547,1,68]]){
      const pitch=(end-start)*w/count;
      for(let i=0;i<count;i++){a.fillStyle=i%6===0?'#c9a968':'#d9b875';a.fillRect(start*w+i*pitch+1,1,pitch-2,h-2);}
    }
    a.clearRect(w*.527,0,w*.020,h);
  });
  const fingers=material('DDR4 · contactos dorados',0xffffff,.55,.34,{map:contactsTex,alphaTest:.4});
  // Slot 0 is the one closest to the CPU: the two HyperX first, then an empty slot, then the Patriot.
  const modules=[['hyper1','Kingston HyperX 8 GB · 1',0,true],['hyper2','Kingston HyperX 8 GB · 2',1,true],['patriot','Patriot Signature 16 GB',3,false]];
  const moduleBasis=new T.Matrix4().makeBasis(V(0,1,0),V(0,0,1),V(1,0,0));
  for(const [id,name,slot,armored] of modules){
    const ram=part(id,name),f=group(ram,dimmXs[slot],dimmY+9,-34.1);f.quaternion.setFromRotationMatrix(moduleBasis);
    const outline=[[-66.7,.7],[-61.5,.18],[3.5,0],[3.5,3],[5.3,3],[5.3,0],[60.5,.32],[66.7,.9],[66.7,12.2],[64.9,12.5],[64.9,15.2],[66.7,15.5],[66.7,29.6],[65.5,30.9],[-65.5,30.9],[-66.7,29.6],[-66.7,15.5],[-64.9,15.2],[-64.9,12.5],[-66.7,12.2]];
    polygon(f,outline,-.70,1.4,dimmPCB);
    plane(f,0,2.3,.72,129.6,3.45,fingers);
    const backFingers=plane(f,0,2.3,-.72,129.6,3.45,fingers);backFingers.rotation.y=Math.PI;
    const backUv=backFingers.geometry.attributes.uv;
    for(let k=0;k<backUv.count;k++)backUv.setX(k,1-backUv.getX(k));
    if(armored){
      const profile=[[-65,7],[-60,5.7],[-16,5.7],[-12,8],[43,8],[47,5.8],[63,5.8],[65,8.4],[65,29],[61,32.4],[48,32.4],[45,30.1],[1,30.1],[-3,32.8],[-62,32.8],[-65,29.8]];
      for(const s of [-1,1]){
        const face=group(f,0,0,s*1.7);if(s<0)face.rotation.y=Math.PI;
        polygon(face,profile,0,1.0,spreaderMetal);
        poly(face,[[-58,10],[-54,14],[-5,14],[2,20],[48,20],[54,24],[58,24],[51,17],[3,17],[-4,11]],0,0,1.04,.34,satin);
        for(let k=0;k<8;k++)poly(face,[[0,0],[2.4,0],[7,5],[4.8,5]],-52+k*5.4,25.1,1.04,.48,satin);
        label(face,21,13.6,1.46,29,6.25,'HyperX','#d2d4d5',700);
        label(face,-37.5,19.6,1.07,16,3.4,'DDR4','#a0a4a5',600);
      }
      for(let k=0;k<9;k++)box(f,-56+k*13.7,32.2,0,8.8,1.7,4.5,spreaderMetal,.36);
    }else{
      for(let i=0;i<8;i++){
        const x=-55.1+i*15.6;box(f,x,18,1.36,11.2,15.2,1.25,chip,.38);
        for(let k=0;k<3;k++)box(f,x-3.6+k*3.4,8.5,.97,1.55,.81,.51,tin,.16);
        if(i>=4)label(f,x,18,2.01,7.7,1.55,'DDR4','#737975',500);
      }
      box(f,2.2,26.7,1.0,3.2,2.5,.6,chip,.22);
      plane(f,-32,17,2.06,49.5,17.3,inventory);
    }
  }
  const nvme=part('nvme','Kioxia BG6 · M.2 2280 · 512 GB');
  const ssdX=-46.8,ssdY=131.0,base=group(nvme,ssdX,ssdY,-32.9);
  const m2Green=material('BG6 · PCB verde',0x26593d,.21,.42);
  const m2Form=[[-39.6,-10.2],[-38.7,-11],[35.4,-11],[35.4,-10.1],[40,-10.1],[40,-7.5],[36.1,-7.5],[36.1,-6.25],[40,-6.25],[40,10.1],[35.4,10.1],[35.4,11],[-38.7,11],[-40,9.7],[-40,2.0]];
  for(let i=0;i<=12;i++){const a=Math.PI/2-i*Math.PI/12;m2Form.push([-40+2.0*Math.cos(a),2.0*Math.sin(a)]);}
  m2Form.push([-40,-9.7]);polygon(base,m2Form,-.40,.80,m2Green);
  mesh(base,new T.RingGeometry(2.06,3.5,32,1,-Math.PI/2,Math.PI),gold,-40,0,.416);
  for(let k=0;k<33;k++){
    const yy=-9.55+k*.59;if(yy>-7.55&&yy<-6.12)continue;
    box(base,37.82,yy,.44,3.85,.34,.09,gold);
  }
  for(const [x,y,w,h] of [[18.4,.8,11.5,12.6],[-.1,.7,17.1,14.8]]){
    box(base,x,y,1.02,w,h,1.17,chip,.35);
  }
  for(let i=0;i<21;i++){
    const x=-31+(i%7)*3,y=-6.6+Math.floor(i/7)*3.1;
    box(base,x,y,.6,1.35,.72,.4,i%4===0?gold:tin);
  }
  const sticker=texture(896,272,(a,W,H)=>{
    a.fillStyle='#e8e9e3';a.fillRect(0,0,W,H);a.fillStyle='#282d2e';a.font='bold 70px Arial';a.fillText('KIOXIA',17,78);
    a.fillStyle='#384649';a.font='bold 37px Arial';a.fillText('BG6   512 GB',394,73);
    a.font='32px monospace';a.fillText('KBG60ZNV512G',20,137);
    a.font='24px Arial';a.fillText('NVMe   PCIe Gen4 x4',21,185);
    for(let i=0;i<95;i++)a.fillRect(23+i*5,207,1+(i*11%3),40);
    a.font='22px monospace';a.fillText('M.2 2280',657,237);
  });
  plane(base,3.0,.5,1.68,56.8,17.25,material('Etiqueta BG6 · 512 GB',0xffffff,.03,.58,{map:sticker}));
  for(const [x,y] of [[-6.3,ssdY-9],[-6.3,73.8]]){
    for(const stop of (y===ssdY-9?[42,60,80,110]:[42,60,80])){
      cyl(board,x-stop,y,-37.66,2.57,.55,gold,'z',24);
      cyl(board,x-stop,y,-37.31,1.44,.16,cavity,'z',16);
    }
    box(board,x,y,-34.8,6.6,23.1,5.15,abs,.42);
    box(board,x-2.75,y,-33.14,1.23,20.9,.79,cavity);
    for(const s of [-1,1])box(board,x,y+s*10.9,-34,4.4,1.4,4.0,tin,.23);
  }
  cyl(board,ssdX-39.8,ssdY-9,-35.35,2.45,4.7,gold,'z',6);
  screw(board,ssdX-39.8,ssdY-9,-32.0,2.36);
  const cooler=part('cooler','GameMax Gamma 500 Green · torre y cinco heatpipes');
  cooler.position.set(33.5,-10.5,0);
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
  gpu.position.y=-20.32;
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
  // The upper row of the Radeon carries DisplayPort ×2 and HDMI ×2.
  const bracket=group(gpu,-160.9,0,0,'rear');
  const dp=[[-8,-2.55],[8,-2.55],[8,1.05],[6.5,2.55],[-8,2.55]];
  const hdmi=[[-7.25,2.75],[7.25,2.75],[7.25,.4],[5.1,-2.75],[-5.1,-2.75],[-7.25,.4]];
  const outputs=[[-21,dp],[-1,dp],[19.5,hdmi],[39.5,hdmi]];
  const shifted=(shape,x,y,sx=1,sy=sx)=>shape.map(([u,v])=>[x+u*sx,y+v*sy]);
  const bracketHoles=outputs.map(([x,s])=>shifted(s,x,125.5,1.12,1.19));
  for(let k=0;k<13;k++){
    const x=-27+k*7.35;
    bracketHoles.push([[x-2.4,99.15],[x+.05,99.15],[x+4.1,108.25],[x+1.65,108.25]]);
  }
  const bracketMetal=material('Bracket PCIe · acero cepillado',0x91999c,.79,.34);
  sheet(bracket,rrect(-36,94.1,70,134.3,.9),bracketHoles,-1.47,.76,bracketMetal);
  for(const [x,shape] of outputs){
    sheet(bracket,shifted(shape,x,125.5,1.06,1.10),[shifted(shape,x,125.5,.90,.84)],-4.0,4.45,tin);
    poly(bracket,shape,x,125.5,-4.18,.16,cavity);
    box(bracket,x,125.55,-2.05,shape===dp?12.2:10.2,.74,2.8,abs,.15);
    for(let i=0;i<14;i++)box(bracket,x-4.4+i*.68,125.95,-1.73,.30,.06,1.8,gold);
  }
  const loom=part('loom','Cableado · alimentación y datos');
  const sleeve=material('Funda textil de alimentación',0x25292f,.13,.63);
  for(let bank=0;bank<2;bank++)for(let i=0;i<8;i++){
    const x=14+bank*19+(i%4-1.5)*3.25,rank=Math.floor(i/4);
    tube(loom,[[x,123,87+rank*4],[x,129+rank*1.7,97+rank*3],[x+.8,124,109+i%4*1.2+rank*2.9],[x+2.2,104,117+i%4*.65+rank*2.7],[x+5,76,112+rank*2.6],[x+13,65.5,91+rank*2.7],[x+26,61.5,32+rank*3.2],[x+39,63,-6+rank*3],[x+52,76,-51]],1.53,sleeve,47,8);
  }
  for(let bank=0;bank<2;bank++){const comb=box(loom,17+bank*19,93,119.8,14.3,3.0,2.3,abs,.5);comb.rotation.z=.08;}
  const atx=group(board,77,183,-37.82);
  const pins24=[];
  for(let i=0;i<12;i++)for(const side of [-1,1]){
    const x=side*2.1,y=(i-5.5)*4.2;
    const keyed=[[-1.65,-1.65],[1.65,-1.65],[1.65,.79],[.8,1.65],[-1.65,1.65]];
    pins24.push((i+(side>0?1:0))%3===0?rrect(x-1.65,y-1.65,x+1.65,y+1.65,.10):keyed.map(([u,v])=>[x+u,y+v]));
    box(atx,x,y,4.7,.66,.66,6.5,tin,.12);
  }
  sheet(atx,rrect(-5.6,-25.7,5.6,25.7,.78),pins24,.5,10.7,abs);
  box(atx,5.6,0,7.25,1.35,11.4,4.2,satin,.5);
  for(let i=0;i<12;i++){
    const yy=173+i*3.5;
    tube(loom,[[77,yy,-24],[78,yy,-14],[86,yy-2,-7],[92,yy-6,-13],[96,yy-11,-34],[91,yy-16,-56],[75,yy-20,-63],[54,yy-25,-63],[29,yy-30,-67],[16,yy-37,-84]],1.23,sleeve,34,8);
  }
  const ties=material('Guías de cable',0x22262a,.07,.61);
  box(loom,94,189,-27,3.6,43.5,3.1,ties,1.0);
  for(let i=0;i<8;i++){const x=-111+(i%4)*4.1,z=-31+Math.floor(i/4)*3.4;
    tube(loom,[[x,283.5,z+1],[x,285.5,-19],[x,293,-15],[x-2,297,-32],[x-3,293,-59]],1.18,sleeve,22,7);}
  const psu=part('psu','Xilence Performance X+ · 750 W (carcasa aproximada)');
  // Mounted flush against the rear panel, between the board tray and the perforated service panel.
  box(psu,-70.6,99,-82.5,147.2,150,69.2,steel,2.1);
  box(psu,-152.55,99,-48.75,16.4,148.4,1.8,steel,.6);
  for(const y of [25,173])box(psu,-152.5,y,-82.4,16.5,1.8,67.6,steel,.65);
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
  const inletShape=[[-6.6,-11.6],[6.6,-11.6],[6.6,8.6],[3.8,11.5],[-3.8,11.5],[-6.6,8.6]];
  sheet(powerBack,rrect(-40.9,-74,41.8,74,1.1),[rrect(-32,-16,32,62,.6),rrect(-9.8,-47.5,9.8,-20.5,.9)],-.8,.8,steel);
  const psuVentMetal=material('Panal de la fuente · acero satinado',0x393f43,.44,.42,{side:T.DoubleSide});
  punchedPanel(powerBack,0,23,.08,65,79,4.0,true,psuVentMetal);
  for(let i=0;i<11;i++)box(powerBack,-25+i*5.0,23,-11.8,.86,58,6.6,satin,.20);
  sheet(powerBack,rrect(-9.7,-47.5,9.7,-20.5,1.1),[shifted(inletShape,0,-34)],-7.5,8.22,abs);
  poly(powerBack,inletShape,0,-34,-7.7,.24,cavity);
  for(const [x,y] of [[3.1,0],[-2.6,-6.9],[-2.6,6.9]])box(powerBack,x,y-34,-4.45,3.5,1.35,5.25,nickel,.20);
  box(powerBack,0,-57,.4,9.4,13.4,.8,abs,.8);
  const rocker=box(powerBack,0,-57,1.2,6.8,11.2,1.2,rubber,.6);rocker.rotation.x=.14;
  box(powerBack,0,-53.6,1.92,.7,2.4,.05,material('Serigrafía · blanco',0xe8e8e2,0,.5));
  // ── Discos ─────────────────────────────────────────────────────────────────────────────────────
  // Etiquetas pintadas en canvas. Los SSD van de pie con el conector abajo y su etiqueta se lee de
  // abajo hacia arriba; el WD Blue va de canto con los conectores hacia el frente del gabinete.
  function roundedPath(a,x,y,w,h,r){
    a.beginPath();a.moveTo(x+r,y);a.arcTo(x+w,y,x+w,y+h,r);a.arcTo(x+w,y+h,x,y+h,r);a.arcTo(x,y+h,x,y,r);a.arcTo(x,y,x+w,y,r);a.closePath();
  }
  let ink=5150;const inkRandom=()=>(ink=(ink*1664525+1013904223)>>>0)/4294967296;
  function barcode(a,x,y,w,h){
    a.fillStyle='#15181c';
    for(let u=x;u<x+w;){const bar=1+Math.floor(inkRandom()*4)*1.3;if(inkRandom()>.42)a.fillRect(u,y,bar,h);u+=bar+1+inkRandom()*2.2;}
  }
  function fineLines(a,x,y,w,rows,gap,color='rgba(30,36,44,.55)'){
    a.fillStyle=color;
    for(let i=0;i<rows;i++)for(let u=x,end=x+w*(.55+.45*inkRandom());u<end;){const word=8+inkRandom()*34;a.fillRect(u,y+i*gap,Math.min(word,end-u),gap*.42);u+=word+6;}
  }
  // Sticker: plano con mapa y esquinas recortadas por alfa. Gira 90° para que el lado largo del lienzo quede a lo largo del disco.
  function decal(g,x,y,z,w,h,name,cw,ch,paint,rot=Math.PI/2,extra={}){
    const m=material(name,0xffffff,0,.5,{map:texture(cw,ch,paint),alphaTest:.5,...extra});
    const o=plane(g,x,y,z,w,h,m);o.rotation.z=rot;return o;
  }
  // Relieve a partir de una máscara (blanco = alto): normales en espacio tangente, con v hacia arriba como el lienzo volteado.
  function normalMapFrom(mask,strength){
    const W=mask.width,H=mask.height,src=mask.getContext('2d').getImageData(0,0,W,H).data;
    const c=document.createElement('canvas');c.width=W;c.height=H;const a=c.getContext('2d'),out=a.createImageData(W,H);
    const h=(x,y)=>src[(Math.min(H-1,Math.max(0,y))*W+Math.min(W-1,Math.max(0,x)))*4]/255;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const nx=-(h(x+1,y)-h(x-1,y))*strength,ny=(h(x,y+1)-h(x,y-1))*strength,l=Math.hypot(nx,ny,1),i=(y*W+x)*4;
      out.data[i]=(nx/l*.5+.5)*255;out.data[i+1]=(ny/l*.5+.5)*255;out.data[i+2]=(.5/l+.5)*255;out.data[i+3]=255;
    }
    a.putImageData(out,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.anisotropy=8;return t;
  }

  // Western Digital Blue WD10EZEX: base fundida negra con rieles laterales, tapa de acero inoxidable con
  // la etiqueta azul y, por debajo, la placa con sus chips. Medidas del formato de 3,5″: 147 × 101,6 × 26,1.
  // Ejes locales: −x es el extremo de los conectores (hacia el frente), y a lo ancho, +z hacia la tapa.
  const drive=part('wd','Western Digital Blue · HDD SATA 3,5″ · 1 TB');
  const hdd=group(drive,-76,226,-65,'back');
  const cast=material('WD Blue · base de aluminio fundido',0x2a2d31,.38,.56);
  const stainless=material('WD Blue · tapa de acero inoxidable',0xc3c8cb,.86,.27);
  box(hdd,0,0,-.225,146.4,100.4,23.95,cast,1.0);
  for(const s of [-1,1])box(hdd,0,s*47.8,-.65,147,6,24.8,cast,.6);
  box(hdd,0,0,12.15,144.6,99.4,.8,stainless,.35);
  box(hdd,0,0,12.75,132,92,.6,stainless,.25);
  for(const x of [-69.5,69.5])for(const y of [-45.5,45.5]){
    cyl(hdd,x,y,12.8,2.0,.5,nickel,'z',20);
    for(let k=0;k<3;k++){const lobe=box(hdd,x,y,13.07,1.9,.62,.08,cavity);lobe.rotation.z=k*Math.PI/3;}
  }
  cyl(hdd,62,-30,12.57,.9,.06,cavity,'z',16);
  decal(hdd,0,0,13.1,88,112,'WD Blue · etiqueta',704,896,(a,W,Hh)=>{
    roundedPath(a,0,0,W,Hh,22);a.clip();
    const info=Hh*.2,top=Hh-info;
    let g=a.createLinearGradient(0,0,W*.4,top);g.addColorStop(0,'#1263b8');g.addColorStop(1,'#0a2e63');
    a.fillStyle=g;a.fillRect(0,0,W,top);
    g=a.createLinearGradient(W,0,W*.2,top);g.addColorStop(0,'rgba(110,190,250,.5)');g.addColorStop(1,'rgba(110,190,250,0)');
    a.fillStyle=g;a.beginPath();a.moveTo(W*.42,0);a.lineTo(W,0);a.lineTo(W,top*.5);a.lineTo(0,top*.98);a.lineTo(0,top*.7);a.closePath();a.fill();
    a.fillStyle='#fff';a.textBaseline='alphabetic';
    a.font='900 96px Arial';a.fillText('WD',44,138);let u=44+a.measureText('WD').width+16;
    a.font='400 96px Arial';a.fillText('Blue',u,138);u+=a.measureText('Blue').width+4;
    a.font='400 26px Arial';a.fillText('®',u,96);
    a.font='400 40px Arial';a.fillStyle='rgba(255,255,255,.9)';a.fillText('3.5" PC HDD',48,196);
    const cx=W*.64,cy=top*.53,R=W*.21;
    a.fillStyle='rgba(255,255,255,.13)';a.beginPath();a.arc(cx,cy,R,0,tau);a.fill();
    a.strokeStyle='#fff';a.lineWidth=7;a.lineJoin='round';a.lineCap='round';
    roundedPath(a,cx-R*.64,cy-R*.4,R*.92,R*.62,8);a.stroke();
    a.beginPath();a.moveTo(cx-R*.18,cy+R*.22);a.lineTo(cx-R*.18,cy+R*.36);a.moveTo(cx-R*.38,cy+R*.38);a.lineTo(cx+R*.02,cy+R*.38);a.stroke();
    roundedPath(a,cx+R*.4,cy-R*.46,R*.3,R*.84,6);a.stroke();
    a.fillStyle='#fff';a.beginPath();a.arc(cx+R*.55,cy-R*.26,5.5,0,tau);a.fill();
    a.font='700 118px Arial';a.fillText('1TB',42,top-44);
    a.font='600 36px Arial';a.textAlign='right';a.fillText('Western Digital',W-38,top-54);a.textAlign='left';
    a.fillStyle='#f0f1ee';a.fillRect(0,top,W,info);
    a.fillStyle='#1b2026';a.font='700 36px Arial';a.fillText('WD10EZEX',38,top+50);
    a.font='400 21px Arial';a.fillText('1 TB · SATA 6 Gb/s · 7200 RPM',38,top+80);
    barcode(a,38,top+96,250,40);fineLines(a,38,top+148,260,2,11);
    barcode(a,W-300,top+28,262,34);fineLines(a,W-300,top+76,262,6,13);
  },-Math.PI/2);
  for(const s of [-1,1])for(const x of [45,3.4,-56.6]){
    cyl(hdd,x,s*50.81,-6.7,2.25,.06,tin,'y',24);
    cyl(hdd,x,s*50.84,-6.7,1.75,.08,cavity,'y',20);
  }
  for(const x of [32.2,-12.2])for(const s of [-1,1])cyl(hdd,x,s*47.6,-13.09,1.75,.08,cavity,'z',20);
  cyl(hdd,23.5,0,-12.45,16,.5,cast,'z',48);
  cyl(hdd,23.5,0,-12.75,5.5,.4,tin,'z',32);
  box(hdd,-33,0,-12.6,78,86,.8,pcb,.3);
  const pcbParts=[[-46,14,14,14,1.1],[-25,17,11,8,.9],[-21,-16,9,9,.9],[-52,-22,7,5,.8],[-60,6,5,5,.7],[-6,22,6,4,.7]];
  for(const [x,y,w,h,t] of pcbParts)box(hdd,x,y,-13-t/2,w,h,t,chip,.25);
  for(let i=0;i<40;i++){
    const x=-68+inkRandom()*72,y=-40+inkRandom()*80;
    if(pcbParts.some(([px,py,w,h])=>Math.abs(x-px)<w/2+1.5&&Math.abs(y-py)<h/2+1.5))continue;
    const r=box(hdd,x,y,-13.22,1.6,.8,.45,i%3?tin:chip,.1);r.rotation.z=(i%2)*Math.PI/2;
  }
  // Conectores SATA en el extremo: bolsillo oscuro en la base, toma de corriente de 15 pines y de datos de 7.
  box(hdd,-73.26,-24,-8.6,.12,48,8.2,cavity);
  for(const [y,w,pins] of [[-32,22.4,15],[-11.5,10.4,7]]){
    box(hdd,-72.6,y,-9.3,2.2,w,5.0,abs,.3);
    box(hdd,-73.72,y,-9.3,.06,w-1.8,1.5,cavity);
    for(let k=0;k<pins;k++)box(hdd,-73.74,y+(k-(pins-1)/2)*1.27,-9.75,.05,.7,.4,gold);
  }
  // Removable carrier behind both SSDs. The flanges tie it into the chassis.
  const carrier=group(chassis,-72,238,-104.2,'back');
  sheet(carrier,rrect(-77,-54,77,54,2.6),[rrect(-64,-33,-12,32,4),rrect(12,-33,64,32,4)],-1.2,1.2,steel);
  for(const s of [-1,1]){
    box(carrier,s*75,0,-6.4,2.0,102,12.8,steel,.45);
    box(carrier,s*72,48,-18.2,7.6,9.8,33.2,steel,.7);
    screw(carrier,s*74.4,48,.5,1.9);
  }
  // Crucial MX100: carcasa de aluminio microgranallado con reborde y cuatro tornillos, etiqueta azul con
  // vetas claras y franja blanca. Crucial BX500: plástico negro mate, "BX" en relieve y etiqueta cian.
  const mxAlu=material('Crucial MX100 · aluminio microgranallado',0xbcc2c6,.78,.44);
  const bxShell=material('Crucial BX500 · plástico negro mate',0x1d1f22,.02,.62);
  for(const [id,name,y,partNo] of [['bx','BX500 · 1 TB',238,'CT1000BX500SSD1'],['mx','MX100 · 256 GB',237,'CT256MX100SSD1']]){
    const g=part(id,'Crucial '+name),bx=id==='bx';
    const dx=bx?-109:-35,zz=-110,b=bx?2.4:1.0;
    box(g,dx,y,zz,69.85,100,7,bx?bxShell:mxAlu,b);
    // Junta entre las dos mitades de la carcasa y toma SATA del extremo inferior (la tapan los enchufes).
    sheet(g,rrect(dx-35,y-50.075,dx+35,y+50.075,b+.075),[rrect(dx-34.5,y-49.6,dx+34.5,y+49.6,Math.max(.4,b-.4))],zz+.35,.22,cavity);
    box(g,dx-9.5,y-50.05,zz+.3,34,.3,3.2,abs,.1);
    for(const [x,w] of [[dx,9],[dx-17,14]])box(g,x,y-50.22,zz+.3,w,.06,1.4,cavity);
    const face=group(g,dx,y,zz-3.5,'back');
    if(bx){
      const cw=1024,ch=697;
      const relief=(bg,inside,edge,blur=0)=>{
        const c=document.createElement('canvas');c.width=cw;c.height=ch;const a=c.getContext('2d');
        a.fillStyle=bg;a.fillRect(0,0,cw,ch);if(blur)a.filter=`blur(${blur}px)`;
        a.font='900 560px Arial';a.textBaseline='alphabetic';a.lineJoin='round';
        a.fillStyle=inside;a.fillText('BX',36,ch-48);a.strokeStyle=edge;a.lineWidth=15;a.strokeText('BX',36,ch-48);
        return c;
      };
      const canvasTex=(c,space)=>{const t=new T.CanvasTexture(c);t.colorSpace=space;t.anisotropy=8;return t;};
      const top=material('Crucial BX500 · tapa con BX en relieve',0xffffff,.02,1,{
        map:canvasTex(relief('#1d1f22','#1a1c1f','#282b2f'),T.SRGBColorSpace),
        roughnessMap:canvasTex(relief('#9e9e9e','#5a5a5a','#707070'),T.NoColorSpace),
        normalMap:normalMapFrom(relief('#000','#000','#fff',2.5),3.2)});
      plane(face,0,0,.05,94,64,top).rotation.z=Math.PI/2;
      decal(face,-20,27,.09,32,18,'Crucial BX500 · etiqueta cian',512,288,(a,W,Hh)=>{
        roundedPath(a,0,0,W,Hh,26);const grad=a.createLinearGradient(0,0,W,Hh);grad.addColorStop(0,'#22aee6');grad.addColorStop(1,'#1188c8');
        a.fillStyle=grad;a.fill();
        a.fillStyle='#fff';a.textBaseline='alphabetic';a.textAlign='center';a.font='700 128px Arial';a.fillText('crucial',W/2,Hh*.6);
        a.textAlign='right';a.font='400 34px Arial';a.fillText('by Micron',W*.84,Hh*.84);
      });
    } else {
      sheet(face,rrect(-33.9,-49,33.9,49,1.2),[rrect(-32.5,-47.6,32.5,47.6,.8)],0,.4,mxAlu);
      for(const sx of [-31.2,31.2])for(const sy of [-46.2,46.2])screw(face,sx,sy,.05,1.1);
      decal(face,0,0,.06,86,58,'Crucial MX100 · etiqueta',1032,696,(a,W,Hh)=>{
        roundedPath(a,0,0,W,Hh,34);a.clip();
        const band=Hh*.2,top=Hh-band;
        const grad=a.createLinearGradient(0,top,W,0);grad.addColorStop(0,'#081a36');grad.addColorStop(.6,'#0f3c78');grad.addColorStop(1,'#1c6cc4');
        a.fillStyle=grad;a.fillRect(0,0,W,top);
        a.lineCap='round';a.lineJoin='round';
        for(let i=0;i<36;i++){
          const len=W*(.25+inkRandom()*.6),x0=inkRandom()*W-len*.3,y0=inkRandom()*top*1.25,amp=4+inkRandom()*18,steps=6+Math.floor(inkRandom()*10);
          a.strokeStyle=`rgba(${150+inkRandom()*70|0},${205+inkRandom()*50|0},255,${(.05+inkRandom()*.2).toFixed(2)})`;
          a.lineWidth=.7+inkRandom()*1.7;a.beginPath();
          for(let k=0;k<=steps;k++){const t=k/steps,x=x0+t*len,v=y0-t*len*.28+(k%2?amp:-amp);k?a.lineTo(x,v):a.moveTo(x,v);}
          a.stroke();
        }
        a.fillStyle='#fff';a.textBaseline='alphabetic';a.font='700 112px Arial';a.fillText('MX100',54,150);
        a.font='400 48px Arial';a.fillStyle='rgba(255,255,255,.88)';a.fillText('256GB',58,214);
        a.fillStyle='#e6e9eb';a.fillRect(0,top,W,band);
        a.fillStyle='#2b9bd8';a.fillRect(0,top,W,5);
        a.fillStyle='#14263d';a.font='700 76px Arial';a.fillText('crucial',48,top+band*.66);
        const u=48+a.measureText('crucial').width+12;
        a.font='400 24px Arial';a.fillStyle='#4b5866';a.fillText('by Micron',u,top+band*.66);
        a.textAlign='right';a.font='600 32px Arial';a.fillStyle='#3a4756';a.fillText('2.5-inch SOLID STATE DRIVE',W-48,top+band*.62);
      });
    }
    // Etiqueta de datos por debajo, contra el portadiscos.
    decal(group(g,dx,y,zz+3.5),0,0,.05,80,52,'Crucial '+(bx?'BX500':'MX100')+' · etiqueta inferior',800,520,(a,W,Hh)=>{
      roundedPath(a,0,0,W,Hh,20);a.fillStyle='#f2f3f0';a.fill();
      a.fillStyle='#16202c';a.textBaseline='alphabetic';a.font='700 54px Arial';a.fillText('crucial',36,74);
      a.font='600 30px Arial';a.fillText((bx?'BX500 1TB':'MX100 256GB')+' SSD',36,120);
      a.font='400 24px Arial';a.fillText(partNo,36,160);
      barcode(a,36,182,330,64);fineLines(a,36,270,360,6,16);
      barcode(a,W-360,40,320,56);fineLines(a,W-360,120,320,5,16);
      a.strokeStyle='#16202c';a.lineWidth=3;roundedPath(a,W-360,250,320,220,10);a.stroke();fineLines(a,W-340,276,280,9,22);
    });
  }
  for(const [i,x] of [-109,-35].entries()){
    box(loom,x,186.1,-110.1,13.5,5.7,5.2,abs,.55);
    box(loom,x-17,186.1,-110.1,17.4,5.7,5.2,abs,.55);
    tube(loom,[[x,184,-111],[x,178,-111],[x+8,174,-110],[x+46,178,-108],[13+i*4,170,-96],[18+i*4,127,-82],[22+i*3,82,-54]],1.62,rubber,38,8);
    for(let k=0;k<3;k++)tube(loom,[[x-21+k*3,184,-110],[x-21+k*3,180,-110],[x-13+k*3,176.8,-113],[x+39,182+k*1.5,-112],[12+i*4,173+k*1.5,-102],[13,153,-92+k*2.5],[3.5,135,-91+k*2.5]],.91,sleeve,34,6);
  }
  // SATA del WD Blue, en el extremo delantero del disco: la corriente baja a la fuente y los datos
  // bajan pegados a la bandeja hacia la placa.
  box(loom,3.4,194,-55.7,11.4,24.2,6.4,abs,.6);
  box(loom,3.0,214.5,-55.7,10.6,12.2,6.0,abs,.5);
  tube(loom,[[8,214.5,-55.7],[12.5,213,-55],[16.5,204,-53.6],[18,185,-53.4],[19,160,-53.6],[20,127,-55],[20.5,100,-55],[18.5,82,-52.5]],1.62,rubber,40,8);
  for(let k=0;k<4;k++){const yk=187.1+k*4.6;
    tube(loom,[[9,yk,-55.7],[12.5,yk-1,-56.6],[15,yk-8,-59+k*.4],[14,172,-61.5+k*1.2],[10,155,-64+k*2],[3.5,142,-68+k*2.4]],.91,sleeve,30,6);}
  // Everyday cables at the back: IEC power cord, DisplayPort to the LG monitor, USB keyboard and mouse.
  const cables=part('cablesTraseros','Cables traseros · corriente, monitor, teclado y mouse');
  const pvc=material('Cable · PVC negro',0x141619,.05,.6);
  function plug(x,y,z,len,h,w,relief,cable,r) {
    box(cables,x-len/2,y,z,len,h,w,abs,Math.min(2.4,h/3,w/3));
    cyl(cables,x-len-relief/2,y,z,Math.min(h,w)*.32,relief,abs,'x',16,r*1.15);
    for(let i=1;i<=4;i++){const t=i/5,rib=r*1.15+(1-t)*(Math.min(h,w)*.32-r*1.15);
      cyl(cables,x-len-relief*t,y,z,rib+.34,relief*.085,rubber,'x',20);}
    tube(cables,[[x-len-relief+.5,y,z],...cable],r,pvc,90,10);
  }
  plug(-161.2,65,-90.2,40,30,20,14,[[-224,58,-91],[-231,38,-93],[-236,14,-96],[-247,4,-100],[-280,3.6,-106],[-335,3.6,-103],[-395,3.6,-95]],3.6);
  plug(-161.8,105.18,-21,28,10,22,10,[[-210,100,-20],[-219,84,-17],[-226,46,-12],[-232,14,-6],[-245,3,2],[-292,2.8,20],[-372,2.8,40]],2.8);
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
        if(mat.map||mat.roughnessMap||mat.normalMap)b.uv.push(uv.getX(i),uv.getY(i));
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

