"""Comprueba en el GLB que el rotor puede girar y que el mazo no corta el chasis."""
from pathlib import Path
import math
import os
import sys
from itertools import product

work = Path(__file__).resolve().parent
sys.path.insert(0, (work.parent / '.revision-trasera/runtime.txt').read_text('utf-8-sig').strip())
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
model = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else work / 'montaje.glb'
bpy.ops.import_scene.gltf(filepath=str(model))
parts = bpy.data.objects['ESGaming EBOX270-D1'].children
def geometry(part, objects=None):
    points, faces = [], []
    for obj in part.children_recursive if objects is None else objects:
        if obj.type != 'MESH':
            continue
        start = len(points)
        for v in obj.data.vertices:
            p = obj.matrix_world @ v.co
            points.append(Vector((p.x, p.z, -p.y)) * 1000)
        obj.data.calc_loop_triangles()
        faces.extend(tuple(start + i for i in tri.vertices) for tri in obj.data.loop_triangles)
    return points, faces

def tree(verts, faces):
    return BVHTree.FromPolygons(verts, faces, all_triangles=True)

meshes = {p.name: geometry(p) for p in parts}
trees = {name: tree(*mesh) for name, mesh in meshes.items()}
chassis = next(n for n in meshes if 'Chasis' in n)
loom = next(n for n in meshes if n.startswith('Cableado'))
hits = trees[loom].overlap(trees[chassis])
if hits:
    verts, faces = meshes[loom]
    zones = {tuple(round(v / 5) * 5 for v in verts[faces[i][0]]) for i, _ in hits}
    print('Contacto cables/chasis en mm:', sorted(zones), flush=True)

# Cylinder enclosing the full rotation, plus a check for geometry entirely inside it.
fans = [('lateral inferior',(97,95,-99),2),('lateral superior',(97,217,-99),2),
        ('ESGaming trasero',(-146.4,207,66),0)]
for i,x in enumerate((-65,57),1):
    fans.extend([(f'base {i}',(x,34,51),1),(f'techo {i}',(x,298.5,51),1)])
fans.append(('GameMax Gamma',(13.8,200.5,55.5),0))
errors = []
frame_errors = []
tip_gaps = []
for label, center, axis in fans:
    # Allow for the rotor's axial offset and the curvature of its blade tips.
    sides=96
    u,v=(axis+1)%3,(axis+2)%3
    part=next(p for p in parts if label in p.name)
    blade_meshes=[m for m in part.children_recursive if m.name.startswith(('Aspas opalinas','GameMax · aspas ahumadas'))]
    blade_points,_=geometry(part,blade_meshes)
    radius=max(math.hypot(p[u]-center[u],p[v]-center[v]) for p in blade_points)
    depths=[p[axis] for p in blade_points]
    housing=tree(*geometry(part,part.children))
    wall_radii=[]
    for layer in range(5):
        z=min(depths)+(max(depths)-min(depths))*layer/4
        for k in range(180):
            direction=Vector((0,0,0))
            angle=(k+.27)*math.pi/90
            direction[u],direction[v]=math.cos(angle),math.sin(angle)
            start=Vector(center)+25*direction
            start[axis]=z
            hit,_,_,distance=housing.ray_cast(start,direction,45)
            if hit is None:
                raise ValueError(f'Falta la pared del conducto en {label} (r={radius:.2f}, plano {z:.2f}, ángulo {k*2:.1f})')
            wall_radii.append(25+distance)
    tip_gaps.append(min(wall_radii)-radius)
    pts,faces=[],[]
    for depth in (-7,7):
        for k in range(sides):
            a=2*math.pi*k/sides
            p=Vector(center)
            p[axis]+=depth
            p[u]+=55.5*math.cos(a)
            p[v]+=55.5*math.sin(a)
            pts.append(p)
    for k in range(sides):
        j=(k+1)%sides
        faces.extend([(k,j,j+sides),(k,j+sides,k+sides)])
    for k in range(1,sides-1):
        faces.extend([(0,k+1,k),(sides,sides+k,sides+k+1)])
    wheel=tree(pts,faces)
    # Test the square housing as well. Exclude the intentional seating contact on its back.
    ext=[59.3,59.3,59.3]
    ext[axis]=12.35
    corners=[Vector(center)+Vector([s*r for s,r in zip(signs,ext)]) for signs in product((-1,1),repeat=3)]
    faces_box=[]
    for a,b,c,d in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
        faces_box.extend([(a,b,c),(a,c,d)])
    if tree(corners,faces_box).overlap(trees[chassis]) or any(
        all(abs(p[k]-center[k])<ext[k] for k in range(3)) for p in meshes[chassis][0]):
        frame_errors.append(label)
    for name, part_tree in trees.items():
        if label in name:
            continue
        if wheel.overlap(part_tree) or any(abs(p[axis]-center[axis])<7 and
            (p[u]-center[u])**2+(p[v]-center[v])**2<55.5**2 for p in meshes[name][0]):
            errors.append((label,name))
print('Interferencias en los ventiladores de la caja y del disipador:', errors, flush=True)
print('Chapas dentro de los marcos:', frame_errors, flush=True)
print('Triángulos del mazo en contacto con el chasis:', len(hits), flush=True)
print('Holgura radial mínima medida en los conductos (mm):', round(min(tip_gaps),2), flush=True)
print('Holgura radial medida en el GameMax (mm):',round(tip_gaps[-1],2),flush=True)
# This bundled bpy build may crash in its native finalizers after the check has returned.
os._exit(1 if hits or errors or frame_errors or min(tip_gaps)<1 else 0)
