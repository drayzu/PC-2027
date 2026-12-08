from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import base64,io,re,shutil,subprocess,sys,json,struct

work=Path(__file__).resolve().parent;root=work.parent;src=root/'.revision-trasera'
paper=(229,232,228);ink=(38,46,43);secondary=(77,87,83)
def font(size,bold=False):
    return ImageFont.truetype('C:/Windows/Fonts/'+('segoeuib.ttf' if bold else 'segoeui.ttf'),size)
def paste_product(canvas,stem,rect):
    im=Image.open(work/(stem+'.png')).convert('RGBA')
    w,h=rect[2]-rect[0],rect[3]-rect[1];im.thumbnail((w,h),Image.Resampling.LANCZOS)
    x=rect[0]+(w-im.width)//2;y=rect[1]+(h-im.height)//2
    canvas.paste(im,(x,y),im)
sheet=Image.new('RGB',(2930,1800),paper);draw=ImageDraw.Draw(sheet)
draw.line((1648,105,1648,1695),fill=(185,194,187),width=2)
paste_product(sheet,'placa',(42,18,1620,1526))
draw.text((108,1512),'ASUS PRIME B550M-A AC',font=font(63,True),fill=ink)
draw.text((112,1614),'Ryzen 5 5600X en AM4  ·  Kioxia instalado en M.2_1',font=font(32),fill=secondary)
for i,(stem,title,spec) in enumerate([
    ('patriot','Patriot Signature Line','1 × 16 GB   ·   DDR4-3200   ·   CL22'),
    ('hyperx','Kingston HyperX','2 × 8 GB   ·   DDR4-2400'),
    ('m2','Kioxia BG6','512 GB   ·   M.2 2280   ·   PCIe 4.0 ×4')]):
    y=103+i*548
    draw.text((1740,y),title,font=font(49,True),fill=ink)
    draw.text((1743,y+78),spec,font=font(31),fill=secondary)
    paste_product(sheet,stem,(1720,y+131,2858,y+457))
    if i<2:draw.line((1740,y+503,2826,y+503),fill=(188,197,189),width=2)
sheet.save(work/'detalle.png',compress_level=5)

# The GPU cutout stays transparent for compositing. The published close-up gets a neutral studio backdrop.
with Image.open(work/'radeon.png') as card:
    card=card.convert('RGBA')
    gradient=Image.new('RGB',(1,card.height))
    gradient.putdata([tuple(round(a+(b-a)*y/(card.height-1)) for a,b in zip((233,237,236),(190,198,200))) for y in range(card.height)])
    beauty=gradient.resize(card.size)
    beauty.paste(card,mask=card.getchannel('A'))
    beauty.save(work/'detalle-radeon.png',compress_level=5)

def webp(im,size,quality):
    im=im.copy();im.thumbnail(size,Image.Resampling.LANCZOS)
    buf=io.BytesIO();im.save(buf,'WEBP',quality=quality,method=5);return base64.b64encode(buf.getvalue()).decode()

for name,size in [('placa',(1580,1580)),('montado',(3000,2400)),('trasera',(2360,2030)),('detalle',(2930,1800)),('cableado',(2100,1660))]:
    with Image.open(work/(name+'.png')) as im:
        im.load();assert im.size==size,name
raw=(work/'montaje.glb').read_bytes();magic,version,length,jlen,jtype=struct.unpack_from('<4s4I',raw)
assert (magic,version,length,jtype)==(b'glTF',2,len(raw),0x4e4f534a)
d=json.loads(raw[20:20+jlen]);b=raw[28+jlen:];assert d['buffers'][0]['byteLength']==len(b)
assert all('bufferView' in i for i in d['images'])
groups=[d['nodes'][k]['name'] for k in d['nodes'][d['scenes'][d['scene']]['nodes'][0]]['children']]
assert len(groups)==25 and all(any(g.startswith(p) for g in groups) for p in ('ASUS PRIME','Patriot','Kingston HyperX','Kioxia BG6','Cables traseros'))
brushed=next(i for i,m in enumerate(d['materials']) if m['name'].startswith('Aluminio cepillado · tapa'))
assert all('TEXCOORD_0' in p['attributes'] for mesh in d['meshes'] for p in mesh['primitives'] if p['material']==brushed)
for stem,dest in [('montaje.glb','PC montado.glb'),('montado.png','Render.png'),('trasera.png','Trasera.png'),('detalle.png','Placa y memorias.png'),('detalle-radeon.png','Radeon RX 9070 GRE.png'),('cableado.png','Cableado.png')]:
    shutil.copyfile(work/stem,root/('EBOX270-D1 - '+dest))
with Image.open(work/'cableado.png') as im:
    im.crop((195,1075,1910,1580)).save(root/'EBOX270-D1 - Ventiladores de la base.png')
with Image.open(work/'gamma.png') as cooler:
    backdrop=Image.new('RGB',cooler.size,(225,228,226))
    backdrop.paste(cooler,mask=cooler.getchannel('A'))
    backdrop.save(root/'EBOX270-D1 - GameMax Gamma 500 Green.png')

fragPath=src/'fragment.html'
frag=fragPath.read_text('utf-8')
front=webp(Image.open(work/'montado.png').convert('RGB'),(1000,780),86)
frag,count=re.subn(r'(class="respaldo-ebox" hidden src="data:image/webp;base64,)[^"]+',lambda m:m[1]+front,frag,count=1)
assert count==1
fragPath.write_text(frag,encoding='utf-8',newline='\n')
subprocess.run([sys.executable,str(src/'build.py')],check=True)

# Use the compact conversation controls, with the same mesh builder as the full offline viewer.
viz=Path(r'C:\Users\diego\.codex\visualizations\2026\12\06\01a248e7-aa2a-7523-bf73-349edc4a1467\ebox270-montado.html')
old=viz.read_text('utf-8');prefix=old.split('<script>',1)[0]
original=old[old.index('function mountViewer(T)'):old.rindex('</script>')]
if "placa:{" not in original:
    original=original.replace('const views={','''const views={
    placa:{t:[-33,172,-25],a:.40,b:.14,f:307,w:310},
    rear:{t:[-158,154,0],a:-1.47,b:.12,f:390,w:340},
    patriot:{t:[29.4,201.6,-19],a:1.24,b:.12,f:157,w:96},
    hyper1:{t:[38.7,201.6,-17.4],a:1.24,b:.12,f:157,w:96},
    nvme:{t:[-46.8,131,-32.4],a:.12,b:.22,f:68,w:100},''')
    original=original.replace('[-49,211,49]','[-15.5,200.5,49]').replace('[-15,117,33]','[-15,96.7,33]')
    original=original.replace("const isolated=id==='gpu'||id==='cooler';","const isolated=['placa','gpu','cooler','patriot','hyper1','nvme'].includes(id);")
    original=original.replace('g.visible=isolated?key===id:true;',"""g.visible=id==='placa'?['board','cpu','patriot','hyper1','hyper2','nvme'].includes(key):isolated?key===id:true;""")
    original=original.replace("id==='closed'&&poster.hasAttribute('src')","id==='placa'&&poster.hasAttribute('src')")
    original=original.replace("choose('closed');restore","choose('placa');restore")
prefix=re.sub(r'(<select[^>]*>).*?(</select>)',r'\1'+'''<option value="placa">Placa, RAM y M.2</option><option value="patriot">Patriot Signature Line</option><option value="hyper1">Kingston HyperX</option><option value="nvme">Kioxia BG6</option><option value="rear">Parte trasera</option><option value="closed">Gabinete cerrado</option><option value="open">Interior abierto</option><option value="service">Segunda cámara</option><option value="gpu">Radeon RX 9070 GRE</option><option value="cooler">GameMax Gamma 500</option>'''+r'\2',prefix,count=1,flags=re.S)
prefix=re.sub(r' style="--fondo-estudio:[^"]+"','',prefix,count=1)
prefix=re.sub(r'(class="respaldo-ebox" hidden src="data:image/webp;base64,)[^"]+',lambda m:m[1]+webp(sheet,(1140,740),86),prefix,count=1)
prefix=prefix.replace('Vista del PC montado desde la esquina frontal de cristal','Placa ASUS y acercamientos de las memorias Patriot y HyperX y del Kioxia BG6')
prefix=prefix.replace('var(--fondo-estudio,var(--muted,#586164)) center/100% 100% no-repeat','rgb(229,232,228)')
prefix=prefix.replace('<option value="placa">','<option value="cableado">Cableado y ventiladores</option><option value="placa">',1)
if 'cableado:{' not in original:
    original=original.replace('const views={','const views={\n    cableado:{t:[0,160,-10],a:.73,b:.16,f:378,w:430},')
    original=original.replace("g.visible=id==='placa'?", "g.visible=id==='cableado'?['chassis','loom','psu','ladoInf','ladoSup','trasero','suelo0','suelo1','techo0','techo1'].includes(key):id==='placa'?")
original=re.sub(r"choose\('(placa|gpu|cableado)'\);restore", "choose('cooler');restore", original)
lights=re.search(r'const boxes\s*=\s*(\[.*?\]);',(src/'view.js').read_text('utf-8')).group(1)
original=re.sub(r'const boxes\s*=\s*\[.*?\];',lambda m:'const boxes='+lights+';',original,count=1)
board_photo=webp(sheet,(1080,670),82)
with Image.open(work/'cableado.png') as im:
    cable_photo=webp(im.convert('RGB'),(1024,800),82)
photo_label='Chasis abierto con los ventiladores y los mazos de alimentación y datos'
poster_tag=(f'<img class="respaldo-ebox" hidden src="data:image/webp;base64,{cable_photo}" '
            f'data-placa="data:image/webp;base64,{board_photo}" alt="{photo_label}">')
prefix=re.sub(r'<img class="respaldo-ebox"[^>]*>',lambda m:poster_tag,prefix,count=1)
if 'data-toma="cableado"]' not in prefix:
    prefix=prefix.replace('</style>','#horizontes-ebox .escena-ebox[data-toma="cableado"]{aspect-ratio:2100/1660}\n</style>')
if 'const fotoCableado=' not in original:
    original=original.replace("const poster=stage.querySelector('img');","const poster=stage.querySelector('img');\n  const fotoCableado=poster.getAttribute('src');")
    original=original.replace("poster.hidden=!(id==='placa'&&poster.hasAttribute('src'));","""const foto=id==='placa'?poster.dataset.placa:id==='cableado'?fotoCableado:null;
    if(foto && poster.getAttribute('src')!==foto)poster.setAttribute('src',foto);
    poster.alt=id==='placa'?'Placa ASUS con las memorias y el Kioxia BG6':'Chasis abierto con los ventiladores y los mazos de alimentación y datos';
    stage.dataset.toma=id;poster.hidden=!foto;""")
inline=prefix+'<script>\n'+(src/'three.js').read_text('utf-8')+'\n</script>\n<script>\n'+(src/'model.js').read_text('utf-8')+'\n'+original+'\n</script>'
assert len(inline.encode('utf-8'))<1000000
viz.write_text(inline,encoding='utf-8',newline='\n')
