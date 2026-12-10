// Dimensions in millimetres. X runs rear to front, Y up, Z towards the side glass.
// Desplazamiento del hardware desde su sitio en el EBOX270-D1 (donde se modeló) a su sitio en el Alphard.
const PC_OFFSET = [-50.8, 131, -32];
// Coordenadas X/Z de las aberturas que comparten el chasis y el visor de flujo de aire.
const ALPHARD_BASE = {
  ventilador: [140, 9.5],
  filtro: {lado: 119, esquina: 20},
  perforado: [-180, -38.8, 200, 58],
  pasacables: [[-32, -76, 30, -53], [50, -76, 92, -53]],
  pasacableGpu: [-43, 67, 24, 88]
};
const PSU_ALPHARD = {trasera: -211.1, fondo: 150};
const PIES_ALPHARD = {x: 176, z: 75};
function buildEbox(T) {
  const root = new T.Group();
  root.name = 'PC-2027 · Xigmatek Alphard E-ATX';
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
  const steel = material('Acero pintado · grafito',0x24272a,.15,.52);
  const satin = material('Aluminio anodizado',0x373b3d,.76,.43);
  const abs = material('ABS negro',0x202328,.08,.36);
  const rubber = material('Goma negra',0x16181b,.0,.73);
  const dark = material('Interior · antracita',0x171b20,.28,.55);
  const silver = material('Aluminio satinado',0xadb1b2,.9,.42);
  const tin = material('Estaño y acero',0x898b8b,.85,.36);
  const copper = material('Cobre de los heatpipes',0xc87546,.82,.23);
  const nickel = material('Herrajes niquelados',0xb2bac2,.85,.22);
  const gold = material('Contactos dorados',0xbb9959,.73,.32);
  const pcb = material('PCB · máscara de soldadura',0x242a29,.14,.46);
  const chip = material('Encapsulado de silicio',0x292b30,.04,.64);
  const frost = material('Aspas opalinas ARGB',0xf6f8ff,.08,.42,{vertexColors:true, emissive:0x342d43,emissiveIntensity:.19, side:T.DoubleSide});
  const g20aFrost = material('G20A · aspas opalinas translúcidas',0xe3e6e8,.025,.44,
    {vertexColors:true,transparent:true,opacity:.89,depthWrite:false,envMapIntensity:.46});
  const fanGlass = new T.MeshPhysicalMaterial({color:0x19191d,metalness:.37,roughness:.17,
    clearcoat:.86,clearcoatRoughness:.11,envMapIntensity:.77});
  fanGlass.name='G20A · espejo ahumado';
  const fanFrame = material('G20A · polímero negro mate',0x202125,.035,.55,{envMapIntensity:.51});
  const blackBlade = material('Rotor · polímero negro',0x373c41,.22,.31,{side:T.DoubleSide});
  const gammaBlade = material('GameMax · aspas negras moldeadas',0x242629,.035,.51,{envMapIntensity:.43});
  const gammaFrame = material('GameMax · marco negro moldeado',0x1c1e21,.025,.49,{envMapIntensity:.46});
  const gammaShoulder = material('GameMax · hombros moldeados en U',0x1e2023,.024,.57,{envMapIntensity:.38});
  const gammaEar = material('GameMax · orejas y apoyos antivibración',0x2b2c2e,.018,.68,{envMapIntensity:.43});
  const gammaHub = material('GameMax · tapa mate del buje',0x242427,.014,.68,{envMapIntensity:.33});
  const glass = new T.MeshPhysicalMaterial({color:0x65737e,roughness:.12,clearcoat:.83,
    clearcoatRoughness:.13,transparent:true,opacity:.112,depthWrite:false,envMapIntensity:.74});
  glass.name = 'Vidrio templado ahumado · 4 mm';
  glass.userData.cristalTemplado=true;
  const glassEdge = material('Canto pulido · gris humo',0x202a2e,.08,.19,{envMapIntensity:.58});
  const cavity = material('Hueco · negro profundo',0x07080a,0,.92);
  const knurl = material('Tornillo moleteado · negro satinado',0x18191c,.27,.6,{envMapIntensity:.41});
  const blackFastener = material('Tornillería de montaje · acero negro',0x1a1b1d,.24,.55,{envMapIntensity:.43});
  function acrylic(name,color,roughness,opacity) {
    const m=new T.MeshPhysicalMaterial({color,roughness,clearcoat:.78,clearcoatRoughness:.16,
      transparent:true,opacity,depthWrite:false,envMapIntensity:.39});
    m.name=name;m.userData.acrilicoTransparente=true;
    return m;
  }
  const floorAcrylic = acrylic('Ventilador del piso · marco de acrílico transparente',0x758089,.24,.22);
  const floorBlade = acrylic('Ventilador del piso · aspas translúcidas',0x919ba2,.28,.39);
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
  function screw(g,x,y,z,r=2,finish=tin) {
    cyl(g,x,y,z,r,.7,finish,'z',16);
    const a=box(g,x,y,z+.38,r*1.2,.46,.15,cavity);a.rotation.z=.6;
    const b=box(g,x,y,z+.39,.46,r*1.2,.15,cavity);b.rotation.z=.6;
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
  function punchedPanel(g,x,y,z,w,h,nominalPitch,hexagonal,m,roundSegments=16,opening=.397) {
    const positions=[], normals=[], indices=[];
    const cols=Math.round(w/nominalPitch),px=w/cols,rows=Math.round(h/(px*.866)),py=h/rows;
    const steps=hexagonal?6:roundSegments, halfX=px/2,halfY=py/2;
    const angles=Array.from({length:steps},(_,i)=>i*tau/steps+(hexagonal?Math.PI/6:0));
    for(const sx of [-1,1])for(const sy of [-1,1])angles.push((Math.atan2(sy*halfY,sx*halfX)+tau)%tau);
    angles.sort((a,b)=>a-b);
    const innerR=Math.min(px*(hexagonal?.487:opening),py*(hexagonal?.49:opening*1.165));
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
  // Cuatro cuadrantes por celda: abren un rombo central y cuatro cuartos en las esquinas.
  function diamondMesh(g,x,y,z,w,h,m) {
    const cols=Math.round(w/4.65),rows=Math.round(h/7.6);
    const halfX=w/(cols*2),halfY=h/(rows*2),thickness=.54;
    const holeX=halfX*.78,holeY=halfY*.78;
    const outline=[[holeX,0],[halfX,0],[halfX,halfY-holeY],
      [halfX-holeX,halfY],[0,halfY],[0,holeY]];
    const positions=[],indices=[];
    function face(points,reverse){
      const start=positions.length/3;
      for(const p of points)positions.push(...p);
      for(let i=1;i<points.length-1;i++){
        if(reverse)indices.push(start,start+i+1,start+i);
        else indices.push(start,start+i,start+i+1);
      }
    }
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      for(const sx of [1,-1])for(const sy of [1,-1]){
        const u=-w/2+(2*col+1-sx)*halfX,v=-h/2+(2*row+1-sy)*halfY;
        const front=outline.map(([a,b])=>[u+sx*a,v+sy*b,0]);
        const back=front.map(([a,b])=>[a,b,-thickness]);
        const mirrored=sx!==sy;
        face(front,mirrored);face(back,!mirrored);
        for(const [a,b] of [[2,3],[5,0]])face([front[a],back[a],back[b],front[b]],mirrored);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    return mesh(g,geo,m,x,y,z);
  }
  // Extruded fin faces use millimetre UVs. The top plate carries directional mill finish.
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
  const brushed=material('Aluminio cepillado · tapa del disipador',0xb1b5b5,.92,.48,{roughnessMap:brushedTex});
  const finMetal=material('Aletas de aluminio estampado',0x959b9c,.88,.40);
  function grille(g,x,y,z,w,h,pitch,orientation='z',m=meshMat,radius=0,aspect=Math.sqrt(3)) {
    const frame=group(g,x,y,z,orientation);
    const geometry=radius
      ? new T.ShapeGeometry(new T.Shape(rrect(-w/2,-h/2,w/2,h/2,radius).map(([u,v])=>new T.Vector2(u,v))))
      : new T.PlaneGeometry(w,h);
    const position=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)+w/2)/pitch,(position.getY(i)+h/2)/(pitch*aspect));
    mesh(frame,geometry,m);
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
  function shifted(shape,x,y,sx=1,sy=sx){return shape.map(([u,v])=>[x+u*sx,y+v*sy]);}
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
  function blades(g,R,count,style,phase=0,reverse=false) {
    const positions=[],colors=[],indices=[];
    const palette= [0x77e9ed,0x719bff,0xb57df0,0xef9adc,0x9c9cf8,0x77e9ed].map(c=>new T.Color(c));
    const g20a=style==='g20a', acrylic=style==='acrilico', gamma=style==='gamma';
    const molded=g20a||acrylic||gamma;
    const reach=molded?.729:.721, tipRound=gamma?.086:molded?.052:.048;
    const radialSteps=gamma?20:8,chordSteps=gamma?14:5,stride=chordSteps+1;
    const verticesPerBlade=(radialSteps+1)*stride;
    const paleHub=new T.Color(0xf0f1f2), paleEdge=new T.Color(0xc7cdd1);
    const sweep=reverse?-1:1;
    for(let k=0;k<count;k++){
      const start=positions.length/3;
      for(let j=0;j<=radialSteps;j++)for(let i=0;i<=chordSteps;i++){
        const t=j/radialSteps,u=i/chordSteps;
        const chord=g20a?.69-.17*t+.055*Math.sin(Math.PI*t):acrylic?.84-.2*t:gamma?.70+.14*Math.sin(Math.PI*t)-.19*t:.68-.18*t;
        const curve=g20a?t*(.39+.29*t):acrylic?t*(.30+.16*t):gamma?t*(.28+.53*t):t*(.55+.16*t);
        const ang=k*tau/count+sweep*(curve+(u-.45)*chord+.065*Math.sin(u*Math.PI)*t*t)+phase;
        const r=R*(.27+reach*t+.012*Math.sin(Math.PI*u)*t-tipRound*t*t*Math.pow(Math.abs(2*u-1),3));
        const twist=(.5-u)*(gamma?.208-.091*t:.17-.055*t);
        positions.push(Math.cos(ang)*r,Math.sin(ang)*r,R*(.045*Math.sin(t*Math.PI)+twist+.025*Math.sin(Math.PI*u)));
        if(g20a){
          const shade=paleHub.clone().lerp(paleEdge,Math.pow(t,.75)).multiplyScalar(.88+.12*Math.sin(Math.PI*u));
          colors.push(shade.r,shade.g,shade.b);
        }else if(style==='argb'){
          const q=((ang/tau+1.12)%1)*5;
          const shade=palette[Math.floor(q)].clone().lerp(palette[Math.floor(q)+1],q%1).multiplyScalar(.56+.43*t);
          colors.push(shade.r,shade.g,shade.b);
        }
        if(j<radialSteps&&i<chordSteps){
          const a=start+j*stride+i;
          if(reverse)indices.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);
          else indices.push(a,a+stride,a+1,a+1,a+stride,a+stride+1);
        }
      }
    }
    if(molded){
      // Las aspas moldeadas tienen dos caras y un borde fino, visible al mirar de canto.
      const half=positions.length/3,top=indices.length;
      for(let i=0;i<half;i++){
        const u=(i%stride)/chordSteps;
        positions.push(positions[i*3],positions[i*3+1],positions[i*3+2]-.24-.65*Math.sin(Math.PI*u));
      }
      if(colors.length)colors.push(...colors);
      for(let i=0;i<top;i+=3)indices.push(indices[i]+half,indices[i+2]+half,indices[i+1]+half);
      const edge=[];
      for(let j=0;j<=radialSteps;j++)edge.push(j*stride);
      for(let i=1;i<=chordSteps;i++)edge.push(radialSteps*stride+i);
      for(let j=radialSteps-1;j>=0;j--)edge.push(j*stride+chordSteps);
      for(let i=chordSteps-1;i>0;i--)edge.push(i);
      if(reverse)edge.reverse();
      for(let k=0;k<count;k++)for(let i=0;i<edge.length;i++){
        const a=k*verticesPerBlade+edge[i],b=k*verticesPerBlade+edge[(i+1)%edge.length];
        indices.push(b,a,a+half,b,a+half,b+half);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    if(colors.length)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    return mesh(g,geo,g20a?g20aFrost:style==='argb'?frost:style==='gamma'?gammaBlade:style==='acrilico'?floorBlade:blackBlade);
  }
  // Luminarias de cada ventilador, agrupadas para el modo RGB.
  const litFans=[];
  // Aproximación de la cobertura de las aspas durante una vuelta, suavizada cerca de la punta.
  const bladeTrail=texture(128,128,(ctx,w,h)=>{
    const radial=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    for(const [r,a] of [[0,0],[.32,0],[.36,.3],[.49,.48],[.71,.58],[.89,.61],[.97,.54],[1,0]]){
      radial.addColorStop(r,`rgba(255,255,255,${a})`);
    }
    ctx.fillStyle=radial;ctx.fillRect(0,0,w,h);
  });
  function fasesRgb(geometry,fase){
    // El canal rojo guarda la posición angular que lee el sombreador RGB.
    const count=geometry.attributes.position.count;
    const values=new Float32Array(count*3);
    for(let i=0;i<count;i++)values[i*3]=fase(i);
    geometry.setAttribute('color',new T.Float32BufferAttribute(values,3));
    return geometry;
  }
  function ledCircular(g,r,radio,paso,angulo,z,m){
    const geometry=new T.TorusGeometry(r,radio,9,32,paso);
    const uv=geometry.attributes.uv;
    const arco=fasesRgb(geometry,i=>(angulo+paso*uv.getX(i))/tau);
    mesh(g,arco,m,0,0,z).rotation.z=angulo;
  }
  function rotorTrail(rot,radius){
    const trail=material('Barrido óptico de las aspas',0xe0e3e6,.025,.53,
      {map:bladeTrail,vertexColors:true,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,envMapIntensity:.42});
    trail.userData.barridoAspas=true;
    trail.userData.espectroLed=true;
    const segmentos=72,anillo=new T.RingGeometry(.31*radius,radius,segmentos,3);
    mesh(rot,fasesRgb(anillo,i=>(i%(segmentos+1))/segmentos),trail,0,0,-.15);
    return trail;
  }
  // The pad sits on a molded shoulder with a shallow, closed scoop on each side.
  function gammaCorner(r,anchor,d){
    const points=[],indices=[];
    const rootRadius=r+2.16,halfDepth=d-1.42;
    const pocketCenter=anchor+1.6,pocketReach=17.25,pocketDepth=d-3.35;
    const atDepth=t=>-halfDepth+2*halfDepth*t;
    function radius(z,t){
      const padward=Math.pow(Math.abs(z)/halfDepth,2.3);
      return T.MathUtils.lerp(rootRadius,anchor-8.25+4.94*padward,t);
    }
    function halfWidth(z,t){
      const u=radius(z,t);
      const scoop=Math.hypot((u-pocketCenter)/pocketReach,z/pocketDepth);
      const hollow=2.45*(1-T.MathUtils.smoothstep(scoop,.84,1.045));
      return 10.48-3.55*t-hollow;
    }
    function surface(rows,cols,point,reverse=false){
      const start=points.length/3;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        points.push(...point(i/cols,j/rows));
        if(j===rows||i===cols)continue;
        const a=start+j*(cols+1)+i,b=a+1,c=a+cols+1,e=c+1;
        if(reverse)indices.push(a,c,b,b,c,e);
        else indices.push(a,b,c,b,e,c);
      }
    }
    for(const sign of [-1,1])surface(36,20,(u,v)=>{
      const z=atDepth(v);
      return [radius(z,u),sign*halfWidth(z,u),z];
    },sign>0);
    for(const end of [0,1]){
      surface(36,6,(u,v)=>{
        const z=atDepth(v);
        return [radius(z,end),(2*u-1)*halfWidth(z,end),z];
      },end===0);
      surface(6,20,(u,v)=>{
        const z=atDepth(end);
        return [radius(z,u),(2*v-1)*halfWidth(z,u),z];
      },end===0);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const corner=new T.Group();
    mesh(corner,geometry,gammaShoulder);
    for(const sign of [-1,1]){
      const rim=Array.from({length:25},(_,i)=>{
        const a=(i/24-.5)*2.20;
        const z=pocketDepth*Math.sin(a),u=pocketCenter-pocketReach*Math.cos(a);
        const t=(u-rootRadius)/(radius(z,1)-rootRadius);
        return [u,sign*(halfWidth(z,t)+.04),z];
      });
      tube(corner,rim,.27,gammaShoulder,38,7);
    }
    return corner;
  }
  function gammaHousing(f,size,r,d){
    const corner=size*.4375,anchor=corner*Math.SQRT2;
    const duct=[[r+3.18,-d],[r+3.75,-d+.75],[r+3.88,-d+3.3],[r+3.24,-d+6.1],
      [r+3.24,d-6.9],[r+3.82,d-3.1],[r+3.82,d-.85],[r+3.52,d+.06],[r+3.19,d+.51],
      [r+2.92,d+.13],[r+2.88,d-.46],[r+1.23,d-.46],[r+1.16,d+.16],[r+.55,d+.20],
      [r+.09,d-.42],[r-.17,d-2.32],[r-.17,-d+2.47],[r+.48,-d+.68],[r+1.14,-d],[r+3.18,-d]];
    const profile=points=>points.map(([radius,z])=>new T.Vector2(radius,z));
    mesh(f,new T.LatheGeometry(profile(duct),144),gammaFrame).rotation.x=Math.PI/2;
    const pad=rrect(-7.20,-7.20,7.20,7.20,2.22,7),insert=rrect(-6.44,-6.44,6.44,6.44,1.9,7);
    const insertSeat=rrect(-6.70,-6.70,6.70,6.70,1.98,7);
    const bore=circle(0,0,2.26,32),recess=circle(0,0,2.94,32);
    const cornerShell=gammaCorner(r,anchor,d);
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const seat=group(f,sx*corner,sy*corner,0);
      const ear=group(f,0,0,0);ear.rotation.z=Math.atan2(sy,sx);
      ear.add(cornerShell.clone());
      // The elastomer is seated inside the front flange. The hole itself stays open for the clip.
      sheet(seat,pad,[bore],-d,3.30,gammaFrame);
      sheet(seat,pad,[bore],d-3.65,2.75,gammaFrame);
      sheet(seat,pad,[insertSeat],d-.90,1.07,gammaFrame);
      sheet(seat,insert,[recess],d-.90,1.20,gammaEar);
      stampedEdge(seat,recess,bore,d+.30,d-.88,gammaEar);
    }
    const corona=material('GameMax Gamma · aro RGB',0x4a4f53,.025,.34,{vertexColors:true,envMapIntensity:.4});
    corona.userData.espectroLed=true;
    const lens=[[r+3.02,d-.47],[r+3.02,d+.29],[r+2.82,d+.82],[r+2.48,d+1.04],
      [r+1.76,d+1.04],[r+1.38,d+.80],[r+1.31,d+.37],[r+1.24,d-.47],[r+3.02,d-.47]];
    const band=new T.LatheGeometry(profile(lens),144,Math.PI/2,tau),uv=band.attributes.uv;
    mesh(f,fasesRgb(band,i=>1-uv.getX(i)),corona).rotation.x=Math.PI/2;
    // Straight supports are set back from the blades and hold the stationary bearing cover.
    for(let i=0;i<4;i++){
      const support=group(f,0,0,0);support.rotation.z=(i+.5)*Math.PI/2;
      polygon(support,[[15,-2.3],[44,-2.7],[r+3.1,-4.8],[r+3.1,4.1],[40,3.2],[15,2.25]],-d+1.7,2.0,gammaFrame);
      if(i===3)for(const offset of [-.63,.63])tube(support,[[16,offset,-d+3.48],[36,offset,-d+3.57],
        [53,offset,-d+3.62],[r+1.8,offset,-d+4.1]],.38,rubber,18,6);
    }
    cyl(f,0,0,-d+3.45,17.8,3.4,gammaFrame,'z',48);
    litFans.push({f,mats:[corona],tipo:'gamma'});
  }
  function gammaBadge(rot){
    const sticker=texture(320,320,(ctx,w,h)=>{
      ctx.translate(w/2,h/2);ctx.scale(w/240,h/240);
      const ink=ctx.createRadialGradient(-33,-43,8,0,0,117);
      ink.addColorStop(0,'#151719');ink.addColorStop(1,'#08090a');
      ctx.beginPath();ctx.arc(0,0,116.5,0,tau);ctx.fillStyle=ink;ctx.fill();
      ctx.strokeStyle='#8b8e8d';ctx.lineWidth=2.4;ctx.stroke();
      // The green spiral and the black dragon silhouette are printed on the hub cap.
      ctx.scale(.442,.442);ctx.translate(-404,-380);
      const blade=new Path2D('M 432 201 C 378 201 342 213 325 241 C 310 265 310 298 325 324 C 336 346 359 366 389 375 C 353 333 369 252 432 201 Z');
      ctx.fillStyle='#83bd37';
      for(let i=0;i<10;i++){
        ctx.save();ctx.translate(404,380);ctx.rotate(i*tau/10);ctx.translate(-404,-380);ctx.fill(blade);ctx.restore();
      }
      ctx.fillStyle='#08090a';
      ctx.fill(new Path2D(`M 275 365 C 299 345 324 323 345 309 L 368 292
        C 371 274 378 268 398 266 C 420 265 438 266 463 253 C 452 266 439 276 419 283
        C 455 276 499 290 537 298 C 520 308 494 315 468 316 C 507 327 529 364 562 383
        C 531 392 498 383 472 375 C 498 390 504 418 527 445 C 487 449 476 420 435 400
        C 459 424 466 463 476 489 C 450 487 436 460 415 436 L 426 456
        C 413 470 392 474 377 481 C 359 495 346 506 332 500 C 318 496 316 481 324 460
        C 327 468 328 475 336 471 C 356 466 363 450 360 429 C 359 413 351 406 341 404
        C 324 402 316 411 306 416 L 310 435 L 297 419 C 288 420 280 416 275 406 C 269 394 271 377 275 365 Z`));
      ctx.fillStyle='#83bd37';
      ctx.fill(new Path2D('M 324 328 C 334 331 346 330 362 324 C 349 341 336 346 322 347 Z M 282 382 L 290 370 L 300 386 Z'));
    });
    const badge=material('GameMax · emblema verde del buje',0xffffff,.015,.46,
      {map:sticker,alphaTest:.48,envMapIntensity:.32});
    plane(rot,0,0,9.31,38.2,38.2,badge);
  }
  // The mounting flanges are square. Between them the moulding follows the round air duct.
  function fanHousing(f,size,r,d,style,frame=abs){
    const holeAt=(x,y,radius,segments)=>Array.from({length:segments},(_,i)=>{
      const a=i*tau/segments;return [x+radius*Math.cos(a),y+radius*Math.sin(a)];
    });
    const holes=[holeAt(0,0,r+.55,96)],corner=size*.4375;
    for(const sx of [-1,1])for(const sy of [-1,1])holes.push(holeAt(sx*corner,sy*corner,2.28,20));
    const g20a=style==='g20a',acrilico=style==='acrilico';
    const outline=octagon(size-.8,size-.8,g20a?5.2:style==='argb'?5.8:7.5);
    sheet(f,outline,holes,-d,2.1,frame);
    sheet(f,outline,holes,d-(g20a?2.9:2.1),g20a?2.9:2.1,frame);
    const profile=[[r+2.9,-d+1.8],[r+3.15,-d+2.7],[r+2.15,-d+5.4],
      [r+2.15,d-5.4],[r+3.15,d-2.7],[r+2.9,d-1.8],[r+.58,d-1.8],
      [r-.12,d-3.5],[r-.28,d-5.2],[r-.28,-d+5.2],[r-.12,-d+3.5],
      [r+.58,-d+1.8],[r+2.9,-d+1.8]];
    const barrel=mesh(f,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),96),frame);
    barrel.rotation.x=Math.PI/2;
    if(g20a){
      const faceLip=[[r+.48,d-.74],[r+.51,d+.03],[r+1.16,d+.40],[r+1.82,d+.14],[r+2.15,d-.64]];
      mesh(f,new T.LatheGeometry(faceLip.map(p=>new T.Vector2(...p)),96),fanFrame).rotation.x=Math.PI/2;
    }
    const cross=[[-.48,-1.6],[.48,-1.6],[.48,-.48],[1.6,-.48],[1.6,.48],[.48,.48],
      [.48,1.6],[-.48,1.6],[-.48,.48],[-1.6,.48],[-1.6,-.48],[-.48,-.48]];
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const p=group(f,sx*corner,sy*corner,0);
      sheet(p,holeAt(0,0,4.15,28),[holeAt(0,0,2.28,20)],-d+2.1,2*d-4.2,frame);
      // A pair of thin gussets ties each screw sleeve to the duct.
      for(const side of [-1,1]){
        const rib=group(p,-sx*6.0+side*1.75,-sy*6.0-side*sx*sy*1.75,0);
        rib.rotation.z=sx*sy*Math.PI/4;
        box(rib,0,0,0,15.4,1.15,2*d-4.6,frame,.32);
      }
      if(acrilico){
        const collar=holeAt(0,0,4.34,28),bore=holeAt(0,0,2.28,20);
        sheet(p,collar,[bore],d-.08,.75,frame);
        sheet(p,collar,[bore],-d-.08,.36,frame);
      }else{
        const pad=g20a?rrect(-6.2,-6.2,6.2,6.2,2.6):rrect(-5.25,-5.25,5.25,5.25,2.3);
        sheet(p,pad,[holeAt(0,0,3.45,28)],d-.03,.66,rubber);
        cyl(p,0,0,d+.02,2.95,.22,cavity,'z',28);
        sheet(p,holeAt(0,0,2.91,28),[cross],d+.12,.38,knurl);
      }
    }
    // A shallow swept web behind the rotor supports the motor without crossing the blade plane.
    cyl(f,0,0,-d+2.3,17.2,2.5,dark,'z',48);
    cyl(f,0,0,-d+5.8,8.6,6.0,dark,'z',28);
    for(let k=0;k<4;k++){
      const web=group(f,0,0,0);web.rotation.z=tau*k/4+.48;
      polygon(web,[[13,-5],[22,-4],[37,-.4],[52,4.0],[r+1,4.1],[r+1,7.6],
        [50,7.4],[36,3.4],[22,.65],[13,1.2]],-d+1.85,1.64,acrilico?frame:abs);
      if(k===0)for(const dy of [0,1.1])tube(web,[[13,-2.5+dy,-d+3.7],[24,-1.5+dy,-d+3.7],
        [39,1.6+dy,-d+3.7],[53,5.1+dy,-d+3.7],[r+.2,5.3+dy,-d+3.7]],.42,rubber,17,6);
    }
  }
  function fan(g,x,y,z,size,thickness,face,style,phase=0,reverse=false) {
    const f=group(g,x,y,z,face),r=size*.465,d=thickness/2;
    if(style==='g20a'&&face==='down')f.rotateZ(Math.PI/2);
    if(style==='gamma')gammaHousing(f,size,r,d);
    else fanHousing(f,size,r,d,style,style==='g20a'?fanFrame:style==='acrilico'?floorAcrylic:abs);
    // CYCOM ARGB keeps its seven-blade rotor and badge but gets the opal blades and the diffuser ring.
    const lit=style==='argb'||style==='cycomArgb';
    const rot=group(f,0,0,1.3);rot.name='Rotor';
    const speed=style==='gamma'?1.25:style==='argb'?1:style==='g20a'?.95:.9;
    rot.userData.giro=reverse?-speed:speed;
    blades(rot,r-1.75,style==='gamma'||style==='argb'||style==='g20a'?9:7,lit?'argb':style,phase,reverse);
    const barrido=style==='g20a'||style==='acrilico'?rotorTrail(rot,r-1.75):null;
    if(barrido)rot.userData.sopladorGabinete=true;
    cyl(rot,0,0,.1,r*(style==='gamma'?.343:.318),d*.95,abs,'z',48,r*.342);
    if(style==='gamma'){
      const face=[[19.65,5.9],[19.65,8.26],[19.38,8.89],[18.55,9.26],[0,9.26]];
      mesh(rot,new T.LatheGeometry(face.map(([rad,z])=>new T.Vector2(rad,z)),80),gammaHub).rotation.x=Math.PI/2;
      ring(rot,0,0,8.98,19.25,.17,gammaFrame);
      gammaBadge(rot);
    }else if(style==='acrilico'){
      const cap=[[r*.31,5.5],[r*.305,6.2],[r*.28,6.72],[0,6.76]];
      mesh(rot,new T.LatheGeometry(cap.map(p=>new T.Vector2(...p)),64),floorAcrylic).rotation.x=Math.PI/2;
      ring(rot,0,0,6.75,r*.258,.21,floorAcrylic);
    }else if(style==='g20a'){
      const cap=[[r*.334,5.61],[r*.334,6.71],[r*.311,7.51],[r*.292,7.64],[0,7.64]];
      mesh(rot,new T.LatheGeometry(cap.map(p=>new T.Vector2(...p)),72),fanGlass).rotation.x=Math.PI/2;
      const reflections=material('G20A · reflejos internos del aro',0x383c42,.42,.31,{envMapIntensity:.48});
      for(const step of [.45,.59,.73,.87])ring(rot,0,0,7.66,r*.294*step,.14+.11*step,reflections);
    }else badge(rot,0,0,d*.49+.4,r*.289,style==='argb'?'ESGAMING':'CYCOM');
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
    // Tiras estrechas del G20A, interrumpidas donde están los soportes de los tornillos.
    if(style==='g20a'){
      const segments=[];litFans.push({f,mats:segments,tipo:'g20a',aspas:g20aFrost,barrido});
      // Bisel recto entre tramos. El contorno del difusor conserva las esquinas del molde.
      function diffuser(parent,line,width,z,m){
        const normals=line.slice(1).map(([x,y],i)=>{
          const [px,py]=line[i];
          return new T.Vector2(py-y,x-px).normalize();
        });
        const edge=line.map(([x,y],i)=>{
          const previous=normals[Math.max(0,i-1)], next=normals[Math.min(i,normals.length-1)];
          const normal=previous.clone().add(next).normalize();
          const offset=normal.multiplyScalar(width/2/normal.dot(next));
          return [[x+offset.x,y+offset.y],[x-offset.x,y-offset.y]];
        });
        return polygon(parent,[...edge.map(p=>p[0]),...edge.reverse().map(p=>p[1])],z,.65,m);
      }
      for(let k=0;k<4;k++){
        const m=material('G20A · difusor del marco '+k,0x666c71,.02,.34,{envMapIntensity:.38});
        segments.push(m);
      }
      for(const [i,s] of [-1,1].entries()){
        const line=[[34,-54],[55,-33],[55,33],[34,54]].map(([x,y])=>[s*x,y]);
        diffuser(f,line,2.19,d-.26,dark);
        diffuser(f,line,1.12,d+.08,segments[i]);
        const side=group(f,s*59.05,0,0,s<0?'rear':'front');
        polygon(side,octagon(22.5,106,3.8),-.64,.56,fanFrame);
        polygon(side,octagon(13.0,72,3.2),-.08,.19,fanGlass);
        for(const q of [-1,1]){
          const track=[[7.1,-47],[7.1,-29],[9.05,-25],[9.05,25],[7.1,29],[7.1,47]].map(([z,y])=>[q*z,y]);
          diffuser(side,track,.93,.1,segments[i+2]);
        }
      }
      const hubLed=material('G20A · aro central RGB',0x646970,.04,.32,{vertexColors:true,envMapIntensity:.46});
      hubLed.userData.espectroLed=true;
      segments.push(hubLed);
      ledCircular(f,r*.34,.64,tau,0,8.48,hubLed);
    }
    // El ventilador de acrílico tiene LED puntuales visibles en sus esquinas.
    if(style==='acrilico'){
      const leds=[],difusores=[];
      for(const [sx,sy] of [[1,-1],[1,1],[-1,1],[-1,-1]]){
        const m=material('Ventilador del piso · lente LED '+(leds.length+1),0xa6aeb2,.035,.27);
        const difusor=acrylic('Ventilador del piso · acrílico de esquina '+(leds.length+1),0x758089,.22,.29);
        leds.push(m);
        difusores.push(difusor);
        const lamp=group(f,sx*47.4,sy*47.4,d-4.75);lamp.rotation.z=Math.atan2(-sy,-sx);
        polygon(lamp,[[-3.1,-1.45],[1.9,-1.75],[9.7,-2.35],[9.7,2.35],[1.9,1.75],[-3.1,1.45]],-1.5,2.15,difusor);
        box(lamp,-.58,0,-.46,6.2,3.9,3.25,difusor,.95);
        cyl(lamp,.22,0,.18,1.42,2.5,m,'x',22);
        mesh(lamp,new T.SphereGeometry(1.42,20,12),m,1.47,0,.18).scale.x=.88;
        cyl(lamp,-1.04,0,.18,1.7,.28,floorAcrylic,'x',22);
        for(const y of [-.55,.55])box(lamp,-2.36,y,.18,2.55,.28,.3,tin,.1);
      }
      litFans.push({f,mats:[...leds,...difusores,floorAcrylic,floorBlade],tipo:'acrilico',aspas:floorBlade,barrido});
    }
    return f;
  }
  // Desplazamiento rígido del hardware: la placa, la CPU, la RAM, el NVMe, el disipador y la GPU se
  // modelan como en el EBOX y se mueven juntos a su lugar en el Alphard (PC_OFFSET, arriba).
  const [HX,HY,HZ]=PC_OFFSET;
  // ── Xigmatek Alphard E-ATX (EN43802) ──────────────────────────────────────────────────────────
  // Exterior: 425 de fondo × 212 de ancho × 490 de alto con las patas. El frente mira a +x, el cristal
  // lateral a +z y el panel de acero a −z. La bandeja de la placa está en z −78; el sótano, con la
  // fuente y los discos, llega hasta la cubierta, a 114 mm del suelo.
  const chassis=part('chassis','01 · Chasis y anclajes');
  const sideGlass=part('glassSide','02 · Cristal lateral');
  const frontGlass=part('glassFront','03 · Cristal frontal');
  const service=part('service','04 · Panel derecho de acero');
  const topFilter=part('dustTop','05 · Filtro antipolvo superior · Malla magnética desmontable');
  const roofPorts=part('roofIO','06 · Panel USB superior · USB 3.0, USB 2.0, audio y botones');
  const [intakeX,intakeZ]=ALPHARD_BASE.ventilador;
  const fanCorner=52.5;
  const wdMount=[24,61.6,0];
  const mxMount=[30,37.5,0],bxMount=[30,107.5,0];
  const wdBolts=[-47.625,47.625].flatMap(x=>[-32.22,43.98].map(z=>[x,z]));
  const ssdBolts=[-36,40.6].flatMap(x=>[-30.86,30.86].map(z=>[x,z]));
  const maskMat=material('Frita negra del cristal',0x08090b,.025,.32,{envMapIntensity:.42});
  const powderNoise=texture(128,128,(ctx,w,h)=>{
    const p=ctx.createImageData(w,h);
    let state=47;
    for(let i=0;i<p.data.length;i+=4){
      state=(1664525*state+1013904223)>>>0;
      const grey=169+(state>>>26);p.data.set([grey,grey,grey,255],i);
    }
    ctx.putImageData(p,0,0);
  });
  powderNoise.colorSpace=T.NoColorSpace;powderNoise.wrapS=powderNoise.wrapT=T.RepeatWrapping;powderNoise.repeat.set(.065,.065);
  const coat=material('Alphard · acero negro microtexturado',0x17191d,.08,.68,
    {roughnessMap:powderNoise,bumpMap:powderNoise,bumpScale:.032,envMapIntensity:.53});
  const fold=material('Alphard · pliegues y rebordes',0x1c1e22,.11,.54,{envMapIntensity:.56});
  const deckFinish=material('Cubierta · pintura en polvo negra',0x17191c,.055,.84,
    {roughnessMap:powderNoise,bumpMap:powderNoise,bumpScale:.026,envMapIntensity:.46});
  const ventFinish=material('Alphard · chapa punzonada negra',0x191b1e,.10,.69,
    {side:T.DoubleSide,envMapIntensity:.49});
  const meshFinish=material('Alphard · malla lateral de rombos',0x191a1d,.18,.72,{envMapIntensity:.43});
  const filterFinish=material('Alphard · filtro magnético negro',0x1b1d20,.12,.64,
    {map:perforatedTex,alphaTest:.42,alphaToCoverage:true,side:T.DoubleSide,envMapIntensity:.43});
  const coverMat=material('Tapas de ranura · acero negro',0x15181c,.16,.60,{envMapIntensity:.52});
  const logoMetal=material('Xigmatek · emblema satinado',0x989da0,.73,.30,{envMapIntensity:.66});
  const circle=(x,y,r,n=96)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),y+r*Math.sin(i*tau/n)]);
  // Patas con esquinas cortadas, falda inclinada y almohadilla bajo el talón.
  const footVertices=[],footFaces=[];
  for(const [w,d,y] of [[27,31,2],[31,34,4.2],[44.6,49.6,21.4],[44.6,49.6,23]]){
    for(const [x,z] of octagon(w,d,3.4))footVertices.push(x,y,-z);
  }
  for(let k=0;k<3;k++)for(let i=0;i<8;i++){
    const a=k*8+i,b=k*8+(i+1)%8,c=b+8,d=a+8;
    footFaces.push(a,b,c,a,c,d);
  }
  for(let i=1;i<7;i++)footFaces.push(0,i+1,i,24,24+i,25+i);
  const pataGeo=new T.BufferGeometry();
  pataGeo.setAttribute('position',new T.Float32BufferAttribute(footVertices,3));
  pataGeo.setIndex(footFaces);pataGeo.computeVertexNormals();
  for(const x of [-PIES_ALPHARD.x,PIES_ALPHARD.x])for(const z of [-PIES_ALPHARD.z,PIES_ALPHARD.z]){
    mesh(chassis,pataGeo,abs,x,0,z);
    box(chassis,x,22.2,z,43.6,1.55,48,fold,.55);
    box(chassis,x,1,z,28,2,32,rubber,.5);
  }
  // Piso con dos filtros: bajo la fuente y bajo el ventilador del sótano.
  const floor=group(chassis,0,22,0,'up');
  const {lado:filterSize,esquina:filterCorner}=ALPHARD_BASE.filtro;
  const floorCuts=[octagon(filterSize,filterSize,filterCorner).map(([u,v])=>[intakeX+u,v-intakeZ]),rrect(-192,-67,-64,67,3)];
  for(const u of [-fanCorner,fanCorner])for(const v of [-fanCorner,fanCorner]){
    const x=intakeX+u,y=v-intakeZ;
    floorCuts.push(rrect(x-2.1,y-2.1,x+2.1,y+2.1,1.9));
  }
  sheet(floor,rrect(-210,-104,210,104,2),floorCuts,0,2,coat);
  for(const [x,y,w,h] of [[intakeX,-intakeZ,filterSize+2,filterSize+2],[-128,0,130,136]]){
    grille(floor,x,y,-.08,w,h,2.7,'z',filterFinish,2.2);
    trim(floor,x,y,-.66,w+6,h+6,3.25,1.35,fold);
    for(const s of [-1,1])box(floor,x,y+s*(h/2+3.6),-.45,w+9,1.5,1.65,fold,.24);
  }
  box(floor,204.4,-intakeZ,-1.1,8.8,21,1.1,fold,.4);
  // Bastidor: largueros, travesaños y los tres montantes (la esquina del frente y el cristal no lleva).
  for(const z of [-101,101]){
    box(chassis,0,26,z,411,12,8,coat,.9);box(chassis,0,477,z,403,12,8,coat,.7);
    box(chassis,0,475.5,z*.958,398,2.2,2,fold,.34);
  }
  for(const x of [-205,205]){
    box(chassis,x,109,0,9,11,204,coat,.9);box(chassis,x,481.3,0,10,11.4,204,coat,.9);
  }
  for(const [x,z] of [[203,-98.5],[-203,-99],[-203,99]]){
    box(chassis,x,260,z,9,428,9,coat,1.1);
    box(chassis,x*.988,261,z*.926,4,403,2.2,fold,.45);
  }
  box(chassis,-1,112,98.2,407,8.9,8,coat,.7);
  // Franja frontal punzonada y malla lateral de rombos con aberturas pasantes.
  const frontMesh=group(chassis,211.5,64,0,'front');
  punchedPanel(frontMesh,0,0,0,205.4,80.6,3.76,false,ventFinish,8,.324);
  trim(frontMesh,0,0,-.28,211.5,87.1,3.1,1.72,coat);
  diamondMesh(chassis,-.78,64,105.34,416.5,80.6,meshFinish);
  trim(group(chassis,-.78,64,104.95),0,0,0,422.65,87.1,3.08,1.85,coat);
  for(const y of [21.21,106.86]){
    box(chassis,-.4,y,105.38,422.6,.66,.86,fold,.20);
    box(chassis,211.68,y,0,1.22,.66,210.82,fold,.20);
  }
  const emblema=group(chassis,211.99,62.8,0,'front');
  for(const s of [-1,1]){
    const branch=[[-10.4*s,-7.4],[-6.2*s,-7.4],[10.4*s,7.4],[6.1*s,7.4]];
    poly(emblema,branch,0,0,0,.45,logoMetal);
    poly(emblema,[[-8.9*s,-7.4],[-7.85*s,-7.4],[8.9*s,7.4],[7.85*s,7.4]],0,0,.46,.06,dark);
  }
  // Cristal frontal: de canto a canto, con una franja serigrafiada abajo, arriba y junto al panel de acero.
  const front=group(frontGlass,210.41,298.45,0,'front');
  box(front,0,0,0,211.62,376.5,4,glass,.32);
  const frontBound=rrect(-105.47,-187.94,105.47,187.94,.52);
  const frontSight=rrect(-102.4,-163.5,75,174.4,1.85);
  sheet(front,frontBound,[frontSight],-1.96,.12,maskMat);
  for(const s of [-1,1])box(front,s*105.57,0,0,.35,375.6,3.72,glassEdge,.15);
  // Cristal lateral: se encaja abajo y se levanta para sacarlo.
  const flank=group(sideGlass,-1.15,298.45,104);
  box(flank,0,0,0,418.91,376.5,4,glass,.30);
  sheet(flank,rrect(-209.24,-187.92,209.24,187.92,.44),
    [rrect(-198.1,-163.5,208.1,173.7,1.4)],-1.96,.12,maskMat);
  for(const s of [-1,1])box(flank,s*209.27,0,0,.33,375.6,3.65,glassEdge,.13);
  for(const x of [-169,155]){
    box(flank,x,-185.8,-3.25,15,7.6,3.2,coat,.5);
    box(flank,x,-182.3,-4.8,10.4,1.8,2.5,rubber,.38);
  }
  // Panel derecho de acero, con la rejilla por donde respiran los dos ventiladores laterales.
  const right=group(service,0,253.5,-104.4,'back');
  sheet(right,rrect(-210.8,-230.5,210.8,230.5,1.6),
    [rrect(-186.8,-168.2,-93.1,162.1,2.4)],0,1.55,coat);
  punchedPanel(right,-139.95,-3.05,.86,95.0,331.5,3.85,false,ventFinish,8,.32);
  for(const x of [-209.15,209.15])box(right,x,0,-1.11,2.25,458.8,3.18,fold,.47);
  for(const [x,y] of [[-176,-225],[167,-225],[-176,225],[167,225]]){
    box(right,x,y,-2.1,19.5,3.5,1.65,coat,.38);
  }
  const rearLatch=group(service,-211.75,0,-96.15,'rear');
  for(const y of [38,465]){
    cyl(rearLatch,0,y,.36,5.0,1.08,fold,'z',28);
    cyl(rearLatch,0,y,2.13,3.72,3.35,knurl,'z',32);
    for(let i=0;i<20;i++){
      const a=tau*i/20;
      cyl(rearLatch,Math.cos(a)*3.71,y+Math.sin(a)*3.71,2.12,.27,2.9,knurl,'z',6);
    }
  }
  // Techo con chapa de soporte fija y filtro fino extraíble sobre ella.
  const roofFanCenters=[128.5,8,-112.5],roofFanZ=9;
  const usbPorts=[[133,false],[61,false],[27,true]];
  const audioPorts=[114,97];
  const buttonFaces=[[183,8.35],[156,4.13],[2.8,4.3]];
  const statusX=[168,172.8];
  const roofCut=rrect(-192,-91,187,63,6.9);
  const portFace=x=>rrect(x-7.25,79.72,x+7.25,86.28,.54);
  const roofHoles=[roofCut,...usbPorts.map(([x])=>portFace(x)),
    ...audioPorts.map(x=>circle(x,83,3.16,32)),...buttonFaces.map(([x,r])=>circle(x,83,r+.34,48)),
    ...statusX.map(x=>circle(x,83,1.02,20))];
  const roof=group(chassis,0,487.4,0,'up');
  sheet(roof,rrect(-211.7,-106,211.7,106,1.6),roofHoles,0,2.3,coat);
  const roofField=[[-185,-57],[180,-57],[180,40],[-185,40]];
  const railSlots=[];
  for(const [span,slots] of [[fanCorner,roofFanCenters],[62.25,[-72,72]]]){
    for(const side of [-1,1]){
      const v=side*span-roofFanZ;
      const openings=[];
      for(const x of slots)for(const sign of [-1,1]){
        const u=x+sign*span;
        openings.push(rrect(u-5.75,v-1.85,u+5.75,v+1.85,1.8));
      }
      railSlots.push(...openings);
      if(span===fanCorner){
        const rail=group(chassis,0,478.4,0,'up');
        sheet(rail,rrect(-181,v-4.1,190,v+4.1,1.5),openings,0,1.1,coat);
        for(const x of [-173,188])box(rail,x,v+side*3.12,.94,2.5,2.04,13.1,fold,.33);
      }
    }
  }
  sheet(roof,rrect(-193,-92,188,64,7.2),[roofField,...railSlots],-.8,1.15,deckFinish);
  punchedPanel(roof,-2.5,-8.5,.34,365,97,6.5,true,ventFinish);
  stampedEdge(roof,roofCut,rrect(-191.2,-90.2,186.2,62.2,6.1),1.67,.38,ventFinish);
  for(const v of [-87.7,57.7])box(roof,-2.5,v,-1.1,366,1.5,2.65,fold,.28);

  const dustWeave=texture(128,128,(ctx,w,h)=>{
    const p=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=Math.abs((x+.5)%32-16),v=Math.abs((y+.5)%32-16);
      const width=Math.min(u,v),over=(Math.floor(x/32)+Math.floor(y/32))%2===0?u:v;
      const i=(y*w+x)*4,shade=146+Math.round(35*Math.max(0,1-over/5));
      p.data.set([shade,shade,shade,Math.round(255*Math.max(0,Math.min(1,5-width)))],i);
    }
    ctx.putImageData(p,0,0);
  });
  dustWeave.wrapS=dustWeave.wrapT=T.RepeatWrapping;
  const dustCloth=material('Filtro superior · tejido fino de nailon',0x292d32,.08,.83,
    {map:dustWeave,transparent:true,opacity:.94,depthWrite:false,alphaTest:.055,side:T.DoubleSide,envMapIntensity:.36});
  const dustFrame=material('Filtro superior · borde flexible negro',0x111215,.025,.82,{envMapIntensity:.43});
  const filter=group(topFilter,0,489.25,0,'up');
  const magnetOuter=rrect(-191.5,-90.5,186.5,62.5,6.55);
  const filterInner=rrect(-187.95,-86.95,182.95,58.95,4.4);
  sheet(filter,magnetOuter,[filterInner],-.55,.73,dustFrame);
  sheet(filter,rrect(-191.05,-90.05,186.05,62.05,6.1),[filterInner],.18,.53,rubber);
  grille(filter,-2.5,-14,.34,371.03,146.0,3.95,'z',dustCloth,4.45,1);
  box(filter,-189.65,-14,.5,2.05,16.1,.45,dustFrame,.22);
  for(const v of [-17.4,-14,-10.6])box(filter,-189.73,v,.8,1.38,.4,.17,fold,.08);

  // USB-A empotrados. La chapa de cada conector baja hasta la lengüeta y sus contactos.
  const io=group(roofPorts,0,489.7,-83,'up');
  const usbRim=material('USB-A · bisel de acero cepillado',0x8b939b,.75,.31,{envMapIntensity:.68});
  const usbShell=material('USB-A · blindaje interno',0x454a4e,.66,.42,{envMapIntensity:.55});
  const usb2=material('USB 2.0 · aislador negro',0x202327,.04,.55);
  const usb3=material('USB 3.0 · aislador azul',0x1b78aa,.05,.39);
  for(const [x,superSpeed] of usbPorts){
    const port=group(io,x,0,0);
    const mouth=rrect(-6.23,-2.44,6.23,2.44,.26);
    const shell=rrect(-6.62,-2.84,6.62,2.84,.41);
    sheet(port,rrect(-7.24,-3.27,7.24,3.27,.53),[shell],-.68,.58,abs);
    sheet(port,shell,[mouth],-.55,.47,usbRim);
    sheet(port,shell,[mouth],-8.15,7.6,usbShell);
    box(port,0,0,-8.2,13.24,5.65,.6,cavity,.27);
    const tongue=superSpeed?usb3:usb2;
    box(port,0,-1.3,-5.24,11.33,1.64,5.84,tongue,.28);
    box(port,0,-1.31,-2.19,11.05,1.39,.52,tongue,.22);
    for(const u of [-3.75,-1.25,1.25,3.75])box(port,u,-.468,-4.06,.74,.085,2.32,gold,.035);
    if(superSpeed)for(const u of [-3.75,-1.875,0,1.875,3.75]){
      box(port,u,-.468,-6.57,.55,.085,1.35,gold,.03);
    }
    for(const s of [-1,1]){
      const clip=box(port,s*4.64,2.31,-3.18,1.12,.45,2.41,usbRim,.13);clip.rotation.x=-.19;
      box(port,s*6.08,.55,-4.65,.29,1.25,2.66,usbRim,.12);
    }
  }
  for(const x of audioPorts){
    const jack=group(io,x,0,0);
    const mouth=circle(0,0,1.82,36);
    sheet(jack,circle(0,0,3.14,44),[circle(0,0,2.34,40)],-.58,.48,fold);
    stampedEdge(jack,circle(0,0,2.61,36),mouth,-.19,-.78,usbShell);
    sheet(jack,circle(0,0,2.22,36),[mouth],-6.8,5.95,usbShell);
    cyl(jack,0,0,-6.75,1.81,.4,cavity,'z',32);
    box(jack,1.64,0,-3.66,.26,.84,1.7,tin,.09);
  }
  for(const [x,r] of buttonFaces){
    const button=group(io,x,0,0);
    cyl(button,0,0,-1.03,r+.24,1.9,cavity,'z',48);
    const profile=[[r-.41,-.55],[r-.41,.06],[r-.72,.24],[r-1.03,.30],[0,.30]];
    mesh(button,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),coat).rotation.x=Math.PI/2;
    ring(button,0,0,-.065,r-.22,.1,usbShell);
  }
  mesh(io,new T.TorusGeometry(2.56,.15,7,35,tau-.82),satin,183,0,.31).rotation.z=Math.PI/2+.41;
  box(io,183,1.53,.32,.28,2.51,.07,satin);
  const statusLight=material('Guía de luz del indicador',0xbbd8ed,0,.28,{emissive:0x89becd,emissiveIntensity:.47});
  for(const x of statusX){
    cyl(io,x,0,-.63,.97,1.1,dark,'z',24);
    cyl(io,x,0,-.12,.63,.17,statusLight,'z',20);
  }
  box(roofPorts,90,480.05,-83,190,1.35,15.8,pcb,.42);
  for(const x of [20,56,136])box(roofPorts,x,481.25,-86,12.1,1.5,6.2,tin,.32);
  // Trasera, vista desde atrás: la E/S de la placa junto al panel de acero, el extractor al lado, la
  // franja de ventilación arriba, siete ranuras PCI y la boca de la fuente abajo.
  // Ejes locales de `back`: x = z del mundo, y = altura, +z hacia afuera.
  const back=group(chassis,-211.7,0,0,'rear');
  const slotY=[0,1,2,3,4,5,6].map(i=>255-i*20.32); // la ranura 1 queda bajo la E/S, a paso de 20,32 mm
  const psuOpening=octagon(146,81.5,9).map(([u,v])=>[u,68.75+v]);
  const holes=[rrect(-72.5,266,-28.05,424.75,.7),rrect(-22,303,92,417,3.1),rrect(-82,430,85,450,2.4),psuOpening];
  for(const x of [-24.6,94.6])for(const y of [307.4,413.3]){
    holes.push(rrect(x-2.1,y-8.8,x+2.1,y+8.8,1.9));
  }
  for(const y of slotY)holes.push(rrect(-65,y-6.6,35,y+6.6,1.2));
  sheet(back,rrect(-104,24,104,486,1.65),holes,-.6,1.2,coat);
  sheet(back,rrect(-85.4,427.2,88.1,452.8,4.5),[holes[2]],.34,.48,fold);
  punchedPanel(back,1.5,440,.52,167,19.7,4.0,false,ventFinish,8,.331);
  sheet(back,rrect(-28.2,296.0,98.3,424.18,4.4),[holes[1],...holes.slice(4,8)],.39,.61,fold);
  punchedPanel(back,35,360,.31,114.1,114.12,5.1,true,ventFinish);
  sheet(back,rrect(-76,262.7,-24.7,427.75,1.65),[holes[0]],.11,.42,fold);
  const psuEdge=octagon(153,89.0,11).map(([u,v])=>[u,68.75+v]);
  sheet(back,psuEdge,[psuOpening],.39,.72,fold);
  for(const y of [303,364,415])box(back,-97.6,y,.87,2.5,24,1.06,fold,.40);
  for(const [x,y,w,h] of [[74,215,24,70],[74,149,24,50],[15,274,45,13]]){
    sheet(back,rrect(x-w/2,y-h/2,x+w/2,y+h/2,3),
      [rrect(x-w/2+1.4,y-h/2+1.4,x+w/2-1.4,y+h/2-1.4,2.2)],.69,.55,fold);
  }
  for(const sx of [-1,1])for(const sy of [-1,1])screw(back,35+sx*52.5,360+sy*52.5,.75,2.3,blackFastener);
  for(const x of [-70,69])for(const y of [33,103])screw(back,x,y,.75,2.2,blackFastener);
  for(const x of [-93,92])for(const y of [36,110,268,407,468])screw(back,x,y,.75,2.1,blackFastener);
  // Tapas de las ranuras libres: la Radeon ocupa la segunda y la tercera.
  for(const y of [slotY[0],slotY[3],slotY[4],slotY[5],slotY[6]]){
    const vents=[];
    for(let k=0;k<12;k++){const x=-59+k*7.45;vents.push(rrect(x-1.85,y-4.1,x+1.85,y+4.1,1.65));}
    sheet(back,rrect(-67,y-8.7,39,y+8.7,1.05),vents,-1.18,.80,coverMat);
    box(back,-14,y-7.8,-2.05,103,.85,2.45,fold,.24);
  }
  box(back,45.2,194,1.05,11.2,141,1.0,coat,.45);
  box(back,50.5,194,1.86,.95,140,2.25,fold,.3);
  for(const y of slotY){cyl(back,45,y,2.0,3.2,.64,blackFastener,'z',24);screw(back,45,y,2.68,2.28,blackFastener);}
  // Pestaña inclinada entre dos niveles de chapa estampada, con la misma pared por ambos lados.
  function stampedEdge(parent,outer,inner,top,bottom,finish){
    const positions=[],indices=[];
    for(const [edge,z] of [[outer,top],[inner,bottom]]){
      for(const [x,y] of edge)positions.push(x,y,z);
    }
    const n=outer.length;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      indices.push(i,j,i+n,j,j+n,i+n);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    mesh(parent,geo,finish);
  }
  const tray=group(chassis,0,0,-78);
  const pressSteel=material('Alphard · interior estampado',0x1a1c20,.12,.56,{side:T.DoubleSide,envMapIntensity:.53});
  const trayPocket=rrect(-173,176,21,398,5.8),pocketFloor=rrect(-170.4,178.6,18.4,395.4,4.2);
  const accessHole=rrect(-163.5,274,13,388.3,4.7);
  const ports=[[45,222.5,22,77,4],[45,328.5,22,76,4],[-141,434,53,19,4],[-30,434,54,19,4],[-125,144,50,30,5],[-8,163,56,20,4]];
  const gates=ports.map(([x,y,w,h,r])=>rrect(x-w/2-1.5,y-h/2-1.5,x+w/2+1.5,y+h/2+1.5,r+1.5));
  const trayTies=[[-189,240],[-186,335],[-79,419],[-32,416],[62,263],[62,276],[62,376],[62,390],
    [-187,122],[-96,122],[-46,122],[31,125]];
  const eyes=trayTies.map(([x,y])=>rrect(x-4,y-1.35,x+4,y+1.35,1.0));
  const ssdTabs=[-130,-51];
  const pads=ssdTabs.map(x=>octagon(53,86,5).map(([u,v])=>[x+u,223+v]));
  sheet(tray,rrect(-204.8,116,67.8,452,2.1),[trayPocket,...gates,...eyes],-1.2,1.2,coat);
  stampedEdge(tray,trayPocket,pocketFloor,0,-2.1,pressSteel);
  sheet(tray,pocketFloor,[accessHole,...pads],-3.25,1.15,pressSteel);
  for(let i=0;i<ports.length;i++){
    const [x,y,w,h,r]=ports[i],bore=rrect(x-w/2,y-h/2,x+w/2,y+h/2,r);
    stampedEdge(tray,gates[i],bore,0,-1.8,pressSteel);
    sheet(tray,rrect(x-w/2-.42,y-h/2-.42,x+w/2+.42,y+h/2+.42,r+.42),[bore],-2.45,.72,pressSteel);
  }
  for(const [i,x] of ssdTabs.entries()){
    const pad=octagon(48,81,4).map(([u,v])=>[x+u,223+v]);
    const screwHoles=[[-14,8],[14,8],[-14,-18],[14,-18]].map(([u,v])=>circle(x+u,223+v,1.45,16));
    stampedEdge(tray,pads[i],pad,-2.1,-3.98,pressSteel);
    sheet(tray,pad,screwHoles,-5.15,1.17,pressSteel);
    for(const y of [180,269])box(tray,x,y,-3.9,47,3.3,1.9,fold,.5);
    for(const s of [-1,1])box(tray,x+s*29.5,223,-3.85,2.4,72,1.5,fold,.42);
    cyl(tray,x-34.2,222,-4.05,3.5,1.5,fold,'z',24);
  }
  for(const [x,y] of trayTies){
    const lip=rrect(x-4.2,y-2.15,x+4.2,y+.9,1.1);
    stampedEdge(tray,lip,rrect(x-3.8,y-1.8,x+3.8,y+.55,.8),-.6,-3.15,pressSteel);
  }
  for(const [x,y] of [[-183,390],[-180,180],[-95,400],[-95,267],[4,397],[4,266],[-192,142],[23,147]]){
    cyl(tray,x,y,.55,2.45,2.5,satin,'z',6);cyl(tray,x,y,1.83,.95,.07,cavity,'z',12);
  }
  // Soporte de los dos ventiladores laterales: ventanas ochavadas y ranuras alineadas con los marcos.
  const lateral=group(chassis,0,0,-75),lateralCuts=[];
  for(const y of [232,354]){
    lateralCuts.push(octagon(108,108,10.5).map(([u,v])=>[141+u,y+v]));
    for(const u of [-fanCorner,fanCorner])for(const v of [-fanCorner,fanCorner]){
      lateralCuts.push(rrect(141+u-1.9,y+v-4.7,141+u+1.9,y+v+4.7,1.8));
    }
  }
  sheet(lateral,rrect(69.8,157,204.8,429,2),lateralCuts,-1.35,1.35,coat);
  const lateralRim=rrect(74,167,202,422,4.2),lateralLip=rrect(76,169,200,420,3);
  stampedEdge(lateral,lateralRim,lateralLip,-1.36,-3.8,pressSteel);
  for(const x of [71,203.8])box(lateral,x,293,-2.2,2.2,258,4.4,fold,.45);
  for(const y of [162,424.5]){
    box(lateral,137.5,y,-2.45,130,2.4,4.6,fold,.55);
    for(const x of [85,192])cyl(lateral,x,y,-1.18,2.0,.42,knurl,'z',20);
  }
  for(const x of [72,165]){
    sheet(chassis,rrect(x-6,443,x+6,448,1.5),[rrect(x-4,444.2,x+4,446.8,1.1)],-78.2,1.1,fold);
  }
  // Una sola chapa perforada bajo los tres puestos de ventilador, con ranuras en los dos carriles.
  const shroud=group(chassis,0,112.4,0,'up');
  const [x0,z0,x1,z1]=ALPHARD_BASE.perforado,y0=-z1,y1=-z0;
  const deckField=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  const passThroughs=[...ALPHARD_BASE.pasacables,ALPHARD_BASE.pasacableGpu];
  const deckPorts=passThroughs.map(([a,b,c,d])=>rrect(a,-d,c,-b,5));
  const deckCuts=[...deckPorts,deckField];
  const mounts=[];
  for(const x of [intakeX,15,-110])for(const u of [-fanCorner,fanCorner])for(const v of [-fanCorner,fanCorner]){
    const px=x+u,py=v-intakeZ;
    const bore=rrect(px-3.4,py-1.9,px+3.4,py+1.9,1.85);
    deckCuts.push(bore);mounts.push([px,py,bore]);
  }
  sheet(shroud,rrect(-207,-101,207,78,2),deckCuts,0,1.6,deckFinish);
  punchedPanel(shroud,(x0+x1)/2,(y0+y1)/2,1.57,x1-x0,y1-y0,6.3,true,ventFinish);
  for(const [x,y,bore] of mounts){
    sheet(shroud,rrect(x-4.55,y-2.8,x+4.55,y+2.8,2.5),[bore],1.56,.35,fold);
  }
  box(shroud,0,47.3,1.43,403,1.05,1.05,fold,.24);
  const [gpuPassLeft,,gpuPassRight]=ALPHARD_BASE.pasacableGpu;
  for(const [a,b] of [[-201.5,gpuPassLeft-2.3],[gpuPassRight+2.3,201.5]]){
    box(shroud,(a+b)/2,-77.8,1.43,b-a,1.05,1.05,fold,.24);
  }
  for(const [i,[a,b,c,d]] of passThroughs.entries()){
    stampedEdge(shroud,rrect(a-2,-d-2,c+2,-b+1.4,6),deckPorts[i],1.9,.53,pressSteel);
  }
  // Portadiscos transversal: el WD se apoya en los resaltes de la chapa y se fija desde abajo.
  const cageSteel=material('Alphard · bandeja plegada de los discos',0x202125,.18,.58,{envMapIntensity:.43});
  const cageBottom=24,wdShelfY=wdMount[1]-15.5;
  const wdShelf=group(chassis,wdMount[0],wdShelfY,wdMount[2],'up');
  const boltHoles=(bolts,r)=>bolts.map(([x,z])=>circle(x,-z,r,20));
  function mountScrew(parent,x,y,z,direction,length,shaft,head){
    const g=group(parent,x,y,z,direction);
    cyl(g,0,0,-length/2,shaft,length,blackFastener,'z',16);
    screw(g,0,0,.02,head,blackFastener);
  }
  sheet(wdShelf,rrect(-53,-76,53,76,1.8),[
    rrect(-37,-57,37,-10,4.2),rrect(-37,-3,37,57,4.2),...boltHoles(wdBolts,1.78)
  ],0,1.05,cageSteel);
  for(const [x,z] of wdBolts){
    sheet(wdShelf,circle(x,-z,3.85,24),[circle(x,-z,1.78,20)],1.05,1.42,cageSteel);
    mountScrew(chassis,wdMount[0]+x,wdShelfY,wdMount[2]+z,'down',3.5,1.55,2.65);
  }
  for(const s of [-1,1]){
    const x=wdMount[0]+s*53,base=cageBottom-wdShelfY;
    const wall=group(chassis,x,wdShelfY,wdMount[2],s<0?'rear':'front');
    const relief=rrect(-48,base+3.4,48,-5,3.1);
    const outline=rrect(-75.5,base,75.5,.42,1.2);
    sheet(wall,outline,[relief],-1.05,1.05,cageSteel);
    box(chassis,x-s*.64,wdShelfY+.52,wdMount[2],1.5,1.25,149,fold,.44);
    for(const dz of [-61,61]){
      const foot=group(chassis,x-s*5.3,cageBottom,wdMount[2]+dz,'up');
      const slot=rrect(-2.0,-4.2,2.0,4.2,1.95);
      sheet(foot,rrect(-5.4,-10.6,5.4,10.6,1.5),[slot],0,1.05,cageSteel);
      mountScrew(chassis,x-s*5.3,cageBottom+1.05,wdMount[2]+dz,'up',2.65,1.55,2.85);
    }
  }
  // La cuna del MX100 queda por debajo, con sus cabezas M3 en la cara inferior.
  const mxShelfY=mxMount[1]-5.2;
  const mxShelf=group(chassis,mxMount[0],mxShelfY,mxMount[2],'up');
  sheet(mxShelf,rrect(-52,-36.8,45.5,36.8,1.55),[
    rrect(-39,-23.5,39,23.5,3.2),...boltHoles(ssdBolts,1.68)
  ],0,1.1,cageSteel);
  const mxLeg=mxShelfY-cageBottom;
  for(const z of [-36.2,36.2])box(chassis,mxMount[0]-3.25,cageBottom+mxLeg/2,mxMount[2]+z,97,mxLeg,1.2,cageSteel,.35);
  for(const [x,z] of ssdBolts){
    sheet(mxShelf,circle(x,-z,3.4,24),[circle(x,-z,1.68,20)],1.1,.6,cageSteel);
    mountScrew(chassis,mxMount[0]+x,mxShelfY,mxMount[2]+z,'down',2.7,1.42,2.35);
  }
  // El BX500 cuelga bajo la cubierta. Las dos pletinas dejan libre el centro del SSD.
  const bxRailY=bxMount[1]+3.5;
  for(const x of [-36,40.6]){
    const rail=group(chassis,bxMount[0]+x,bxRailY,bxMount[2],'up');
    sheet(rail,rrect(-4.9,-62,4.9,46,1.5),boltHoles([[0,-30.86],[0,30.86]],1.68),0,1.25,cageSteel);
    for(const z of [-30.86,30.86])mountScrew(chassis,bxMount[0]+x,bxRailY+1.25,bxMount[2]+z,'up',2.6,1.42,2.15);
    for(const z of [-43,59])mountScrew(chassis,bxMount[0]+x,bxRailY,bxMount[2]+z,'down',2.6,1.42,2.35);
  }
  // Tres ventiladores de techo, dos laterales y uno trasero de fábrica. Los dos adicionales toman aire
  // por el piso del sótano y lo empujan a través de la rejilla de la cubierta.
  roofFanCenters.forEach((x,i)=>fan(part('techo'+i,'Ventilador Xigmatek G20A Reverse · techo '+(i+1)),x,465.8,roofFanZ,120,25,'down','g20a',i*.37,true));
  [232,354].forEach((y,i)=>fan(part('lado'+i,'Ventilador Xigmatek G20A Reverse · lateral '+(i?'superior':'inferior')),141,y,-62.5,120,25,'z','g20a',.2+i*.3,true));
  fan(part('trasero','Ventilador Xigmatek G20A · trasero'),-197.7,360,35,120,25,'front','g20a',.5);
  const floorFan=part('rojoInf','Ventilador del piso · en el sótano');
  fan(floorFan,intakeX,36.6,intakeZ,120,25,'up','acrilico',.4);
  for(const x of [-fanCorner,fanCorner])for(const z of [-fanCorner,fanCorner])
    mountScrew(chassis,intakeX+x,21.98,intakeZ+z,'down',5.4,1.84,2.8);
  const floorLead=[intakeX-fanCorner,30.65,intakeZ-fanCorner-3.4];
  box(floorFan,...floorLead,4.0,3.6,5.1,rubber,.63);
  // Otro igual sobre la cubierta, en los agujeros del puesto trasero, encima de la fuente: sopla hacia
  // arriba, contra la parte de abajo de la Radeon.
  fan(part('cubierta','Ventilador de acrílico · sobre la cubierta, encima de la fuente'),-110,126.9,intakeZ,120,25,'up','acrilico',.9);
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
    for(const [x,y,s] of [[-121,259,'DIGI+ VRM'],[-108,272,'EATX12V'],[-147,53.6,'AAFP'],[-131,53.6,'SPDIF'],[-115.5,53.6,'COM'],[-100.5,53.6,'RGB1'],[-87.5,53.6,'RGB2'],[-76,53.6,'ADD_GEN2'],[-62.5,53.6,'CHA_FAN2'],[-46.5,53.6,'USB12'],[-30.5,53.6,'USB34'],[-12,53.6,'F_PANEL'],[56,56,'SATA6G_1~4'],[-2,127,'M.2_1(SOCKET3)'],[-2,78,'M.2_2(SOCKET3)'],[-90,150.5,'CHA_FAN1'],[4,262.3,'CPU_FAN'],[4,270.8,'CPU_OPT'],[72,190,'EATXPWR']])silk(x,y,s,1.8);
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
    cyl(board,xx,yy,-43,2.7,7,gold,'z',6);cyl(board,xx,yy,-37.6,3.6,.4,gold,'z',24);screw(board,xx,yy,-37.1,2,blackFastener);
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
    const slot=group(board,x,y,-37.9);
    sheet(slot,rrect(-w/2,-3.7,w/2,3.7,.5),[rrect(-w/2+1.5,-1.07,w/2-1.5,1.07,.2)],0,8.4,abs);
    box(slot,0,0,.30,w-3,2.1,.6,cavity);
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
  // Pin headers. Two-row headers skip the keyed pin; single-row fan and RGB headers carry the locking wall.
  function header(x,y,count,rows=2,color=abs){
    box(board,x,y,-36.6,count*2.54+1,rows*2.54+.8,2.5,color,.3);
    for(const yy of rows===2?[-1.27,1.27]:[0])for(let i=0;i<count;i++){
      if(rows===2&&i===count-1&&yy>0)continue;
      box(board,x+(i-(count-1)/2)*2.54,y+yy,-33.7,.62,.62,5.2,gold,.12);
    }
    if(rows===1)box(board,x,y+2.05,-34.2,count*2.54+.6,.75,4.7,color,.15);
  }
  // Bottom edge, from the I/O side, in the order of the ASUS layout:
  // AAFP, SPDIF_OUT, COM, RGB_HEADER1, RGB_HEADER2, ADD_GEN2, CHA_FAN2, USB12, USB34 and F_PANEL.
  for(const [x,n,rows] of [[-142,5,2],[-127,3,1],[-112,5,2],[-97,4,1],[-84,4,1],[-71,4,1],[-58,4,1],[-43,5,2],[-27,5,2],[-5,10,2]])header(x,48,n,rows);
  // CHA_FAN1 beside the battery; CPU_FAN and CPU_OPT between the socket and DIMM_A1.
  header(-83,145,4,1);header(19.5,263,4,1);header(19.5,271.5,4,1);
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
  const ioFinish=material('ASUS · chapa de acero inoxidable cepillado',0x656b70,.59,.62,
    {roughnessMap:brushedTex,bumpMap:brushedTex,bumpScale:.019,envMapIntensity:.45});
  const ioRim=material('Conectores traseros · bisel niquelado',0x767c81,.66,.43,{envMapIntensity:.51});
  const ioWall=material('Conectores traseros · blindaje interior',0x40454a,.44,.57,{envMapIntensity:.43});
  const usbBlue=material('USB 5 Gb/s · azul',0x2c63b8,.05,.42), usbTeal=material('USB 10 Gb/s · turquesa',0x1d9c9c,.05,.42);
  const hdmi=[[-7.25,2.75],[7.25,2.75],[7.25,.4],[5.1,-2.75],[-5.1,-2.75],[-7.25,.4]];
  const dp=[[-8,-2.55],[8,-2.55],[8,1.05],[6.5,2.55],[-8,2.55]];
  function videoSocket(parent,x,y,shape,rotation=0,z=0){
    const port=group(parent,x,y,z);port.rotation.z=rotation;
    const mouth=shifted(shape,0,0,.90,.84);
    sheet(port,shape,[mouth],-5.9,5.95,ioWall);
    sheet(port,shifted(shape,0,0,1.047,1.088),[mouth],.05,.26,ioRim);
    polygon(port,mouth,-6.11,.21,cavity);
    const count=shape===dp?20:19,pitch=shape===dp?.52:.46;
    box(port,0,-.15,-3.55,shape===dp?12.8:11.3,.67,3.65,abs,.17);
    for(let i=0;i<count;i++)box(port,(i-(count-1)/2)*pitch,.2,-3.17,.18,.045,1.74,gold,.012);
  }
  function shell(x,y,w,h,inner=[w-.9,h-.9],dx=0) {
    const frame=rrect(x-w/2,y-h/2,x+w/2,y+h/2,.29);
    const mouth=rrect(x+dx-inner[0]/2,y-inner[1]/2,x+dx+inner[0]/2,y+inner[1]/2,.22);
    ioHoles.push(rrect(x-w/2-.12,y-h/2-.12,x+w/2+.12,y+h/2+.12,.38));
    sheet(ioPlate,frame,[mouth],-6.3,6.3,ioWall);
    sheet(ioPlate,frame,[mouth],0,.27,ioRim);
    box(ioPlate,x+dx,y,-6.38,inner[0],inner[1],.19,cavity);
  }
  function usb(o,p,m) {
    const x=ioZ(o),y=ioY(p);shell(x,y,5.9,13.2,[4.65,11.95]);
    box(ioPlate,x+1.05,y,-3.78,1.40,10.95,4.78,m,.24);
    for(let j=0;j<4;j++)box(ioPlate,x+.328,y-3.6+j*2.4,-2.84,.066,.56,1.74,gold,.02);
    for(let j=0;j<5;j++)box(ioPlate,x+.324,y-3.9+j*1.95,-4.89,.062,.42,1,gold,.02);
    for(const s of [-1,1])box(ioPlate,x-2.10,y+s*3.9,-2.95,.32,1.02,2.14,ioRim,.10);
  }
  function standoffs(x,y,spread) {
    for(const s of [-1,1]){
      cyl(ioPlate,x,y+s*spread,.64,2.4,1.3,ioRim,'z',6);
      cyl(ioPlate,x,y+s*spread,1.30,1.08,.06,cavity,'z',16);
      ring(ioPlate,x,y+s*spread,1.31,1.16,.09,ioWall);
    }
  }
  for(const o of [3.2,10])usb(o,10.7,usbBlue);
  {const x=ioZ(32.5),y=ioY(10.7);
    ioHoles.push(circle(x,y,5.65,32));
    sheet(ioPlate,circle(x,y,5.57,40),[circle(x,y,4.59,40)],-1,.98,ioRim);
    arcDisc(ioPlate,x,y,-.52,4.58,.42,material('PS/2 · morado',0x7153a6,.05,.46),0,Math.PI);
    arcDisc(ioPlate,x,y,-.52,4.58,.42,material('PS/2 · verde',0x548d4e,.05,.46),Math.PI,tau);
    for(const [dx,dy] of [[-2.5,0],[-1.36,2.26],[1.36,2.26],[2.5,0],[-1.15,-2.35],[1.15,-2.35]])cyl(ioPlate,x+dx,y+dy,-.28,.43,.06,cavity,'z',14);
    box(ioPlate,x,y-.58,-.28,1.18,1.8,.05,cavity,.1);}
  {const x=ioZ(5.6),y=ioY(42),ivory=material('Conector DVI · marfil',0xe6e4dc,.02,.5);
    const frame=rrect(x-5.85,y-19.4,x+5.85,y+19.4,.63);
    const outer=[[-4.7,-13.4],[4.7,-13.4],[4.7,13.4],[-2.1,13.4],[-4.7,10.8]];
    const inner=shifted(outer,x,y,.82,.92),pins=[];
    ioHoles.push(rrect(x-5.97,y-19.5,x+5.97,y+19.5,.71));
    sheet(ioPlate,frame,[inner],-.85,1.06,ioWall);
    sheet(ioPlate,shifted(outer,x,y),[inner],.19,.44,ioRim);
    for(let r=0;r<3;r++)for(let c=0;c<8;c++){
      const u=x-2.2+r*2.2,v=y-9.53+c*2.12;
      pins.push(rrect(u-.39,v-.38,u+.39,v+.38,.11));
    }
    pins.push(rrect(x-.38,y+6.99,x+.38,y+11.54,.19));
    sheet(ioPlate,inner,pins,-.48,.55,ivory);
    polygon(ioPlate,inner,-.81,.1,cavity);
    standoffs(x,y,16.4);}
  {const x=ioZ(31),y=ioY(42);
    const frame=rrect(x-5.85,y-15.7,x+5.85,y+15.7,.68);
    const dsub=[[-4.2,-8.45],[4.2,-7.15],[4.2,7.15],[-4.2,8.45]],inner=shifted(dsub,x,y,.78,.86),pins=[];
    ioHoles.push(rrect(x-5.98,y-15.83,x+5.98,y+15.83,.77));
    sheet(ioPlate,frame,[inner],-.85,1.03,ioWall);
    sheet(ioPlate,shifted(dsub,x,y),[inner],.18,.49,ioRim);
    for(let r=0;r<3;r++)for(let c=0;c<5;c++)pins.push(circle(x-2.15+r*2.15,y-4.73+c*2.28+(r===1?.75:0),.33,12));
    sheet(ioPlate,inner,pins,-.52,.58,material('Conector VGA · azul',0x2f5fa8,.04,.46));
    polygon(ioPlate,inner,-.83,.09,cavity);
    standoffs(x,y,12.5);}
  {const x=ioZ(6.5),y=ioY(75);
    ioHoles.push(hdmi.map(([u,v])=>[x-v*1.15,y+u*1.12]));
    videoSocket(ioPlate,x,y,hdmi,Math.PI/2);}
  for(const o of [3.6,10.8])usb(o,98,usbTeal);
  for(const o of [6.5,32]){
    const x=ioZ(o),y=ioY(117.8);
    ioHoles.push(circle(x,y,3.35,24));
    cyl(ioPlate,x,y,.3,4.0,1.0,ioRim,'z',6);cyl(ioPlate,x,y,4.1,3.1,6.8,gold,'z',24);
    for(let k=0;k<6;k++)ring(ioPlate,x,y,1.6+k*.95,3.12,.16,gold).scale.set(1,1,.6);
    cyl(ioPlate,x,y,7.56,2.05,.12,material('Dieléctrico PTFE',0xe9e7df,.0,.6),'z',16);cyl(ioPlate,x,y,7.63,.55,.06,cavity,'z',10);
  }
  {const x=ioZ(31),y=ioY(136.4);
    shell(x,y,13.4,16.2,[8.2,11.8],-.6);
    for(let i=0;i<8;i++)rod(ioPlate,[x-2.9,y-4.5+i*1.22,-4.2],[x-1.3,y-4.5+i*1.22,-2.0],.13,gold,6);
    box(ioPlate,x-5.2,y,.39,2.8,6,.04,cavity);
    for(const [dy,c] of [[-5.9,0xf0a030],[5.9,0x63d063]])box(ioPlate,x+5.15,y+dy,.42,1.7,3.1,.06,material('LED LAN '+c.toString(16),c,.1,.4,{emissive:c,emissiveIntensity:.5}));}
  for(const o of [3.6,10.8])usb(o,136.4,usbBlue);
  for(const [o,c,name] of [[8,0xc87d9f,'Micrófono'],[20.5,0x7bbd43,'Salida'],[32.5,0x59a4c3,'Entrada']]){
    const x=ioZ(o),y=ioY(153.6),jack=group(ioPlate,x,y,0),mouth=circle(0,0,1.8,28);
    ioHoles.push(circle(x,y,4.08,32));
    sheet(jack,circle(0,0,3.96,32),[circle(0,0,2.34,28)],-.58,.85,material('Audio · '+name,c,.04,.53));
    sheet(jack,circle(0,0,2.34,28),[mouth],-4.6,4.33,ioWall);
    cyl(jack,0,0,-4.63,1.83,.12,cavity,'z',28);
    box(jack,1.66,0,-2.6,.19,.5,1.28,ioRim,.05);
  }
  const shieldOuter=rrect(-40.4,135.15,3.8,293.65,.58);
  sheet(ioPlate,shieldOuter,ioHoles,-.83,.64,ioFinish);
  sheet(ioPlate,shieldOuter,[rrect(-39.64,135.91,3.04,292.89,.38)],-.19,.20,ioWall);
  for(const [x,y,w,txt] of [[-15.8,218,9.6,'HDMI'],[-14,197,10.4,'SS 10'],[-17,178,7.2,'Wi-Fi'],[-19,161,5.5,'LAN']]){
    label(ioPlate,x,y,-.15,w,2.4,txt,'#282b2e',550);
  }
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
  const cooler=part('cooler','GameMax Gamma 500 RGB · torre y cinco heatpipes');
  cooler.position.set(33.5,-10.5,0);
  const heatpipeFinish=material('GameMax · acabado plateado de los heatpipes',0xa6aaac,.78,.27,{envMapIntensity:.56});
  const shoe=group(cooler,-62,211,-27.6);
  const channels=[];
  for(let i=0;i<5;i++){
    const xx=-81+i*9.4,yy=211+(i%2?3:-3);
    tube(cooler,[[xx,yy-35,116.0],[xx,yy-35,5],[xx,yy-31,-10],[xx,yy-17,-22.4],[xx,yy,-23.1],[xx,yy+17,-22.4],[xx,yy+31,-10],[xx,yy+35,5],[xx,yy+35,116.0]],2.78,heatpipeFinish,88,16);
    const contact=rrect(xx+62-2.79,yy-211-14.8,xx+62+2.79,yy-211+14.8,1.9,6);
    channels.push(contact);
    polygon(shoe,contact,-.018,.46,copper);
  }
  sheet(shoe,rrect(-22.7,-20.5,22.7,20.5,1.4),channels,0,1.14,finMetal);
  box(shoe,0,0,3.46,45.4,41,5.16,finMetal,1.25);
  const finShape=[[-29,-52],[-22,-62],[16,-62],[27,-55],[29,-36],[25,-31],[29,-26],[29,26],[25,31],[29,36],[27,55],[16,62],[-22,62],[-29,52],[-29,24],[-26,19],[-29,14],[-29,-14],[-26,-19],[-29,-24]];
  const finGroup=group(cooler,-62,211,0);
  for(let i=0;i<45;i++)polygon(finGroup,finShape,1+i*2.5,.56,finMetal);
  polygon(finGroup,finShape,113.1,1.2,brushed);
  // Narrow folded tabs maintain the fin pitch while leaving the air channels open.
  for(const x of [-22,16])for(const y of [-1,1]){
    for(let i=0;i<45;i++)box(finGroup,x,y*60.7,2.35+2.5*i,4.6,.46,2.45,finMetal);
  }
  // The AMD retention clip bridges the cold plate and hooks over each socket lug.
  const clamp=group(cooler,-59.5,211,-18.4);
  box(clamp,0,0,.1,9.3,45,2.2,nickel,.6);
  for(const sign of [-1,1]){
    const leaf=group(clamp,0,0,0,'front');
    polygon(leaf,[[0,sign*19],[0,sign*28],[5,sign*35],[6,sign*47],[8,sign*47],[7,sign*34],[2,sign*27],[2,sign*19]],-4.5,9,nickel);
    const hook=group(clamp,0,sign*46,-8);hook.rotation.x=sign*Math.PI/2;
    sheet(hook,rrect(-8,-6.4,8,5,.7),[rrect(-5.3,-3.8,5.3,2.8,.4)],-.75,1.35,nickel);
  }
  for(const sign of [-1,1])for(let i=0;i<5;i++){
    const xx=-19+i*9.4, yy=(i%2?3:-3)+sign*35;
    cyl(finGroup,xx,yy,115.9,3.05,3.3,copper,'z',20,3.3);
    cyl(finGroup,xx,yy,118,1.75,1.5,copper,'z',14,2.7);
  }
  // A hollow two-level cap encloses the pressed ends of all five heatpipes.
  const capFinish=material('GameMax · cubierta superior negra mate',0x222325,.04,.65,{envMapIntensity:.41});
  const capRim=rrect(-30,-63,30,63,3.2);
  sheet(finGroup,capRim,[rrect(-29.1,-62.1,29.1,62.1,2.5)],112.6,6.75,capFinish);
  polygon(finGroup,capRim,119.35,.36,rubber);
  const engravings=[];
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    const y=sign*(38.6+i*5.8);
    engravings.push([[27,y],[13,y],[4,y+sign*3.1],[13,y+sign*.49],[27,y+sign*.49]]);
  }
  sheet(finGroup,rrect(-29.4,-62.3,29.4,62.3,2.7),engravings,119.71,.69,capFinish);
  fan(cooler,-19.7,211,55.5,120,25,'front','gamma',.22);
  box(cooler,-29.5,261.5,5,4.3,3.5,5.3,rubber,.82);
  const clipSteel=material('GameMax · clips de acero elástico',0x777b7c,.66,.42,{envMapIntensity:.41});
  for(const sign of [-1,1]){
    const arm=[[-10.8,52.5,52.5],[-7.15,52.5,52.5],[-6.62,53.15,52.5],
      [-6.62,59.3,52.5],[-8.05,60.75,52.5],[-14.8,60.92,50.2],[-35,62.6,38.4],
      [-47.7,62.6,32],[-51.05,61.35,29],[-51.05,60.7,15]];
    const wire=arm.map(([x,y,z])=>[x,211+sign*y,55.5+z]);
    for(const [x,y,z] of arm.slice().reverse())wire.push([x,211+sign*y,55.5-z]);
    tube(cooler,wire,.56,clipSteel,120,10);
  }
  const gpu=part('gpu','Gigabyte Radeon RX 9070 GRE GAMING OC 12G');
  gpu.position.y=-20.32;
  const gpuPowerX=[14,33],gpuPowerY=128.9,gpuPowerZ=95;
  const gpuPowerPins=[-1,1].flatMap((row,j)=>Array.from({length:4},(_,i)=>{
    const shape=(i+j)%2===0?octagon(3.55,3.55,.70):rrect(-1.78,-1.78,1.78,1.78,.15);
    return {x:(i-1.5)*4.2,y:row*2.1,shape};
  }));
  const powerNylon=material('Conectores de la Radeon · nylon negro',0x1c1d1f,.025,.65,{envMapIntensity:.43});
  const powerLatch=material('Conectores de la Radeon · pestañas de cierre',0x292b2e,.035,.56,{envMapIntensity:.41});
  const gpuBackFinish=material('Radeon · placa trasera de aluminio negro',0x1b1c1f,.18,.79,
    {bumpMap:brushedTex,bumpScale:.004,envMapIntensity:.33});
  const gpuSideShell=material('Radeon · carenado lateral moldeado',0x191a1d,.055,.62,{envMapIntensity:.42});
  const gpuSideBevel=material('Radeon · biseles antracita',0x34363b,.18,.49,{envMapIntensity:.48});
  const gpuFins=material('Radeon · aletas de aluminio satinado',0x777b7e,.58,.60,{envMapIntensity:.45});
  const gpuPcb=material('Radeon · máscara de soldadura negra',0x151719,.025,.81,{envMapIntensity:.24});
  const gpuTop=group(gpu,-15,138,34,'up');
  // The PCB stops before the opening in the backplate. Air can pass out through its fins.
  const edgeBoard=group(gpu,0,132.52,0,'up');
  polygon(edgeBoard,[[-152,-95],[53,-95],[58,-90],[58,26],[-22,26],[-24,28],[-24,33.7],[-26,35],[-100.9,35],[-100.9,29],[-103.1,29],[-103.1,35],[-111.4,35],[-113,33.6],[-113,26],[-152,26]],-.8,1.6,gpuPcb);
  // The two keyed contact banks are visible on both sides when the card is isolated.
  for(const [start,count] of [[-111.7,9],[-100.1,73]]){
    for(let i=0;i<count;i++)for(const face of [-1,1]){
      const short=(face===1&&i===count-1)||(face===-1&&i===0);
      box(edgeBoard,start+i,short?31.8:32.2,face*.84,.68,short?3.6:4.6,.10,gold);
    }
  }
  box(gpu,-61,131.6,30,88,4.5,75,copper,1.7);
  for(let j=0;j<4;j++)tube(gpu,[[-140,126,-14+j*22],[-103,124,-16+j*22],[-47,125,1+j*22],[49,128,3+j*20],[113,127,-5+j*22]],2.6,nickel,43,10);
  for(let i=0;i<133;i++){
    const x=-152+i*2.11;
    if(x> -35 && x< -30)continue;
    const fin=group(gpu,x,119.5,33,'front');
    const outline=[[-59,-11],[-56,-13],[50,-13],[58,-9],[59,8],[56,13],[44,13],[42,10],[-43,10],[-46,13],[-57,13],[-59,10]];
    if(x>gpuPowerX[0]-10&&x<gpuPowerX[1]+10){
      for(const p of outline)if(p[1]>7)p[0]=Math.max(p[0],-51.3);
    }
    polygon(fin,outline,0,.48,gpuFins);
  }
  const plateOutline=[[-142,-61],[-137,-65],[17,-65],[17,-50],[20,-47],[57,-47],[60,-50],[60,-65],[130,-65],[142,-53],[142,54],[132,65],[-135,65],[-142,59]];
  const backShape=new T.Shape();plateOutline.forEach(([u,v],i)=>i?backShape.lineTo(u,v):backShape.moveTo(u,v));backShape.closePath();
  const opening=new T.Path();[[76,-40],[76,44],[110,44],[132,28],[132,-45],[87,-45]].forEach(([u,v],i)=>i?opening.lineTo(u,v):opening.moveTo(u,v));opening.closePath();backShape.holes.push(opening);
  mesh(gpuTop,new T.ExtrudeGeometry(backShape,{depth:1.45,bevelEnabled:true,bevelSize:.5,bevelThickness:.5,bevelSegments:1}),gpuBackFinish);
  // Retorno plegado de la placa trasera, interrumpido donde quedan accesibles las dos tomas PCIe.
  const hem=group(gpu,0,0,98.86);
  polygon(hem,[[-152,138.0],[-149,134.9],[-143,133.75],[1.9,133.75],[1.9,138.0]],-1.17,1.12,gpuBackFinish);
  polygon(hem,[[45.2,138.0],[45.2,133.75],[115,133.75],[126,134.55],[126,138.0]],-1.17,1.12,gpuBackFinish);
  const powerPocket=group(gpu,23.5,134.2,87.4,'up');
  polygon(powerPocket,[[-20.6,-1.7],[-17.9,-4.05],[17.9,-4.05],[20.6,-1.7],[20.6,4.8],[-20.6,4.8]],0,.74,gpuBackFinish);
  const backPrint=label(gpuTop,-55,18,2.02,46,9,'GIGABYTE','#a4adb1',800);
  backPrint.rotation.z=0;
  label(gpuTop,-67,33,2.04,70,10,'GAMING','#2a3034',800);
  label(gpuTop,-83,-43,2.07,31,6.5,'AMD','#b2bac0',800);
  label(gpuTop,-83,-51,2.07,31,5.8,'RADEON','#aab2b8',700);
  const overprint=material('Serigrafía de la placa trasera',0x1f2225,.13,.77,{envMapIntensity:.36});
  polygon(gpuTop,[[-124,46],[40,46],[65,22],[65,5],[34,32],[-124,32]],1.99,.09,overprint);
  for(let i=0;i<4;i++)polygon(gpuTop,[[-122+i*2,-62],[-99+i*2,-37],[-97+i*2,-37],[-120+i*2,-62]],2.01,.11,steel);
  label(gpuTop,-6,-54,2.11,26,2.7,'PERFORMANCE / SILENT','#adb3b5',500);
  box(gpuTop,14,-55,2.5,8,3.4,1.05,abs,.25);box(gpuTop,13,-55,3.54,2.3,2,1,steel,.22);
  for(let i=0;i<8;i++){
    const x=17+i*4.4;polygon(gpuTop,[[x,-44],[x+1.1,-44],[x+13,-29],[x+11.9,-29]],2.03,.08,steel);
  }
  for(const [x,v] of [[-131,-54],[-130,53],[63,-53],[63,53],[132,45],[-42,-14],[-42,30],[-83,-14],[-83,30]])screw(gpuTop,x,v,2.10,2.25,blackFastener);
  // The fan side faces the bottom intake. The rings and fins remain visible when orbiting underneath.
  const under=group(gpu,-15,94.4,34,'down');
  const coverShape=new T.Shape();octagon(287,131,9).forEach(([u,v],i)=>i?coverShape.lineTo(u,v):coverShape.moveTo(u,v));coverShape.closePath();
  for(const x of [-93,0,93]){const hole=new T.Path();hole.absarc(x,0,43,0,tau,true);coverShape.holes.push(hole);}
  mesh(under,new T.ExtrudeGeometry(coverShape,{depth:4.1,bevelEnabled:true,bevelSize:.45,bevelThickness:.45,bevelSegments:1,curveSegments:32}),abs);
  const hawkPolymer=material('WINDFORCE · aspas moldeadas',0x43484e,.19,.39,{side:T.DoubleSide});
  // Build the swept, cambered blades and their raised feather ribs in the same local frame.
  function hawkRotor(rotor,hand){
    const bladePoint=(t,u)=>{
      const angle=hand*(.59*t*t+.16*t+(u-.5)*(.65-.25*t));
      const radius=12.2+29.6*t-1.4*t*t*Math.pow(Math.abs(2*u-1),2);
      return V(radius*Math.cos(angle),radius*Math.sin(angle),
        1.35*Math.sin(t*Math.PI)+(u-.5)*(6.9-2.4*t)+1.15*Math.sin(u*Math.PI));
    };
    const p=[],ix=[];
    for(let j=0;j<=10;j++)for(let k=0;k<=6;k++){
      const v=bladePoint(j/10,k/6);p.push(v.x,v.y,v.z);
      if(j<10&&k<6){const a=j*7+k;ix.push(a,a+7,a+1,a+1,a+7,a+8);}
    }
    if(hand<0)ix.reverse();
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ix);geo.computeVertexNormals();
    for(let i=0;i<11;i++){
      const blade=group(rotor,0,0,0);blade.rotation.z=i*tau/11;
      mesh(blade,geo,hawkPolymer);
      for(const start of [.40,.57,.74]){
        const path=[];
        for(let k=0;k<=5;k++){const u=k/5,v=bladePoint(start+.18*u,.15+.73*u);path.push([v.x,v.y,v.z+.10]);}
        tube(blade,path,.18,hawkPolymer,7,4);
      }
    }
  }
  for(const [idx,x] of [-93,0,93].entries()){
    const hand=idx===1?-1:1;
    const rotor=group(under,x,0,2.6);rotor.rotation.z=idx*.23;rotor.name='Rotor';rotor.userData.giro=.85*hand;hawkRotor(rotor,hand);
    cyl(rotor,0,0,.5,13.8,5.3,dark,'z',48);badge(rotor,0,0,3.35,12.9,'GIGABYTE');
    ring(under,x,0,4.5,44,.9,satin);
  }
  for(const s of [-1,1]){
    for(const c of [-46.5,46.5]){
      poly(under,[[-42,s*61],[-26,s*54],[-10,s*42],[-3,s*25],[0,s*18],[5,s*29],[12,s*42],[27,s*52],[39,s*61]],c,0,4.56,.87,satin);
      poly(under,[[-15,s*49],[-8,s*40],[-1,s*24],[0,s*30],[-6,s*45],[-11,s*50]],c,0,5.46,.18,tin);
    }
    polygon(under,[[-142,s*51],[-134,s*61],[-36,s*61],[-45,s*51]],4.52,.5,satin);
    polygon(under,[[45,s*51],[36,s*61],[134,s*61],[142,s*51]],4.52,.5,satin);
    for(const x of [-129,-122,-115,112,119,126])polygon(under,[[x,s*48],[x+2,s*48],[x+10,s*58],[x+8,s*58]],5.12,.15,silver);
  }
  const edge=group(gpu,0,0,98.5);
  polygon(edge,[[-157,92],[-146,89.7],[111,89.7],[130,98],[129,109],[114,109],
    [103,103],[-17,103],[-26,105],[-143,105],[-157,101]],-5.1,5.1,gpuSideShell);
  polygon(edge,[[-157,120],[-148,134],[4,134],[4,122],[-47,122],[-61,118],[-148,118]],-1.9,2.02,gpuSideShell);
  polygon(edge,[[43,124],[43,134],[116,134],[129,123],[129,109],[112,109],[108,118],[75,118],[66,124]],-1.8,2.14,gpuSideShell);
  polygon(edge,[[-150,107],[-144,116],[-91,116],[-81,110],[-88,104],[-145,103]],-1.4,1.78,gpuSideBevel);
  const placaExterior=[[53,104],[63,115],[107,115],[120,111],[121,106],[114,100],[60,100]];
  const placaInterior=[[59,104.6],[66,112.4],[106,112.4],[116,109.6],[116.8,106.1],[112.1,102.4],[63.2,102.4]];
  polygon(edge,placaExterior,-.4,.67,gpuSideShell);
  stampedEdge(edge,placaInterior,placaExterior,.91,.26,gpuSideBevel);
  polygon(edge,placaInterior,.27,.64,fanGlass);
  for(const [x,y,w] of [[62,102,9],[101.5,113.5,5]])box(edge,x,y,.23,w,.56,.54,gpuSideBevel,.19);
  for(let i=0;i<4;i++)poly(edge,[[0,0],[1,0],[4,3.7],[3,3.7]],110+i*2.5,118,.37,.18,gpuSideBevel);
  polygon(edge,[[-148,96],[-122,96],[-109,94],[22,94],[27,96],[102,96],[112,99],[122,99],
    [121,97],[110,97],[101,94],[29,94],[23,92],[-110,92],[-123,94],[-149,94]],.02,.22,gpuSideBevel);
  label(edge,-118,109.45,.42,42,4.85,'RADEON','#bbbfc7',750);
  const gpuLogo=label(edge,87.5,107.3,.95,37,5.8,'GIGABYTE','#9da6ac',750).material;
  gpuLogo.name='Radeon · logotipo lateral RGB';
  const nose=group(gpu,129.7,117,34,'front');
  const noseSlots=[];
  for(const y of [-8,6])for(let k=0;k<11;k++){
    const x=-51+k*9.5;
    noseSlots.push([[x-2,y-4.1],[x+1.1,y-4.1],[x+5.4,y+4.1],[x+2.3,y+4.1]]);
  }
  sheet(nose,[[-60,-23],[-65,-17],[-65,15],[-57,22],[58,22],[65,16],[65,-14],[58,-23]],noseSlots,-2.7,2.75,abs);
  for(const x of [-51,50])screw(nose,x,16,.33,1.7,blackFastener);
  box(gpu,23.5,gpuPowerY,88.55,39.7,10.45,2.2,gpuSideShell,.4);
  for(const x of gpuPowerX){
    const jack=group(gpu,x,gpuPowerY,gpuPowerZ);
    const holes=gpuPowerPins.map(p=>shifted(p.shape,p.x,p.y));
    for(const pin of gpuPowerPins)box(jack,pin.x,pin.y,-4.7,.79,.79,4.1,tin,.08);
    sheet(jack,rrect(-9,-5.35,9,5.35,.62),holes,-6.7,6.7,powerNylon);
    const catchSide=group(jack,-3.03,5.12,0,'front');
    polygon(catchSide,[[.9,0],[.9,1.0],[2.9,1.0],[3.7,0]],0,6.06,powerLatch);
  }
  // The upper row of the Radeon carries DisplayPort ×2 and HDMI ×2.
  const bracket=group(gpu,-160.9,0,0,'rear');
  const outputs=[[-21,dp],[-1,dp],[19.5,hdmi],[39.5,hdmi]],gpuVideoY=125.5;
  const bracketHoles=outputs.map(([x,s])=>shifted(s,x,gpuVideoY,1.12,1.19));
  const exhaustCut=rrect(-1.10,-4.75,1.10,4.75,.88);
  for(let k=0;k<13;k++){
    const x=-27+k*7.35;
    bracketHoles.push(exhaustCut.map(([u,v])=>[x+u+v*.46,103.7+v]));
  }
  const bracketMetal=material('Gigabyte · soporte PCIe de acero zincado',0x62666a,.59,.61,
    {bumpMap:brushedTex,bumpScale:.006,envMapIntensity:.41});
  const bracketEdge=[[-36,94.1],[68,94.1],[70,96.1],[70,132.2],[68,134.3],[-35,134.3],[-36,133.1]];
  sheet(bracket,bracketEdge,bracketHoles,-1.47,.76,bracketMetal);
  // Doblez longitudinal y orejas hacia el retén de las ranuras PCI.
  for(const [y,w] of [[95.0,104],[133.3,104]])box(bracket,16.15,y,-2.32,w,.91,2.52,bracketMetal,.25);
  const ear=[[-1,-5.25],[8.7,-5.25],[10,-4],[10,-2.05],[5.8,-2.05],[4.6,-1],[4.6,1],
    [5.8,2.05],[10,2.05],[10,4],[8.7,5.25],[-1,5.25]];
  for(const y of [103.7,124.0])poly(bracket,ear,68,y,-1.47,.76,bracketMetal);
  for(const y of [103.7,124.0])box(bracket,-36.5,y,-2.28,2.45,5.64,2.9,bracketMetal,.36);
  for(const [x,shape] of outputs){
    videoSocket(bracket,x,gpuVideoY,shape,0,-.56);
    label(bracket,x,120.8,-.67,shape===dp?4.9:8.6,1.7,shape===dp?'DP':'HDMI','#272a2c',650);
  }
  for(const k of ['board','cpu','hyper1','hyper2','patriot','nvme','cooler','gpu'])pieces[k].position.add(V(HX,HY,HZ));
  const loom=part('loom','Cableado · alimentación, datos y ventiladores');
  const sleeve=material('Funda textil de alimentación',0x292b2c,.04,.72);
  const weave=texture(128,128,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=8*(x+.5)/w,v=8*(y+.5)/h;
      const a=u+v,b=u-v;
      const aOver=(Math.floor(a)+Math.floor(b))%2===0;
      const top=aOver?a:b,below=aOver?b:a;
      const strand=Math.max(0,Math.cos(tau*(top-.5)))**.74;
      const under=Math.max(0,Math.cos(tau*(below-.5)))**1.4;
      const fibers=.5+.5*Math.cos(tau*(v*5+u*2));
      const value=132+Math.round(74*strand+31*under*(1-strand)+10*fibers*strand);
      const off=(x+w*y)*4;pixels.data.set([value,value,value,255],off);
    }
    ctx.putImageData(pixels,0,0);
  });
  weave.colorSpace=T.NoColorSpace;weave.wrapS=weave.wrapT=T.RepeatWrapping;
  const braid=material('Malla trenzada · PCIe, ATX y EPS',0x212326,.025,.83,
    {roughnessMap:weave,bumpMap:weave,bumpScale:.016,envMapIntensity:.41});
  function lead(points,r,steps){
    const wire=tube(loom,points,r,braid,steps,8);
    const uv=wire.geometry.attributes.uv,scale=wire.geometry.parameters.path.getLength()/7.8;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*scale);
  }
  // Puntos del hardware (modelado en coordenadas del EBOX) y de la fuente (modelada de pie), en el mundo.
  const hw=([x,y,z])=>[x+HX,y+HY,z+HZ];
  const psuOrigin=[PSU_ALPHARD.trasera+PSU_ALPHARD.fondo-3,158.5,99];
  const ps=([x,y,z])=>[x+psuOrigin[0],z+psuOrigin[1],psuOrigin[2]-y];
  // Los dos PCIe salen hacia el vidrio, bajan por la abertura de ese lado y giran hacia la fuente.
  const gpuPlugY=gpu.position.y+gpuPowerY,gpuPlugZ=gpu.position.z+gpuPowerZ;
  const [passLeft,passNear,passRight,passFar]=ALPHARD_BASE.pasacableGpu;
  const passX=(passLeft+passRight)/2,passZ=(passNear+passFar)/2;
  for(const x of gpuPowerX){
    const plug=group(loom,x+gpu.position.x,gpuPlugY,gpuPlugZ);
    for(const pin of gpuPowerPins){
      sheet(plug,shifted(pin.shape,pin.x,pin.y,.88),[rrect(pin.x-.55,pin.y-.55,pin.x+.55,pin.y+.55,.16)],-3.48,3.98,powerNylon);
    }
    box(plug,-2.08,0,4.43,12.65,9.85,8.62,powerNylon,.55);
    box(plug,6.37,0,4.33,3.93,9.7,8.4,powerNylon,.5);
    const catchSide=group(plug,-4.79,4.7,0,'front');
    polygon(catchSide,[[-8.7,0],[-8.7,.92],[-5.3,1.7],[1.04,1.7],[1.04,.47],[1.87,.47],
      [2.13,2.14],[.94,2.55],[-5.8,2.55],[-9.05,1.6],[-9.4,.09]],0,5.35,powerLatch);
    const grip=group(plug,-2.1,6.39,6.55,'up');
    for(const y of [-1.28,0,1.28])box(grip,0,y,0,4.42,.52,.36,powerLatch,.10);
    for(const side of [-1,1])for(const row of [-2.8,0,2.8])box(plug,side*8.35,row,5.85,.42,.71,2.94,powerLatch,.10);
    for(const y of [-1.67,1.67])for(let i=0;i<4;i++){
      const u=(i-1.5)*3.05;
      sheet(plug,circle(u,y,1.51,18),[circle(u,y,1.34,18)],8.3,.82,rubber);
    }
  }
  for(const [bank,socketX] of gpuPowerX.entries())for(let i=0;i<8;i++){
    const rank=Math.floor(i/4),spread=(i%4-1.5)*3.05;
    const x=socketX+gpu.position.x+spread,y=gpuPlugY+(rank-.5)*3.34;
    const throughX=passX+(bank-.5)*19+spread,throughZ=passZ+(rank-.5)*3.3;
    const endY=77+bank*10+rank*3.6,endZ=-83+spread;
    lead([[x,y,gpuPlugZ+7.1],[x,y-.8,gpuPlugZ+13.5+rank*2.3],[x+.4,y-8,88+rank*3.1],
      [x+2,209,88+rank*3.1],[x+8,164,85+rank*2.3],[throughX-2,133,throughZ+1.8],
      [throughX,117,throughZ],[throughX,108,throughZ],[throughX-4,101,66+rank*2.0],
      [-39+bank*6+spread*.4,93+bank*2,48-rank*3],[-49+rank*2,84+spread*.6,27-bank*9],
      ps([13,endY-1,endZ+4.1]),ps([6,endY,endZ])],1.40,80);
  }
  for(const x of gpuPowerX){
    const comb=group(loom,x+gpu.position.x+2,209,88,'up'),holes=[];
    for(const row of [0,-3.28])for(let c=0;c<4;c++){
      const u=(c-1.5)*3.05;
      holes.push(rrect(u-1.44,row-1.44,u+1.44,row+1.44,1.36));
    }
    sheet(comb,rrect(-7.1,-5.77,7.1,2.53,.93),holes,-.8,1.6,abs);
  }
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
  // 24 pines: rodea el borde derecho de la placa, entra por el pasacables superior, baja por detrás de la
  // bandeja y pasa bajo su borde inferior hasta la fuente.
  box(loom,...hw([77,192,-24.4]),10.2,50.8,7.4,abs,.65);
  box(loom,...hw([82.5,192,-24.2]),1.2,10.5,6.3,rubber,.35);
  for(let i=0;i<12;i++)for(const row of [0,1]){
    const yy=192+(i-5.5)*4.2,dy=(i-5.5)*2.6,x=74.9+row*4.2,end=[6,119+(row-.5)*3.25,-98+(i-5.5)*2.55];
    lead([hw([x,yy,-21.3]),hw([x+1.5,yy,-13]),hw([83+row*3.2,yy-1,-7+row*3.2]),
      hw([92+row*3.2,188+(yy-192)*.91,-17]),hw([94+row*3.2,184+(yy-192)*.79,-40]),
      [48+row*3,312+dy*.8,-84],[50+dy*.45,296,-90-row*3],[48+dy*.5,250,-91-row*3],[40+dy*.5,160,-91-row*3],
      [20+dy*.4,110,-89-row*2],[-8+dy*.4,80,-72+row*3],[-30,64+dy*.9,-30-row*3.25],
      ps([12,end[1],end[2]]),ps(end)],1.16,90);
  }
  // EPS: sale por el pasacables de arriba a la izquierda, baja pegado a la trasera por detrás de la
  // bandeja y cruza bajo ella hasta la fuente.
  box(loom,...hw([-104.5,283.5,-26.4]),16.4,9,6.6,abs,.6);
  for(let i=0;i<8;i++){
    const c=i%4,row=Math.floor(i/4),x=-110.8+c*4.2+HX,zz=-84-c*2.4;
    lead([[x,412.4+row*4.2,-55.3],[x,413+row*4,-48],[x,424+row*3,-47],[x,436+row*3.4,-58],
      [x,437+row*3.4,-72],[x+1,436+row*3.4,-82],[x-4,425,zz-row*2],[-165+c*2,380,zz-row*2],
      [-168+c*2,200,zz-row*2],[-160+c*2,125,zz-row*2],[-120,100+row*3,-80-c*.6],[-60,95+row*3,-80-c*.6],
      [-38,90,-68],ps([12,151+row*3.3,-72-c*3.3]),ps([6,151+row*3.3,-72-c*3.3])],1.18,90);
  }
  const psu=part('psu','Xilence Performance X+ · 750 W (carcasa aproximada)');
  // Va en el sótano con el ventilador hacia el piso: se modela de pie, como en el EBOX, y se acuesta.
  const psuB=group(psu,...psuOrigin);psuB.rotation.x=-Math.PI/2;
  const loomPsu=group(loom,...psuOrigin);loomPsu.rotation.x=-Math.PI/2;
  const rearLocal=PSU_ALPHARD.trasera-psuOrigin[0],psuMid=(rearLocal+3)/2;
  const psuCase=material('Xilence · carcasa negra microtexturada',0x1b1c20,.11,.72,{envMapIntensity:.47});
  const iecPolymer=material('Entrada IEC · polímero negro mate',0x141517,0,.87,{envMapIntensity:.27});
  const bodyLength=PSU_ALPHARD.fondo-16;
  box(psuB,3-bodyLength/2,99,-82.5,bodyLength,150,69.2,psuCase,2.1);
  // Cable exits on the inner face of the approximate PSU housing.
  // Fully modular panel: two PCIe leads, the 24-pin, the EPS and three SATA leads plugged in;
  // the rest of the sockets stay empty, with their pin cavities showing.
  for(const [y,z,h,w,used] of [[79,-83,8.4,16,1],[89,-83,8.4,16,1],[99,-83,8.4,16,0],[109,-83,8.4,16,0],
    [119,-98,9,33,1],[152.5,-77,9,17,1],[101,-104,7,13,1],[152.5,-58,7,13,1],[165,-100,7,13,1],[137,-62,7,13,0]]){
    box(psuB,3.3,y,z,1.8,h+2.2,w+2.2,abs,.6);
    if(used){box(loomPsu,5.4,y,z,4,h,w,rubber,.65);box(loomPsu,7.5,y,z,.5,h*.55,w*.8,rubber,.2);continue;}
    box(psuB,4.24,y,z,.1,h,w,cavity);
    const cols=Math.round(w/4.2);
    for(let c=0;c<cols;c++)for(const s of [-1,1])box(psuB,4.32,y+s*h*.24,z+(c-(cols-1)/2)*4.2,.08,2.6,2.6,abs,.3);
  }
  for(const [y,z,w,str] of [[84,-100,15,'PCI-E · CPU'],[127,-98,7,'MB'],[160,-77,7,'CPU'],[171.5,-100,10,'SATA'],[94,-104,10,'SATA'],[145.8,-58,10,'SATA']])
    label(psuB,4.3,y,z,w,2.4,str,'#8f9598',600).rotation.y=Math.PI/2;
  box(psuB,rearLocal+8,99,-48.75,16,148.4,1.8,psuCase,.6);
  for(const y of [25,173])box(psuB,rearLocal+8,y,-82.4,16,1.8,67.6,psuCase,.65);
  for(const x of [rearLocal+1,2])box(psuB,x,99,-124.1,2,149,15.4,psuCase,.6);
  for(const y of [25,173])box(psuB,psuMid,y,-124.1,PSU_ALPHARD.fondo,2,15.4,psuCase,.6);
  const powerFace=group(psuB,psuMid,99,-131.5,'back');
  const fanFace=new T.Shape();octagon(PSU_ALPHARD.fondo,149,2).forEach(([u,v],i)=>i?fanFace.lineTo(u,v):fanFace.moveTo(u,v));fanFace.closePath();
  const airIn=new T.Path();airIn.absarc(0,0,56.5,0,tau,true);fanFace.holes.push(airIn);
  mesh(powerFace,new T.ExtrudeGeometry(fanFace,{depth:1.0,bevelEnabled:false,curveSegments:48}),psuCase);
  cyl(powerFace,0,0,-14.1,59.8,.65,dark,'z',72);
  const psuRotor=group(powerFace,0,0,-7);psuRotor.name='Rotor';psuRotor.userData.giro=.6;blades(psuRotor,53.4,9,'gpu',.17);
  for(let k=1;k<9;k++)ring(powerFace,0,0,1.25,k*6.65,.8,psuCase);
  for(let k=0;k<4;k++){const a=Math.PI*(.25+.5*k);rod(powerFace,[0,0,1.35],[Math.cos(a)*55,Math.sin(a)*55,1.35],.9,psuCase,8);}
  badge(powerFace,0,0,1.55,13,'XILENCE');
  for(const x of [-62,62])for(const y of [-61,61])screw(powerFace,x,y,1.0,2,blackFastener);
  // Rear face seen through the case: honeycomb vent, IEC C14 inlet and rocker switch.
  // Local x runs vertically and local y crosses the case width.
  const powerBack=group(psuB,rearLocal,99,-90.2,'rear');
  const inletShape=[[-6.6,-11.6],[6.6,-11.6],[6.6,8.6],[3.8,11.5],[-3.8,11.5],[-6.6,8.6]];
  const psuRear=material('Xilence · panel trasero negro mate',0x151618,.08,.73,{envMapIntensity:.44});
  sheet(powerBack,rrect(-40.9,-74,41.8,74,1.1),[rrect(-32,-16,32,62,.6),rrect(-9.8,-47.5,9.8,-20.5,.9)],-.8,.8,psuRear);
  const psuVentMetal=material('Xilence · rejilla negra microtexturada',0x1a1c1e,.13,.72,{side:T.DoubleSide,envMapIntensity:.37});
  const psuInternalFins=material('Xilence · aletas tras la rejilla',0x292b2d,.26,.62,{envMapIntensity:.27});
  punchedPanel(powerBack,0,23,.08,65,79,4.0,true,psuVentMetal);
  for(let i=0;i<11;i++)box(powerBack,-25+i*5.0,23,-11.8,.86,58,6.6,psuInternalFins,.20);
  // El retorno de chapa en la base oculta el brillo del piso entre las últimas perforaciones.
  box(powerBack,-31.8,23,-15.9,8.6,77.5,1.3,psuRear,.23);
  box(powerBack,-35.65,23,-9.2,1.0,77.5,14.5,psuCase,.19);
  sheet(powerBack,rrect(-9.7,-47.5,9.7,-20.5,1.1),[shifted(inletShape,0,-34)],-7.5,8.22,iecPolymer);
  poly(powerBack,inletShape,0,-34,-7.7,.24,cavity);
  for(const [x,y] of [[3.1,0],[-2.6,-6.9],[-2.6,6.9]])box(powerBack,x,y-34,-4.45,3.5,1.35,5.25,nickel,.20);
  box(powerBack,0,-57,.4,9.4,13.4,.8,abs,.8);
  const rocker=box(powerBack,0,-57,1.2,6.8,11.2,1.2,rubber,.6);rocker.rotation.x=.14;
  box(powerBack,0,-53.6,1.92,.7,2.4,.05,material('Serigrafía · blanco',0xe8e8e2,0,.5));
  // ── Discos ─────────────────────────────────────────────────────────────────────────────────────
  // Etiquetas pintadas en canvas para los tres discos montados en el compartimento inferior.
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
  // El eje largo cruza el sótano. La tapa queda arriba y el extremo SATA hacia el panel de servicio.
  const drive=part('wd','Western Digital Blue · HDD SATA 3,5″ · 1 TB');
  const hdd=group(drive,...wdMount,'up');hdd.rotateZ(-Math.PI/2);
  const cast=material('WD Blue · base de aluminio fundido',0x2a2d31,.38,.56);
  const stainless=material('WD Blue · tapa de acero satinado',0xb2bac0,.82,.51,{envMapIntensity:.34});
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
  },-Math.PI/2,{roughness:.64,envMapIntensity:.39});
  for(const s of [-1,1])for(const x of [45,3.4,-56.6]){
    cyl(hdd,x,s*50.81,-6.7,2.25,.06,tin,'y',24);
    cyl(hdd,x,s*50.84,-6.7,1.75,.08,cavity,'y',20);
  }
  for(const [x,z] of wdBolts){
    sheet(hdd,circle(z,x,3.45,24),[circle(z,x,1.64,20)],-13.1,.38,cast);
    cyl(hdd,z,x,-13.085,1.65,.02,cavity,'z',20);
  }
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
  // Crucial MX100: carcasa de aluminio microgranallado con reborde y cuatro tornillos, etiqueta azul con
  // vetas claras y franja blanca. Crucial BX500: plástico negro mate, "BX" en relieve y etiqueta cian.
  const mxAlu=material('Crucial MX100 · aluminio microgranallado',0xb7bdc1,.76,.56,{envMapIntensity:.52});
  const bxShell=material('Crucial BX500 · plástico negro mate',0x1d1f22,.02,.62);
  // Se modelan de pie, como iban en el EBOX, y se llevan a la jaula del sótano: el MX100 acostado bajo el
  // WD Blue con la etiqueta arriba y el BX500 colgado bajo la cubierta, con la etiqueta hacia abajo.
  function placed(parent,[x,y,z],[ex,ey,ez],[ox,oy,oz]){
    const outer=group(parent,x,y,z);outer.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(...ex),V(...ey),V(...ez)));
    return group(outer,-ox,-oy,-oz);
  }
  for(const [id,name,y,partNo,at,basis] of [['bx','BX500 · 960 GB',238,'CT960BX500SSD1',bxMount,[[0,0,1],[1,0,0],[0,1,0]]],
    ['mx','MX100 · 256 GB',237,'CT256MX100SSD1',mxMount,[[0,0,-1],[1,0,0],[0,-1,0]]]]){
    const bx=id==='bx',dx=bx?-109:-35,zz=-110,b=bx?2.4:1.0;
    const g=placed(part(id,'Crucial '+name),at,basis,[dx,y,zz]);
    box(g,dx,y,zz,69.85,100,7,bx?bxShell:mxAlu,b);
    for(const [u,v] of ssdBolts){
      const x=dx+(bx?v:-v);
      sheet(g,circle(x,y+u,2.65,22),[circle(x,y+u,1.54,18)],zz+3.49,.10,bx?bxShell:mxAlu);
      cyl(g,x,y+u,zz+3.55,1.54,.03,cavity,'z',18);
    }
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
      a.font='600 30px Arial';a.fillText((bx?'BX500 960GB':'MX100 256GB')+' SSD',36,120);
      a.font='400 24px Arial';a.fillText(partNo,36,160);
      barcode(a,36,182,330,64);fineLines(a,36,270,360,6,16);
      barcode(a,W-360,40,320,56);fineLines(a,W-360,120,320,5,16);
      a.strokeStyle='#16202c';a.lineWidth=3;roundedPath(a,W-360,250,320,220,10);a.stroke();fineLines(a,W-340,276,280,9,22);
    });
  }
  const sataPvc=material('SATA · cinta de PVC',0x202222,.02,.59);
  // SATA de datos: de cada disco, por detrás de la jaula, sube por detrás de la bandeja, entra por el
  // pasacables bajo la placa y llega desde abajo a SATA 1, 2 o 3 (borde inferior derecho de la placa).
  function sataData(points,index){
    const x=26.4+index*16.1+HX,g=-16+index*8;
    const path=new T.CatmullRomCurve3(points.concat([[g,150,-90],[g,160,-86],[g+2,165,-78],[g+4,168,-68],
      [x,176,-56],[x,182,-50.5],[x,186.5,-54]]).map(p=>V(...p)),false,'centripetal');
    // Parallel transport avoids the abrupt half-turns of a flat ribbon tied to a world axis.
    const steps=80,frames=path.computeFrenetFrames(steps,false),verts=[],idx=[];
    const section=rrect(-2.22,-.78,2.22,.78,.4,2),n=section.length;
    // Align the broad side with the port at the end of the run.
    const phi=Math.atan2(frames.binormals[steps].x,frames.normals[steps].x);
    const co=Math.cos(phi),si=Math.sin(phi);
    for(let i=0;i<=steps;i++){
      const p=path.getPointAt(i/steps);
      for(const [u,v] of section){
        const q=p.clone().addScaledVector(frames.normals[i],u*co-v*si).addScaledVector(frames.binormals[i],u*si+v*co);
        verts.push(q.x,q.y,q.z);
      }
      if(i<steps)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;idx.push(a,b,a+n,b,b+n,a+n);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setIndex(idx);geo.computeVertexNormals();mesh(loom,geo,sataPvc);
    box(loom,x,186.5,-55.8,11.9,5.1,8,abs,.6);box(loom,x,189.14,-56,7.4,.36,4.6,tin);
  }
  // Enchufes en el extremo trasero de cada disco: datos y, al lado, corriente.
  // BX500 bajo la cubierta, MX100 en el piso de la jaula y WD Blue en su bandeja.
  const drivePlugs=[[107.4,0,-17],[37.6,0,17]];
  drivePlugs.forEach(([y,zd,zp],i)=>{
    box(loom,-23.75,y,zd,5.7,5.2,13.5,abs,.55);
    box(loom,-23.75,y,zp,5.7,5.2,17.4,abs,.55);
    sataData(i?[[-26.6,y,zd],[-31,y,zd],[-34,40,-25],[-33,42,-62],[-24,80,-86]]
      :[[-26.6,y,zd],[-29,106,zd],[-24,100,-15],[-10,100,-40],[5,100,-56],[5,104,-70],[-8,118,-86]],i);
  });
  const wdPlugZ=wdMount[2]-77.1,wdPlugY=wdMount[1]-9.3;
  const wdDataX=wdMount[0]-11.5,wdPowerX=wdMount[0]-32;
  box(loom,wdDataX,wdPlugY,wdPlugZ,11.4,6.4,7.2,abs,.6);
  box(loom,wdPowerX,wdPlugY,wdPlugZ,23.4,6.4,7.2,abs,.5);
  // El cable cruza por detrás del disco y sube por el panel de servicio.
  sataData([[wdDataX,wdPlugY,wdPlugZ-3.6],[13,wdPlugY+1.7,-85],[17,wdPlugY+12.7,-92],[18,103,-94],[15,125,-93],[7,137,-91]],2);
  // ── Flat SATA power leads ──────────────────────────────────────────────────────────────────────
  // A flat strip swept along a path. `normals` gives, per control point, which way the flat face looks;
  // the wires lie side by side across the strip, as they do in the IDC connectors.
  const sataFlat=material('SATA · cable plano de alimentación',0x1a1c1e,.03,.56);
  function ribbon(points,normals,width,thick,m,steps=70){
    const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal');
    const N=normals.map(n=>V(...n).normalize()),verts=[],idx=[];
    const section=rrect(-width/2,-thick/2,width/2,thick/2,Math.min(thick*.45,.6),2),n=section.length;
    let last=null;
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=curve.getPoint(t),tan=curve.getTangent(t);
      const f=t*(N.length-1),k=Math.min(Math.floor(f),N.length-2),hint=N[k].clone().lerp(N[k+1],f-k);
      let across=tan.clone().cross(hint);
      if(across.lengthSq()<1e-6)across=last.clone();
      across.normalize();if(last&&across.dot(last)<0)across.negate();last=across;
      const face=tan.clone().cross(across).normalize();
      for(const [u,v] of section)verts.push(p.x+across.x*u+face.x*v,p.y+across.y*u+face.y*v,p.z+across.z*u+face.z*v);
      if(i<steps)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;idx.push(a,b,a+n,b,b+n,a+n);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setIndex(idx);geo.computeVertexNormals();return mesh(loom,geo,m);
  }
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  // Tira 1: el MX100 y, al final, el WD Blue. Sube junto a los enchufes, por detrás de ellos.
  ribbon([ps([7.4,101,-104]),[-40,54.5,-2],[-33,47,8],[-27.6,37.6,17],[-36,40,12],[-37,43,-16],[-34,47,-62],
    [-27,wdPlugY-3,-88],[-13,wdPlugY-1.9,-91],[wdPowerX,wdPlugY,wdPlugZ-5.5]],
    [Z,Z,Y,X,X,X,X,Z,Z,Z],8.6,2.1,sataFlat,70);
  // Tira 2: el BX500, colgado bajo la cubierta.
  ribbon([ps([7.4,152.5,-58]),[-40,100.5,-53.5],[-33,104,-40],[-27.6,107.4,-22],[-27.6,107.4,-17]],
    [Z,Z,Y,X,X],8.6,2.1,sataFlat,40);
  // The insulation-displacement caps that clamp the strip onto each SSD plug.
  for(const [y,z] of [[37.6,17],[107.4,-17]])box(loom,-28.9,y,z,2.2,9.8,18,abs,.5);
  box(loom,wdPowerX,wdPlugY,wdPlugZ-4.05,19.5,9.5,2.2,abs,.5);
  // ── Fan hub ────────────────────────────────────────────────────────────────────────────────────
  // Hub PWM + ARGB alimentado por SATA, pegado detrás de la bandeja. Toma PWM de CHA_FAN2 y ARGB de
  // ADD_GEN2 y los reparte a los ocho ventiladores del gabinete.
  const hubBody=material('Hub PWM/ARGB · ABS negro',0x1b1d20,.1,.42);
  const housing=material('Conector de ventilador · nylon negro',0x131417,.05,.5);
  const HUB=[20,200,-88];
  box(loom,...HUB,36,28,7,hubBody,1.2);
  box(loom,HUB[0],HUB[1],HUB[2]-3.55,31,23,.5,rubber,.2);
  const hubPrint=label(loom,HUB[0],HUB[1],HUB[2]-3.9,30,4.2,'PWM · ARGB HUB','#9aa1a4',600);hubPrint.rotation.y=Math.PI;
  // Toma SATA del hub, en su borde inferior; la tira 3 sube directo desde la fuente.
  box(loom,14,184.5,-88,17.4,5.2,5.7,abs,.5);
  ribbon([ps([7.4,165,-100]),[-40,58.5,-66],[-38,72,-82],[-8,105,-93],[12,140,-93],[14,172,-92],[14,178,-89],[14,182,-88]],
    [Z,Z,X,Z,Z,Z,Y,Y],8.6,2.1,sataFlat,70);
  // ── Thin leads: fans, front panel ──────────────────────────────────────────────────────────────
  const fanWire=material('Cable de ventilador PWM · PVC negro',0x17191c,.04,.55);
  const argbWire=material('Cable ARGB · PVC negro mate',0x1f2125,.03,.64);
  // Several cables sharing a run. A frame is carried along the control points (parallel transport), so
  // each cable keeps its place across the bundle; each one then leaves for its own connector (`tail`).
  function bundle(points,cables,hint=Z){
    const P=points.map(p=>V(...p)),T0=[],S=[],U=[];
    P.forEach((p,i)=>T0.push(P[Math.min(i+1,P.length-1)].clone().sub(P[Math.max(i-1,0)]).normalize()));
    let side=T0[0].clone().cross(V(...hint));
    if(side.lengthSq()<1e-6)side=T0[0].clone().cross(V(1,0,0));
    side.normalize();
    T0.forEach((t,i)=>{side=side.clone().sub(t.clone().multiplyScalar(t.dot(side))).normalize();S.push(side);U.push(t.clone().cross(side));});
    for(const {off=[0,0],r,m,tail=[],steps} of cables){
      const path=P.map((p,i)=>[p.x+S[i].x*off[0]+U[i].x*off[1],p.y+S[i].y*off[0]+U[i].y*off[1],p.z+S[i].z*off[0]+U[i].z*off[1]]);
      tube(loom,path.concat(tail),r,m,steps||Math.round(path.length*7+tail.length*5),6);
    }
  }
  // Puertos del hub en su cara expuesta: fila PWM arriba (y 206) y ARGB abajo (y 194), puerto k en x.
  // Los cables bajan por un canal junto al borde delantero de la bandeja, cada uno en su carril (x) y
  // doblando hacia su puerto a su propia altura (y): los de puertos más a la izquierda doblan más arriba,
  // así ninguno cruza a otro.
  const portX=k=>5.65+k*4.1,laneX=k=>60+k*1.7,laneY=k=>240-k*1.8;
  function fanPair(points,k,abajo=false,hint=X){
    const x=portX(k),lx=laneX(k),ly=laneY(k);
    box(loom,x,206,-93.5,3.2,10.4,4,housing,.3);box(loom,x,194,-93.5,3.2,7.9,4,housing,.3);
    bundle(points.concat([...(abajo?[]:[[lx,ly+12,-101]]),[lx-3,ly,-101],[x+5,ly,-101],[x,ly-5,-101],[x,214,-101]]),[
      {off:[1.05,0],r:.62,m:fanWire,tail:[[x,209,-100.2],[x,206,-98],[x,206,-95.6]]},
      {off:[-1.05,0],r:.58,m:argbWire,tail:[[x,191,-100.2],[x,194,-98],[x,194,-95.6]]}],hint);
  }
  // Techo y trasero: de la esquina del marco, por encima del borde de la bandeja; corren a lo largo del
  // techo, por detrás, y bajan por el canal.
  const top=(k,pts)=>fanPair(pts.concat([[laneX(k),452-k*1.4,-101],[laneX(k)+1,420,-101]]),k);
  top(0,[[-164.5,458,-43],[-166,456,-60],[-160,462,-82],[-150,458,-97],[-100,455,-101]]);
  top(1,[[-190,412,-17],[-193,430,-22],[-188,437,-42],[-176,438,-62],[-174,437,-76],[-171,436,-90],[-150,452,-100],[-100,453.6,-101]]);
  top(2,[[-44,458,-43],[-44,457,-62],[-42,462,-82],[-40,456,-97],[0,452.2,-101]]);
  top(3,[[76.5,458,-43],[74,457,-62],[70,462,-82]]);
  // Laterales: la esquina trasera de arriba del marco queda frente al hueco del soporte; entran al canal.
  fanPair([[89,407,-70],[86,405,-82],[78,400,-97],[laneX(4)+1,392,-101]],4);
  fanPair([[89,285,-70],[86,283,-82],[78,278,-97],[laneX(5)+1,268,-101]],5);
  // Sale por el manguito del marco, se sujeta al piso y vuelve al canal del hub por el borde de la cubierta.
  const floorPort=7;
  fanPair([floorLead,[88,29.6,-53],[88,27.2,-63],[89,27.25,-70],[93,27.4,-80],
    [96,34,-88],[96,68,-89],[96,99.6,-89],[95,115,-92],[88,142,-99],
    [laneX(floorPort),laneY(floorPort)-30,-101],[laneX(floorPort),laneY(floorPort)-8,-101]],floorPort,true);
  const floorClip=group(loom,89,24,-70);
  sheet(floorClip,rrect(-3.5,0,3.5,5.8,1.1),[rrect(-2.35,1.5,2.35,4.82,.85)],-1.65,3.3,housing);
  box(loom,89,24.43,-70,11,.86,6.6,housing,.36);
  const deckClip=group(loom,96,99.6,-89,'up');
  sheet(deckClip,rrect(-3.5,-2.9,3.5,3.25,1.08),[rrect(-2.35,-1.8,2.35,1.8,.85)],-.9,1.8,housing);
  box(loom,96,99.45,-81,6.2,1.24,12.7,fold,.33);
  box(loom,96,105.8,-75,6.2,13.1,1.24,fold,.38);
  // El de la cubierta usa el puerto libre: desde la esquina trasera del marco cruza la bandeja por el
  // pasacables de abajo a la izquierda, corre por detrás bajo el hub y sube por su carril.
  const deckPort=6;
  fanPair([[-158,121,-44],[-150,126,-60],[-136,140,-72],[-130,146,-80],[-124,152,-92],[-100,174,-100],
    [-40,177,-101],[40,181,-101],[laneX(deckPort),laneY(deckPort)-30,-101],[laneX(deckPort),laneY(deckPort)-8,-101]],deckPort,true);
  // Board-side plugs. Header positions are in EBOX board coordinates (the board sat 9 mm higher there).
  const onBoard=y=>y+9;
  function boardPlug(x,y,count,rows){box(loom,x+HX,onBoard(y)+HY,-32+HZ,count*2.54+.7,rows===2?5.7:3.5,6.8,housing,.35);}
  // Del hub a la placa: PWM a CHA_FAN2 y ARGB a ADD_GEN2, por el pasacables de abajo a la izquierda.
  boardPlug(-58,48,4,1);boardPlug(-71,48,4,1);
  for(const y of [196,204])box(loom,.5,y,-88,4,3.2,5,housing,.3);
  bundle([[-1.5,200,-91],[-10,190,-95],[-40,190,-97],[-100,186,-97],[-122,172,-96],[-126,158,-92],[-125,146,-84],[-124,146,-74],[-116,160,-73],[-110,168,-75]],[
    {off:[0,1],r:.62,m:fanWire,tail:[[-108.8,178,-70],[-108.8,183,-59],[-108.8,186.5,-57.5],[-108.8,188,-60]]},
    {off:[0,-1],r:.58,m:argbWire,tail:[[-116,176,-72],[-121.8,178,-70],[-121.8,183,-59],[-121.8,186.5,-57.5],[-121.8,188,-60]]}],X);
  // Cuatro hilos desde el manguito del GameMax al conector CPU_FAN.
  boardPlug(19.5,263,4,1);
  bundle([[4,251,5],[3,255,1],[6,262,-8],[14,268.5,-20],[19.5,271.5,-25],[19.5,272,-29]].map(hw),
    [-.96,-.32,.32,.96].map(offset=>({off:[offset,0],r:.30,m:fanWire})),X);
  // Cables de la botonera y los puertos superiores.
  // USB 3.0: grueso y rígido; baja por detrás de la bandeja y entra por el pasacables de abajo a la derecha.
  box(loom,...hw([81,onBoard(140),-26.4]),8.2,20.4,7.6,housing,.5);
  box(loom,...hw([81,onBoard(140)+11,-24.6]),5,1.6,3,housing,.3);
  tube(loom,[[136,482,-86],[128,476,-90],[96,470,-93],[66,446,-95],[58,380,-95],[54,296,-94],[52,268,-90],[49,254,-82],
    [44,249,-72],hw([93,148,-21]),hw([86,149,-18.5]),hw([81,149,-21])],2.3,sleeve,90,10);
  // Audio HD, USB 2.0 y los pares del botón y los LED: bajan por detrás de la bandeja, entran por el
  // pasacables bajo la placa y siguen por su borde inferior.
  boardPlug(-142,48,5,2);boardPlug(-43,48,5,2);
  const fpX=[-14,-6.5],fpY=[onBoard(48)+1.27+HY,onBoard(48)-1.27+HY];
  for(const px of fpX)for(const py of fpY)box(loom,px+HX,py,-32+HZ,5.3,2.45,6.8,housing,.3);
  const frontWire=material('Cables del panel frontal · PVC negro',0x1b1d20,.04,.58);
  bundle([[20,482,-84],[24,474,-96],[-24,446,-100],[-34,400,-100],[-34,230,-100],[-30,190,-100],[-20,174,-99],[-4,168,-95],[-6,164,-84],[-12,166,-74],
    [-30,174,-72.5],[-48.8,177.5,-72.5]],[
    {off:[0,2.2],r:1.4,m:frontWire,tail:[[-10,47.8,-39.5],[-60,48,-39.5],[-120,48,-39.5],[-138,48.2,-38],[-142,50,-33],[-142,53,-26.5],[-142,56,-25.5],[-142,57,-28]].map(hw)},
    {off:[0,-1.2],r:1.6,m:frontWire,tail:[[-10,45,-38.5],[-38,45,-38.5],[-43,47,-35],[-43,51.5,-26.5],[-43,55.5,-25],[-43,57,-28]].map(hw)},
    ...fpX.flatMap((px,i)=>fpY.map((py,j)=>({off:[1.8+i*1.1,(j-.5)*1.1],r:.5,m:frontWire,
      tail:[hw([-2,47.5,-34]),[px+HX,py-8,-63],[px+HX,py-5,-58.5],[px+HX,py-1,-57.2],[px+HX,py,-60]]})))],X);
  // Velcro: el 24 pines y el EPS detrás de la bandeja.
  const velcro=material('Velcro negro',0x1d1f21,.0,.92);
  for(const [x,y,z,w] of [[49,230,-92.5,18],[-164,300,-88,9],[66,330,-101,14]]){
    const s=group(loom,x,y,z,'up');
    sheet(s,rrect(-w/2-1,-6.4,w/2+1,6.4,1.4),[rrect(-w/2,-5.5,w/2,5.5,.9)],-2,4,velcro);
  }
  // Everyday cables at the back: IEC power cord, DisplayPort to the LG monitor, USB keyboard and mouse.
  const cables=part('cablesTraseros','Cables traseros · corriente, monitor, teclado y mouse');
  const pvc=material('Cable · PVC negro',0x141619,.05,.6);
  function plug(x,y,z,len,h,w,relief,cable,r,finish=abs,shoulder=2.4) {
    box(cables,x-len/2,y,z,len,h,w,finish,Math.min(shoulder,h/3,w/3));
    cyl(cables,x-len-relief/2,y,z,Math.min(h,w)*.32,relief,finish,'x',20,r*1.15);
    for(let i=1;i<=4;i++){const t=i/5,rib=r*1.15+(1-t)*(Math.min(h,w)*.32-r*1.15);
      cyl(cables,x-len-relief*t,y,z,rib+.34,relief*.085,rubber,'x',20);}
    tube(cables,[[x-len-relief+.5,y,z],...cable],r,pvc,90,10);
  }
  // La toma de la fuente quedó girada con ella: el enchufe va de costado.
  plug(-212.05,68.3,34,35,18.8,27.7,13,[[-270,65,35.6],[-280,46,38],[-286,18,40],[-297,4,42],[-330,3.6,46],[-385,3.6,42],[-445,3.6,34]],3.6,iecPolymer,4.1);
  const dpX=gpu.position.x+bracket.position.x-.56,dpY=gpu.position.y+gpuVideoY,dpZ=gpu.position.z+outputs[0][0];
  plug(dpX-.62,dpY,dpZ,26.5,9.7,20.2,10,[[-261,231,-52],[-270,212,-49],[-277,150,-44],[-283,60,-38],[-290,14,-32],[-303,3,-24],[-350,2.8,-6],[-430,2.8,14]],2.8,powerNylon);
  const dpHead=group(cables,dpX,dpY,dpZ,'rear');
  const dpNose=shifted(dp,0,0,.86,.78);
  sheet(dpHead,dpNose,[shifted(dp,0,0,.77,.58)],-3.6,4.24,ioWall);
  const release=box(cables,dpX-6.25,dpY+4.73,dpZ,8.7,1.05,10.75,powerLatch,.62);
  release.rotation.z=-.05;
  for(let i=0;i<3;i++)box(cables,dpX-8+i*1.6,dpY+5.23,dpZ,.58,.29,8.05,powerNylon,.11);
  for(const z of [-66.4,-59.2])box(cables,-214,291.15,z,4,12.6,5.4,ioRim,.3);
  plug(-216,291.15,-66.4,24,15.5,6.8,9,[[-259,281,-68],[-267,240,-72],[-273,150,-78],[-279,40,-84],[-285,10,-88],[-298,2,-90],[-349,1.9,-100],[-419,1.9,-104]],1.9);
  plug(-216,291.15,-59.2,24,15.5,6.8,9,[[-259,279,-58],[-268,236,-56],[-275,140,-52],[-281,40,-48],[-287,10,-44],[-301,1.8,-40],[-359,1.6,-36],[-429,1.6,-42]],1.6);
  // Batch each material within each physical component. Preserve component hierarchy for CAD/DCC editors.
  // Rotors (userData.giro) are batched on their own and kept as child nodes, so they can spin about their local Z.
  const spinners=[];
  function consolidate(node) {
    node.updateMatrixWorld(true);
    // Las franjas y los cantos del vidrio siguen visibles, sin proyectar bandas duras en el estudio.
    const glassPanel=node===sideGlass||node===frontGlass;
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
        if(mat.map||mat.roughnessMap||mat.normalMap||mat.bumpMap)b.uv.push(uv.getX(i),uv.getY(i));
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
      geo.setIndex(b.indices);geo.computeBoundingSphere();geo.computeBoundingBox();const ob=mesh(node,geo,b.mat);
      ob.name=b.mat.name;ob.renderOrder=b.mat===glass?3:0;
      ob.castShadow=!glassPanel&&!b.mat.transparent;ob.receiveShadow=!b.mat.transparent;
      if(b.mat.userData.barridoAspas)ob.visible=false;
    }
    for(const [r,m] of rotors){m.decompose(r.position,r.quaternion,r.scale);node.add(r);spinners.push(r);}
  }
  root.updateMatrixWorld(true);
  const glow=litFans.map(({f,mats,tipo,aspas,barrido})=>({tipo,mats,aspas,barrido,centro:f.getWorldPosition(V(0,0,0)),normal:f.getWorldDirection(V(0,0,0))}));
  Object.values(pieces).forEach(consolidate);
  root.userData={modelo:'Xigmatek Alphard E-ATX',unidadDeDiseno:'mm',dimensionesNominales:'425 × 212 × 490 mm',detalle:'Reconstrucción visual de referencia. Portadiscos basado en el manual del Alphard; pletinas del BX500, ventilador del piso y cableado aproximados.'};
  return {root,pieces,rgb:{ventiladores:glow,aspas:frost,rotores:spinners,logotipoGpu:gpuLogo}};
}

