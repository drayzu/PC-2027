from pathlib import Path
import sys, math, os
wd=Path(__file__).resolve().parent
src=wd.parent/'.revision-trasera'
sys.path.insert(0,(src/'runtime.txt').read_text(encoding='utf-8-sig').strip())
import bpy
from mathutils import Vector,Matrix

scene=bpy.context.scene
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(wd/'montaje.glb'))
root=next(o for o in bpy.data.objects if o.name=='ESGaming EBOX270-D1')
parts=list(root.children)
def pt(x,y,z):return Vector((x/1000,-z/1000,y/1000))
def direction(v):return Vector((v[0],-v[2],v[1])).normalized()
def aim(obj,p,up=None):
    back=(obj.location-p).normalized()
    if up is None:obj.rotation_euler=(-back).to_track_quat('-Z','Y').to_euler();return
    right=up.cross(back).normalized();trueup=back.cross(right).normalized()
    obj.rotation_euler=Matrix((right,trueup,back)).transposed().to_euler()
def softbox(name,pos,target,power,w,h,color):
    d=bpy.data.lights.new(name,'AREA');d.shape='RECTANGLE';d.size=w;d.size_y=h;d.energy=power;d.color=color
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=pt(*pos);aim(o,pt(*target));return o
for m in bpy.data.materials:
    if not m.use_nodes:continue
    nodes=m.node_tree.nodes;links=m.node_tree.links
    bs=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
    if m.name.startswith('Cristal templado'):
        trans=nodes.new('ShaderNodeBsdfTransparent');trans.inputs[0].default_value=(.964,.982,.976,1)
        gloss=nodes.new('ShaderNodeBsdfGlossy');gloss.inputs['Roughness'].default_value=.055
        fres=nodes.new('ShaderNodeFresnel');fres.inputs['IOR'].default_value=1.29
        mix=nodes.new('ShaderNodeMixShader');links.new(fres.outputs[0],mix.inputs[0])
        links.new(trans.outputs[0],mix.inputs[1]);links.new(gloss.outputs[0],mix.inputs[2]);links.new(mix.outputs[0],next(n for n in nodes if n.type=='OUTPUT_MATERIAL').inputs['Surface'])
    elif bs and m.name.startswith('Aspas opalinas'):
        col=bs.inputs['Base Color']
        if col.is_linked:links.new(col.links[0].from_socket,bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=.56
    elif bs and m.name.startswith('GameMax · LED'):bs.inputs['Emission Strength'].default_value=2.35
    elif bs and m.name.startswith('Difusor ARGB'):bs.inputs['Emission Strength'].default_value=1.55
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.75,.81,.90,1);bg.inputs['Strength'].default_value=.22
softbox('Difusor superior',(36,657,459),(0,140,0),13,.43,.54,(1,.94,.88))
softbox('Recorte lateral',(-450,348,198),(0,145,0),9,.2,.55,(.81,.91,1))
softbox('Franja a derecha',(482,272,73),(9,154,-14),4.8,.19,.45,(.94,.98,1))
softbox('Contraluz',(-91,461,-350),(0,155,0),8,.38,.4,(.81,.91,1))
softbox('Relleno frontal',(115,180,500),(-20,151,-13),2.5,.42,.35,(1,.98,.94))
rearLight=softbox('Detalle de puertos',(-418,362,-245),(-160,160,0),2.4,.26,.43,(1,.95,.90))
fanLight=softbox('Reflejo en las aspas',(5,-174,209),(-15,93,34),4.5,.42,.18,(.88,.94,1))
bpy.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.0002));floor=bpy.context.object
ground=bpy.data.materials.new('Fondo');ground.use_nodes=True;n=ground.node_tree.nodes.get('Principled BSDF')
n.inputs['Base Color'].default_value=(.21,.25,.265,1);n.inputs['Roughness'].default_value=.82;floor.data.materials.append(ground)
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.clip_start=.001
scene.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type='OPTIX';prefs.refresh_devices()
    opt=[d for d in prefs.devices if d.type=='OPTIX']
    for dev in prefs.devices:dev.use=dev in opt
    scene.cycles.device='GPU' if opt else 'CPU'
except RuntimeError:scene.cycles.device='CPU'
scene.cycles.use_denoising=True;scene.cycles.max_bounces=6;scene.cycles.transparent_max_bounces=8
scene.cycles.adaptive_threshold=.035;scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
def render(name,allow,target,look,width,res,samples,cutout=True,up=None):
    if len(sys.argv)>1 and name not in sys.argv[1:]:return
    for parent in parts:
        show=(not parent.name.startswith('Cables traseros')) if allow is None else parent.name.startswith(allow)
        for obj in [parent,*parent.children_recursive]:obj.hide_render=not show
    floor.hide_render=cutout;scene.render.film_transparent=cutout
    scene.render.resolution_x,scene.render.resolution_y=res;scene.cycles.samples=samples
    t=pt(*target);cam.location=t+direction(look)*1.30;aim(cam,t,direction(up) if up else None)
    cam.data.type='ORTHO' if cutout or name in ('trasera','cableado') else 'PERSP'
    cam.data.ortho_scale=width;cam.data.lens=82
    rearLight.hide_render=name=='montado'
    fanLight.hide_render=name!='radeon'
    if name in ('trasera','radeon','cableado'):
        rearLight.data.energy=2.4
        bpy.context.view_layer.update()
        q=cam.rotation_euler.to_quaternion();right=q@Vector((1,0,0));upward=q@Vector((0,1,0))
        pts=[obj.matrix_world@Vector(p)-t for grp in parts for obj in grp.children_recursive
             if obj.type=='MESH' and not obj.hide_render for p in obj.bound_box]
        xx=[p.dot(right) for p in pts];yy=[p.dot(upward) for p in pts]
        cam.location+=right*((min(xx)+max(xx))/2)+upward*((min(yy)+max(yy))/2)
        cam.data.ortho_scale=max(max(xx)-min(xx),(max(yy)-min(yy))*res[0]/res[1])*1.13
    scene.render.filepath=str(wd/(name+'.png'));bpy.ops.render.render(write_still=True)
    print('TERMINADO',name,flush=True)
assembly=('ASUS PRIME','AMD Ryzen','Patriot Signature','Kingston HyperX','Kioxia BG6')
render('radeon',('Gigabyte Radeon',),(-15,95,32),(.22,-1,.66),.331,(2304,1490),36)
render('gamma',('GameMax Gamma',),(-17,200.5,47),(.93,.56,.78),.217,(1450,1450),26,up=(0,0,1))
render('placa',assembly,(-34,171,-29),(.38,.18,1),.297,(1580,1580),26)
render('patriot',('Patriot Signature',),(29.4,201.6,-18.6),(1,.06,.21),.149,(1200,330),22,up=(0,0,1))
render('hyperx',('Kingston HyperX 8 GB · 1',),(38.7,201.6,-17.4),(1,.06,.24),.149,(1200,330),22,up=(0,0,1))
render('m2',('Kioxia BG6',),(-46.8,131,-32.4),(.05,.16,1),.089,(1200,330),22)
inspection=('01 · Chasis','Cableado','Xilence','05 ·','06 ·','07 ·','CYCOM')
render('cableado',inspection,(0,159,-8),(.78,.24,1),.49,(2100,1660),24,False)
render('trasera',None,(-99,152,1),(-1,.15,.24),.457,(2360,2030),30,False)
render('montado',None,(-1,142,0),(.65,.28,.79),.55,(3000,2400),32,False)
sys.stdout.flush();os._exit(0)
