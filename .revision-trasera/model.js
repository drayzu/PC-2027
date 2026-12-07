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
  const green = material('GameMax · LED verde',0x77e843,.05,.28,{emissive:0x56e721,emissiveIntensity:1.0});
  const frost = material('Aspas opalinas ARGB',0xf6f8ff,.08,.42,{vertexColors:true, emissive:0x342d43,emissiveIntensity:.19, side:T.DoubleSide});
  const blackBlade = material('Rotor · polímero negro',0x373c41,.22,.31,{side:T.DoubleSide});
  const gammaBlade = material('GameMax · aspas ahumadas',0x303333,.055,.43,{side:T.DoubleSide});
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
        const chord=style==='gamma'?.79-.13*t:.68-.18*t;
        const ang=k*tau/count+t*(.55+.16*t)+(u-.45)*chord+.065*Math.sin(u*Math.PI)*t*t+phase;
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
  // The mounting flanges are square. Between them the moulding follows the round air duct.
  function fanHousing(f,size,r,d,style){
    const holeAt=(x,y,radius,segments)=>Array.from({length:segments},(_,i)=>{
      const a=i*tau/segments;return [x+radius*Math.cos(a),y+radius*Math.sin(a)];
    });
    const holes=[holeAt(0,0,r+.55,96)],corner=size*.4375;
    for(const sx of [-1,1])for(const sy of [-1,1])holes.push(holeAt(sx*corner,sy*corner,2.28,20));
    const outline=octagon(size-.8,size-.8,style==='argb'?5.8:7.5);
    for(const z of [-d,d-2.1])sheet(f,outline,holes,z,2.1,abs);
    const profile=[[r+2.9,-d+1.8],[r+3.15,-d+2.7],[r+2.15,-d+5.4],
      [r+2.15,d-5.4],[r+3.15,d-2.7],[r+2.9,d-1.8],[r+.58,d-1.8],
      [r-.12,d-3.5],[r-.28,d-5.2],[r-.28,-d+5.2],[r-.12,-d+3.5],
      [r+.58,-d+1.8],[r+2.9,-d+1.8]];
    const barrel=mesh(f,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),96),abs);
    barrel.rotation.x=Math.PI/2;
    const cross=[[-.48,-1.6],[.48,-1.6],[.48,-.48],[1.6,-.48],[1.6,.48],[.48,.48],
      [.48,1.6],[-.48,1.6],[-.48,.48],[-1.6,.48],[-1.6,-.48],[-.48,-.48]];
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const p=group(f,sx*corner,sy*corner,0);
      sheet(p,holeAt(0,0,4.15,28),[holeAt(0,0,2.28,20)],-d+2.1,2*d-4.2,abs);
      // A pair of thin gussets ties each screw sleeve to the duct.
      for(const side of [-1,1]){
        const rib=group(p,-sx*6.0+side*1.75,-sy*6.0-side*sx*sy*1.75,0);
        rib.rotation.z=sx*sy*Math.PI/4;
        box(rib,0,0,0,15.4,1.15,2*d-4.6,abs,.32);
      }
      const pad=rrect(-5.25,-5.25,5.25,5.25,2.3);
      sheet(p,pad,[holeAt(0,0,3.45,28)],d-.03,.66,rubber);
      cyl(p,0,0,d+.02,2.95,.22,cavity,'z',28);
      sheet(p,holeAt(0,0,2.91,28),[cross],d+.12,.38,knurl);
    }
    // A shallow swept web behind the rotor supports the motor without crossing the blade plane.
    cyl(f,0,0,-d+2.3,17.2,2.5,dark,'z',48);
    cyl(f,0,0,-d+5.8,8.6,6.0,dark,'z',28);
    for(let k=0;k<4;k++){
      const web=group(f,0,0,0);web.rotation.z=tau*k/4+.48;
      polygon(web,[[13,-5],[22,-4],[37,-.4],[52,4.0],[r+1,4.1],[r+1,7.6],
        [50,7.4],[36,3.4],[22,.65],[13,1.2]],-d+1.85,1.64,abs);
      if(k===0)for(const dy of [0,1.1])tube(web,[[13,-2.5+dy,-d+3.7],[24,-1.5+dy,-d+3.7],
        [39,1.6+dy,-d+3.7],[53,5.1+dy,-d+3.7],[r+.2,5.3+dy,-d+3.7]],.42,rubber,17,6);
    }
  }
  function fan(g,x,y,z,size,thickness,face,style,phase=0) {
    const f=group(g,x,y,z,face),r=size*.465,d=thickness/2;
    if(style==='gamma'){
      // Round intake lip and four independent clip ears, as seen on the reference fan.
      const profile=[[r+2.6,-d],[r+3.15,-d+.8],[r+3.15,d-1.15],[r+2.6,d],
        [r+.85,d],[r-.12,d-1.4],[r-.12,-d+1.3],[r+.5,-d],[r+2.6,-d]];
      const duct=mesh(f,new T.LatheGeometry(profile.map(([radius,z])=>new T.Vector2(radius,z)),96),abs);
      duct.rotation.x=Math.PI/2;
      for(let k=0;k<4;k++){
        const ear=group(f,0,0,0);ear.rotation.z=(k+.5)*Math.PI/2;
        const anchor=size*.4375*Math.SQRT2;
        const bore=rrect(anchor-2.1,-2.1,anchor+2.1,2.1,2.02,6);
        const lug=[[r+1,-10],[r+7,-8.4],[anchor+3,-6.7],[anchor+6,-3.4],
          [anchor+6,3.4],[anchor+3,6.7],[r+7,8.4],[r+1,10]];
        for(const z of [-d,d-3.5])sheet(ear,lug,[bore],z,3.5,abs);
        for(const side of [-1,1])polygon(ear,[[r+2,side*7],[anchor+1,side*5.7],
          [anchor+1,side*4.0],[r+2,side*5.2]],-d+3.5,thickness-7,abs);
        polygon(ear,[[13,-4.5],[28,-3.3],[43,.2],[r+1,3.1],[r+1,6.5],
          [42,3.5],[28,.8],[13,1.2]],-d+2,1.65,dark);
        const led=mesh(f,new T.TorusGeometry(r+1.5,1.06,10,32,Math.PI/2-.074),green,0,0,d-.43);
        led.rotation.z=ear.rotation.z+.037;
      }
      cyl(f,0,0,-d+3,16.8,4.4,dark,'z',48);
    }else fanHousing(f,size,r,d,style);
    // CYCOM ARGB keeps its seven-blade rotor and badge but gets the opal blades and the diffuser ring.
    const lit=style==='argb'||style==='cycomArgb';
    const rot=group(f,0,0,1.3);rot.name='Rotor';rot.userData.giro=style==='gamma'?1.25:style==='argb'?1:.9;blades(rot,r-1.75,style==='gamma'?9:style==='argb'?9:7,lit?'argb':style,phase);
    cyl(rot,0,0,.1,r*.318,d*.95,abs,'z',48,r*.342);
    if(style==='gamma'){
      const face=[[17.7,5.9],[17.7,7.6],[17.3,8.35],[15.7,8.7],[0,8.82]];
      mesh(rot,new T.LatheGeometry(face.map(([rad,z])=>new T.Vector2(rad,z)),72),abs).rotation.x=Math.PI/2;
      litFans.push({f,mats:[green],tipo:'gamma'});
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
  grille(floorFrame,0,-51,1.5,306,128,3.2);
  // A single stamped mounting plate behind each bank. Fan faces seat on the sheet,
  // while every blade, rubber pad and diffuser stays on the compartment side.
  const fanColumns=[-65,57], sideCenters=[95,217];
  // A quiet, fine-grained powder coat breaks up the broad reflection on the punched shelves.
  const powderNoise=texture(128,128,(ctx,w,h)=>{
    const p=ctx.createImageData(w,h);
    let state=47;
    for(let i=0;i<p.data.length;i+=4){
      state=(1664525*state+1013904223)>>>0;
      const grey=210+(state>>>27);p.data.set([grey,grey,grey,255],i);
    }
    ctx.putImageData(p,0,0);
  });
  powderNoise.colorSpace=T.NoColorSpace;powderNoise.wrapS=powderNoise.wrapT=T.RepeatWrapping;powderNoise.repeat.set(.065,.065);
  const deckFinish=material('Bandejas · pintura en polvo negra',0x1c2022,.06,.87,{roughnessMap:powderNoise});
  function fanDeck(parent,outline,centers,base,vents){
    const cut=vents.slice();
    for(const [x,y] of centers){
      cut.push(Array.from({length:96},(_,i)=>[x+56.8*Math.cos(i*tau/96),y+56.8*Math.sin(i*tau/96)]));
      for(const sx of [-52.5,52.5])for(const sy of [-52.5,52.5]){
        const u=x+sx,v=y+sy;
        cut.push(rrect(u-2.1,v-3.1,u+2.1,v+3.1,1.9));
      }
    }
    sheet(parent,outline,cut,base,1.2,deckFinish);
  }
  const endVents=[];
  for(const x of [-147,-140,-133,125,132,139,146])for(const y of [-47,-24,0,24,47]){
    endVents.push(rrect(x-1.45,y-7.8,x+1.45,y+7.8,1.4));
  }
  const lowerDeck=group(chassis,0,21.5,51,'up');
  fanDeck(lowerDeck,rrect(-155,-63,155,64,2),fanColumns.map(x=>[x,0]),-1.2,endVents);
  const roof=group(chassis,0,315,0,'up');
  // The top filter covers the glass-side chamber. I/O sits on the solid roof strip.
  const top=group(roof,0,-30,0);trim(top,0,0,0,325,209,12,4);
  grille(top,0,0,.86,302,186,2.9);
  const upperDeck=group(chassis,0,311,51,'down');
  fanDeck(upperDeck,rrect(-155,-64,155,63,2),fanColumns.map(x=>[x,0]),-1.2,endVents);
  for(const z of [-12.8,114.1])box(chassis,0,313.1,z,310,2,1.1,steel,.22);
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
  function cablePanel(parent,outline,ports,structural=[]){
    const openings=ports.map(([x,y,w,h,r])=>rrect(x-w/2,y-h/2,x+w/2,y+h/2,r));
    sheet(parent,outline,openings.concat(structural),-1.2,1.2,steel);
    ports.forEach(([x,y,w,h,r])=>{
      const outer=rrect(x-w/2-1.5,y-h/2-1.5,x+w/2+1.5,y+h/2+1.5,r+1.5);
      const bore=rrect(x-w/2+1.3,y-h/2+1.3,x+w/2-1.3,y+h/2-1.3,r-1.3);
      sheet(parent,outer,[bore],-1.65,2.5,rubber);
    });
  }
  const boardTray=group(chassis,0,0,-46);
  cablePanel(boardTray,rrect(-157,25,27.8,309,2),
    [[-103,300,36,13,5.4],[14.5,39,22,15,5]],
    [rrect(-72,147,18,252,6)]);
  const step=group(chassis,27,0,0,'front');
  cablePanel(step,rrect(46,25,113,309,1.5),[[69,172,31,55,8],[75,76,35,38,7]]);
  const sideDeck=group(chassis,0,0,-111.5);
  const sideVents=[];
  for(const y of [287,295])for(const x of [50,72,94,116,138])sideVents.push(rrect(x-7,y-1.4,x+7,y+1.4,1.3));
  fanDeck(sideDeck,rrect(26,25,159.5,309,2),sideCenters.map(y=>[97,y]),-1.2,sideVents);
  // Return flanges follow the perimeter of the second chamber outside all six fan frames.
  for(const y of [25,307])box(chassis,0,y,-123,318,2,18,steel,.55);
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
  for(const [i,x] of fanColumns.entries()){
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
  const capFinish=material('GameMax · cubierta superior negra mate',0x242527,.04,.57);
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
  for(const sign of [-1,1]){
    const arm=[[-11,52.5,52.5],[-6.3,52.5,52.5],[-5.7,54.4,52.5],
      [-9.4,58.3,51.6],[-22,61.6,49],[-39,63,43],[-50.5,63,37],
      [-52,62.7,33],[-52,62.7,18],[-54,61.6,15.4],[-56,61.5,14.8]];
    const wire=arm.map(([x,y,z])=>[x,211+sign*y,55.5+z]);
    for(const [x,y,z] of arm.slice().reverse())wire.push([x,211+sign*y,55.5-z]);
    tube(cooler,wire,.66,nickel,100,10);
  }
  const gpu=part('gpu','Gigabyte Radeon RX 9070 GRE GAMING OC 12G');
  gpu.position.y=-20.32;
  const gpuTop=group(gpu,-15,138,34,'up');
  // The PCB stops before the opening in the backplate. Air can pass out through its fins.
  const edgeBoard=group(gpu,0,132.52,0,'up');
  polygon(edgeBoard,[[-152,-95],[53,-95],[58,-90],[58,26],[-22,26],[-24,28],[-24,33.7],[-26,35],[-100.9,35],[-100.9,29],[-103.1,29],[-103.1,35],[-111.4,35],[-113,33.6],[-113,26],[-152,26]],-.8,1.6,pcb);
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
    polygon(fin,[[-59,-11],[-56,-13],[50,-13],[58,-9],[59,8],[56,13],[44,13],[42,10],[-43,10],[-46,13],[-57,13],[-59,10]],0,.48,finMetal);
  }
  const plateOutline=[[-142,-61],[-137,-65],[17,-65],[17,-50],[20,-47],[57,-47],[60,-50],[60,-65],[130,-65],[142,-53],[142,54],[132,65],[-135,65],[-142,59]];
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
    const x=17+i*4.4;polygon(gpuTop,[[x,-44],[x+1.1,-44],[x+13,-29],[x+11.9,-29]],2.03,.08,steel);
  }
  for(const [x,v] of [[-131,-54],[-130,53],[63,-53],[63,53],[132,45],[-42,-14],[-42,30],[-83,-14],[-83,30]])screw(gpuTop,x,v,2.10,2.25);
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
  polygon(edge,[[-157,91],[-147,89.7],[120,89.7],[130,98],[121,105],[-147,105],[-157,100]],-5,5,abs);
  polygon(edge,[[-153,105],[-142,115],[-92,115],[-83,105]],-3,3,satin);
  polygon(edge,[[-91,104],[-78,119],[-12,119],[-2,107],[-9,103]],-2.3,3,steel);
  polygon(edge,[[-89,105],[-78,117.7],[-15,117.7],[-6,107.5],[-10,104.4]],.73,.74,satin);
  for(let i=0;i<4;i++)poly(edge,[[0,0],[1.1,0],[4.4,4.1],[3.3,4.1]],-82+i*2.7,107.2,1.50,.22,tin);
  label(edge,-46,111.3,1.57,49,7.9,'GIGABYTE','#b7ecf0',800);
  label(edge,81,97.35,.32,43,6.6,'RADEON','#d8dde0',800);
  const nose=group(gpu,129.7,117,34,'front');
  const noseSlots=[];
  for(const y of [-8,6])for(let k=0;k<11;k++){
    const x=-51+k*9.5;
    noseSlots.push([[x-2,y-4.1],[x+1.1,y-4.1],[x+5.4,y+4.1],[x+2.3,y+4.1]]);
  }
  sheet(nose,[[-60,-23],[-65,-17],[-65,15],[-57,22],[58,22],[65,16],[65,-14],[58,-23]],noseSlots,-2.7,2.75,abs);
  for(const x of [-51,50])screw(nose,x,16,.33,1.7);
  for(const x of [14,33]){
    const jack=group(gpu,x,132.9,88.7,'up'),holes=[];
    for(let i=0;i<4;i++)for(const row of [-1,1]){
      const pin=(i-1.5)*4.2,v=row*2.1;
      const shape=((i+(row>0?1:0))%2===0)?octagon(3.55,3.55,.70):rrect(-1.78,-1.78,1.78,1.78,.15);
      holes.push(shape.map(([u,w])=>[pin+u,v+w]));
      box(jack,pin,v,2.5,.86,.86,4.4,tin);
    }
    sheet(jack,rrect(-9,-5.2,9,5.2,.55),holes,.05,7.3,abs);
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
  const loom=part('loom','Cableado · alimentación, datos y ventiladores');
  const sleeve=material('Funda textil de alimentación',0x292b2c,.04,.72);
  const weave=texture(96,96,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=tau*(x+2*y)/24,b=tau*(x-2*y)/24;
      const value=165+Math.round(56*Math.max(Math.cos(a),Math.cos(b))**2);
      const off=(x+w*y)*4;pixels.data.set([value,value,value,255],off);
    }
    ctx.putImageData(pixels,0,0);
  });
  weave.colorSpace=T.NoColorSpace;weave.wrapS=weave.wrapT=T.RepeatWrapping;
  const braid=material('Malla trenzada · PCIe, ATX y EPS',0x232527,.025,.87,{roughnessMap:weave});
  function lead(points,r,steps){
    const wire=tube(loom,points,r,braid,steps,8);
    const uv=wire.geometry.attributes.uv,scale=wire.geometry.parameters.path.getLength()/9;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*scale);
  }
  for(const x of [14,33]){
    const plug=group(loom,x,122.5,88.7,'up');
    box(plug,-2.1,0,-.4,12.2,10.1,6.0,rubber,.55);
    box(plug,6.3,0,-.4,3.8,10.1,6.0,rubber,.40);
    box(plug,-1.1,-5.5,-2.4,5.2,1.6,6.5,abs,.31);
    for(const side of [-1,1])for(let row=0;row<3;row++)box(plug,side*8.31,-3.6+row*3.3,-.5,.68,1,4.45,abs);
  }
  for(let bank=0;bank<2;bank++)for(let i=0;i<8;i++){
    const x=14+bank*19+(i%4-1.5)*3.25,rank=Math.floor(i/4);
    const strand=i%4,spread=(strand-1.5)*3.05;
    lead([[x,124,87+rank*4],[x+.4,132+rank*2,96+rank*3],
      [x+1,125,110+rank*3.2],[x+2,101,115+rank*3.3],[x+4,83,111+rank*3.3],
      [x+13,67,88+rank*3.3],[x+24,62+rank*3.3,30],[x+27,62+rank*3.3,-20],
      [50+bank*9+spread,66+rank*3.3,-52],[38,72+bank*8+rank*3.2,-69+spread],
      [24,74+bank*8+rank*3.2,-72+spread],[12,76+bank*9+rank*3.3,-77+spread],
      [6,77+bank*10+rank*3.6,-83+spread]],1.40,72);
  }
  for(const bank of [0,1]){
    const comb=group(loom,16+bank*19,101,115,'up'),holes=[];
    for(const row of [0,-3.3])for(let c=0;c<4;c++){
      const x=(c-1.5)*3.25;
      holes.push(rrect(x-1.53,row-1.53,x+1.53,row+1.53,1.45));
    }
    sheet(comb,rrect(-7.5,-6,7.5,2.7,1),holes,-.8,1.6,abs);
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
  box(loom,77,192,-24.4,10.2,50.8,7.4,abs,.65);
  box(loom,82.5,192,-24.2,1.2,10.5,6.3,rubber,.35);
  for(let i=0;i<12;i++)for(const row of [0,1]){
    const yy=192+(i-5.5)*4.2,dy=(i-5.5)*2.6,x=74.9+row*4.2;
    lead([[x,yy,-21.3],[x+1.5,yy,-13],[83+row*3.2,yy-1,-7+row*3.2],
      [92+row*3.2,188+(yy-192)*.91,-17],[94+row*3.2,184+(yy-192)*.79,-40],[85,180+dy,-59-row*3.2],
      [57,175+dy,-65-row*2.8],[33,172+dy,-67-row*2.8],[22,169+dy,-69-row*2.8],
      [15,157+dy*.81,-77-row*3.2],[12,131+dy*.42,-91-row*3.2],
      [6,119+(row-.5)*3.25,-98+(i-5.5)*2.55]],1.16,62);
  }
  const strap=group(loom,57,175,-66.4,'front');
  sheet(strap,rrect(-3.75,-16.6,3.75,16.6,2.6),[rrect(-2.85,-15.65,2.85,15.65,1.8)],-1.7,3.4,rubber);
  box(loom,-104.5,283.5,-26.4,16.4,9,6.6,abs,.6);
  for(let i=0;i<8;i++){
    const c=i%4,row=Math.floor(i/4),x=-110.8+c*4.2;
    lead([[x,281.4+row*4.2,-23.3],[x,282+row*4,-16],[x,293+row*3,-15],
      [x,298.4+row*3.4,-28],[x,298.4+row*3.4,-47],[x+2,298+row*3.3,-62],
      [x+15,298+row*3.3,-70-c*2.8],[-37,297+row*3.3,-71-c*2.8],
      [10,289+row*3.3,-71-c*2.8],[16,253,-72-c*2.8-row*3],
      [15,197,-77-c*2.8-row*3],[14,165,-72-c*2.8-row*3],[6,151+row*3.3,-72-c*3.3]],1.18,85);
  }
  const psu=part('psu','Xilence Performance X+ · 750 W (carcasa aproximada)');
  // Mounted flush against the rear panel, between the board tray and the perforated service panel.
  box(psu,-70.6,99,-82.5,147.2,150,69.2,steel,2.1);
  // Cable exits on the inner face of the approximate PSU housing.
  // Fully modular panel: two PCIe leads, the 24-pin, the EPS and three SATA leads plugged in;
  // the rest of the sockets stay empty, with their pin cavities showing.
  for(const [y,z,h,w,used] of [[79,-83,8.4,16,1],[89,-83,8.4,16,1],[99,-83,8.4,16,0],[109,-83,8.4,16,0],
    [119,-98,9,33,1],[152.5,-77,9,17,1],[101,-104,7,13,1],[152.5,-58,7,13,1],[165,-100,7,13,1],[137,-62,7,13,0]]){
    box(psu,3.3,y,z,1.8,h+2.2,w+2.2,abs,.6);
    if(used){box(loom,5.4,y,z,4,h,w,rubber,.65);box(loom,7.5,y,z,.5,h*.55,w*.8,rubber,.2);continue;}
    box(psu,4.24,y,z,.1,h,w,cavity);
    const cols=Math.round(w/4.2);
    for(let c=0;c<cols;c++)for(const s of [-1,1])box(psu,4.32,y+s*h*.24,z+(c-(cols-1)/2)*4.2,.08,2.6,2.6,abs,.3);
  }
  for(const [y,z,w,str] of [[84,-100,15,'PCI-E · CPU'],[127,-98,7,'MB'],[160,-77,7,'CPU'],[171.5,-100,10,'SATA'],[94,-104,10,'SATA'],[145.8,-58,10,'SATA']])
    label(psu,4.3,y,z,w,2.4,str,'#8f9598',600).rotation.y=Math.PI/2;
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
  const sataPvc=material('SATA · cinta de PVC',0x202222,.02,.59);
  function sataData(points,index){
    const x=26.4+index*16.1,entry=9+index*5.5,y=39+index*.8;
    const path=new T.CatmullRomCurve3(points.concat([[entry,62,-71-index*2.1],
      [entry,y+3,-61],[entry,y,-47],[entry,y,-37],[entry+5,y-1,-24],
      [x,y+4,-18.5],[x,51,-18.5],[x,55.5,-22]]).map(p=>V(...p)),false,'centripetal');
    // Parallel transport avoids the abrupt half-turns of a flat ribbon tied to a world axis.
    const steps=72,frames=path.computeFrenetFrames(steps,false),verts=[],idx=[];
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
    box(loom,x,55.5,-23.8,11.9,5.1,8,abs,.6);box(loom,x,58.14,-24,7.4,.36,4.6,tin);
  }
  for(const [i,x] of [-109,-35].entries()){
    box(loom,x,186.1,-110.1,13.5,5.7,5.2,abs,.55);
    box(loom,x-17,186.1,-110.1,17.4,5.7,5.2,abs,.55);
    sataData([[x,184,-111],[x,178,-111],[x+8,174,-110],[x+46,178,-108],[12+i*5,171,-98],[11+i*3.5,127,-89],[11.5+i*4,85,-82]],i);
  }
  // SATA del WD Blue, en el extremo delantero del disco: la corriente baja a la fuente y los datos
  // bajan pegados a la bandeja hacia la placa.
  box(loom,3.4,194,-55.7,11.4,24.2,6.4,abs,.6);
  box(loom,3.0,214.5,-55.7,10.6,12.2,6.0,abs,.5);
  sataData([[8,214.5,-55.7],[12.5,213,-55],[16.5,204,-53.6],[18,185,-53.4],[19,160,-53.6],[20,127,-55],[20.5,100,-55],[20,82,-61]],2);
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
  // Lead 1: both SSDs. It rises beside the power supply, then runs behind the two plugs; the BX500 ends it.
  ribbon([[7.4,165,-100],[10.5,167.5,-101],[11,175,-106],[8,181.5,-112],[0,184,-114],[-30,184,-114],[-52,184,-113.8],
    [-90,184,-114],[-126,184,-113.8],[-133.5,184,-113.8]],[Y,Y,X,Z,Z,Z,Z,Z,Z,Z],8.6,2.1,sataFlat,90);
  // The insulation-displacement caps that clamp the strip onto each SSD plug.
  for(const x of [-52,-126]){box(loom,x,184.6,-114.9,18,9.8,2.2,abs,.5);box(loom,x+6.2,184.6,-116.1,3.2,6.4,.5,abs,.2);}
  // Lead 2: the WD Blue, ending on the back of its plug.
  ribbon([[7.4,152.5,-58],[10.8,155,-57.5],[12,168,-58.5],[11.2,181,-62.5],[10,189,-63.5],[9.8,194,-60],[9.8,194,-53]],
    [Y,Y,X,X,X,X,X],8.6,2.1,sataFlat,50);
  // ── Fan hub ────────────────────────────────────────────────────────────────────────────────────
  // SATA-powered PWM + ARGB hub stuck to the back of the step, between its two grommets. It takes the
  // PWM signal from CHA_FAN2 and the ARGB signal from ADD_GEN2, and fans them out to the seven case fans.
  const hubBody=material('Hub PWM/ARGB · ABS negro',0x1b1d20,.1,.42);
  const housing=material('Conector de ventilador · nylon negro',0x131417,.05,.5);
  box(loom,22,121,-76,7,36,28,hubBody,1.2);
  box(loom,25.55,121,-76,.5,31,23,rubber,.2);
  for(let k=0;k<8;k++){
    const y=107+k*4.1;
    box(loom,18.25,y,-69,.7,3.6,11.4,abs,.2);box(loom,18.25,y,-82,.7,3.6,8.8,abs,.2);
  }
  const hubPrint=label(loom,22,121,-90.08,30,4.2,'PWM · ARGB HUB','#9aa1a4',600);hubPrint.rotation.set(0,Math.PI,Math.PI/2);
  // SATA power port on the end of the hub; lead 3 comes straight from the power supply and ends there.
  box(loom,22,128,-92.9,5.2,17.4,5.7,abs,.5);
  ribbon([[7.4,101,-104],[10.5,103,-104],[13,112,-101],[14.5,123,-98],[17,128,-96.8],[24.6,128,-96.8]],
    [Y,Y,X,Z,Z,Z],8.6,2.1,sataFlat,44);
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
  // Hub ports: PWM column at z −69, ARGB column at z −82, port k at y 107 + 4.1·k.
  const portY=k=>107+k*4.1;
  function fanPair(points,k,fromBelow,hint=Z){
    const y=portY(k),s=fromBelow?-1:1;
    for(const z of [-69,-82])box(loom,15.5,y,z,6,3.2,z===-69?10.4:7.9,housing,.3);
    bundle(points,[
      {off:[1.05,0],r:.62,m:fanWire,tail:[[10.8,y+s*2.2,-69.5],[10.6,y,-69],[12.8,y,-69]]},
      {off:[-1.05,0],r:.58,m:argbWire,tail:[[10.8,y+s*2.2,-80.5],[10.6,y,-82],[12.8,y,-82]]}],hint);
  }
  // Floor fans: out of the frame corner facing the tray, through the bottom grommet, up beside the step.
  fanPair([[-12,33,-4],[-12,33,-10],[-5,34,-25],[5,34.5,-38],[14.5,34.5,-45],[16.5,34,-52],[19.5,31.5,-62],
    [21.6,32,-74],[21.6,42,-80],[21.6,92,-80],[15,portY(0)-6,-77]],0,true,Y);
  fanPair([[1,33,-4],[1,33,-10],[8,33.5,-27],[14,33.5,-40],[17.5,33.5,-46],[19.5,33,-54],[21.4,29.5,-64],
    [21.8,30,-82],[21.8,42,-90],[21.8,92,-90],[15,portY(1)-6,-77]],1,true,Y);
  // Lower side fan: through the lower step grommet, under the PCIe leads.
  fanPair([[41,39,-97],[37,41,-95],[33,52,-90],[29,60,-86.5],[24,62,-85],[22,70,-85],[21.8,92,-85],[15,portY(2)-6,-77]],2,true,X);
  // Upper side fan: through the upper step grommet, close to the tray.
  fanPair([[41,162,-97],[36,161,-95],[31.5,156,-80],[28,151,-63],[23.5,148,-60],[23.5,143,-60],[16,141,-61.5],
    [10,136,-66],[9.5,portY(3)+6,-75.5]],3,false,X);
  // Rear fan and both roof fans: through the top grommet beside the EPS, along the back of the tray
  // and down the channel between the power supply and the step.
  fanPair([[-138,262,8],[-136,267,4],[-128,281,-12],[-115,292,-30],[-98,296.5,-41],[-91,296.5,-48],[-86,296.5,-53],
    [-40,297,-53],[12,296.5,-53],[20.5,292,-56],[23.5,280,-58],[23.5,152,-58],[16.5,142,-60.5],[10,137,-65],[9.5,portY(4)+6,-75.5]],4,false,Z);
  fanPair([[-121,294,-5],[-121,294,-11],[-113,295,-27],[-99,298,-40],[-92,299.5,-47],[-86,299.5,-56],[-40,300,-56],
    [12,299.5,-56],[20.5,295,-59],[23.5,282,-61.5],[23.5,152,-61.5],[16,141,-63],[10,135,-68],[9.5,portY(5)+6,-75.5]],5,false,Z);
  fanPair([[0,294,-5],[0,294,-11],[-12,297,-30],[-30,301,-41],[-70,302,-42.5],[-86,302,-48],[-88,302,-57],[-40,302.5,-59],
    [12,302,-59],[21,297,-62],[23.5,284,-65],[23.5,152,-65],[16,140,-65],[10,133,-70],[9.5,portY(6)+6,-75.5]],6,false,Z);
  // Board-side plugs. Header positions are in board coordinates (the board sits 9 mm higher).
  const onBoard=y=>y+9;
  function boardPlug(x,y,count,rows){box(loom,x,onBoard(y),-32,count*2.54+.7,rows===2?5.7:3.5,6.8,housing,.35);}
  // Hub back to the board: PWM to CHA_FAN2, ARGB to ADD_GEN2, under the bottom edge of the board.
  boardPlug(-58,48,4,1);boardPlug(-71,48,4,1);
  bundle([[21.5,103.5,-66],[21.5,98,-63],[23.5,88,-60],[23.5,55,-58.5],[23,40,-55],[23,34.5,-49],[22,34.5,-43],
    [14,35,-39],[0,44,-43.5],[-45,44.5,-44]],[
    {off:[0,1],r:.62,m:fanWire,tail:[[-54,44.5,-44],[-58,47,-38],[-58,52,-27],[-58,55.5,-25.5],[-58,57,-28]]},
    {off:[0,-1],r:.58,m:argbWire,tail:[[-62,44.5,-44],[-71,47,-38],[-71,52,-27],[-71,55.5,-25.5],[-71,57,-28]]}],X);
  // CPU fan lead, from the Gamma 500 fan to CPU_FAN.
  boardPlug(19.5,263,4,1);
  tube(loom,[[4,251,5],[3,255,1],[6,262,-8],[14,268.5,-20],[19.5,271.5,-25],[19.5,272,-29]],.62,fanWire,24,6);
  // Front I/O board under the roof strip, and its four leads.
  box(loom,68,309.6,-93,140,1.6,16,pcb,.3);
  for(const x of [7,81])box(loom,x,311.4,-93,14.6,2,7,tin,.3);
  // USB 3.0: thick and stiff, down the inner corner of the step and around the right edge of the board.
  box(loom,81,onBoard(140),-26.4,8.2,20.4,7.6,housing,.5);
  box(loom,81,onBoard(140)+11,-24.6,5,1.6,3,housing,.3);
  tube(loom,[[34,308.5,-92],[33,302,-84],[30.5,288,-62],[30,268,-52],[30,175,-51],[30.5,158,-51],[42,150,-50],[66,146.5,-48.5],
    [90,145.5,-45],[95.5,146,-33],[93,148,-21],[86,149,-18.5],[81,149,-21]],2.3,sleeve,90,10);
  // HD audio, USB 2.0 and the front-panel switch and LED pairs: down the back of the case, along the
  // floor, through the bottom grommet and along the bottom edge of the board.
  boardPlug(-142,48,5,2);boardPlug(-43,48,5,2);
  const fpX=[-14,-6.5],fpY=[onBoard(48)+1.27,onBoard(48)-1.27];
  for(const px of fpX)for(const py of fpY)box(loom,px,py,-32,5.3,2.45,6.8,housing,.3);
  const frontWire=material('Cables del panel frontal · PVC negro',0x1b1d20,.04,.58);
  bundle([[22,308,-96],[22.5,302,-104],[23,280,-107],[23,70,-107],[22.5,40,-104],[18,28,-92],[10,27.5,-66],[6.5,29,-54],
    [6,40,-47],[5,43,-41],[2,46.5,-40.5]],[
    {off:[0,2.2],r:1.4,m:frontWire,tail:[[-10,47.8,-39.5],[-60,48,-39.5],[-120,48,-39.5],[-138,48.2,-38],[-142,50,-33],[-142,53,-26.5],[-142,56,-25.5],[-142,57,-28]]},
    {off:[0,-1.2],r:1.6,m:frontWire,tail:[[-10,45,-38.5],[-38,45,-38.5],[-43,47,-35],[-43,51.5,-26.5],[-43,55.5,-25],[-43,57,-28]]},
    ...fpX.flatMap((px,i)=>fpY.map((py,j)=>({off:[1.8+i*1.1,(j-.5)*1.1],r:.5,m:frontWire,
      tail:[[-2,47.5,-34],[px,49,-31],[px,52,-26.5],[px,py-1,-25.2],[px,py,-28]]})))],X);
  // Velcro straps: the EPS run beside the step, and the fan leads on the back of the tray.
  const velcro=material('Velcro negro',0x1d1f21,.0,.92);
  const eStrap=group(loom,15.4,225,-77.8,'up');
  sheet(eStrap,rrect(-2.7,-8.4,2.7,8.4,1.4),[rrect(-1.8,-7.5,1.8,7.5,.9)],-2,4,velcro);
  const fStrap=group(loom,-40,299.5,-56,'front');
  sheet(fStrap,rrect(-5.6,-5.4,5.6,5.4,1.6),[rrect(-4.7,-4.5,4.7,4.5,1.1)],-2,4,velcro);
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

