"""Xigmatek Alphard EN43802. Build with Blender 4.5+ in background mode."""

import argparse
import colorsys
from math import atan2, cos, pi, sin, tau
from pathlib import Path
import sys

import bpy
from mathutils import Vector

MM = 0.001
WIDTH, DEPTH, HEIGHT = 212, 425, 490

# The front faces -Y and the glass side faces -X in Blender.
XY = ((1, 0, 0), (0, 1, 0), (0, 0, 1))
XZ = ((1, 0, 0), (0, 0, 1), (0, -1, 0))
YZ = ((0, 1, 0), (0, 0, 1), (1, 0, 0))
FAN_SIDE = ((0, -1, 0), (0, 0, 1), (-1, 0, 0))
FAN_TOP = ((1, 0, 0), (0, -1, 0), (0, 0, -1))


def point(local, axes, center=(0, 0, 0)):
    return tuple(center[i] + sum(local[j] * axes[j][i] for j in range(3))
                 for i in range(3))


def collection(name):
    item = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(item)
    return item


def assembly(name, container, parent=None):
    obj = bpy.data.objects.new(name, None)
    container.objects.link(obj)
    obj.parent = parent
    obj.empty_display_size = 0.015
    return obj


def pbr(name, rgba, metallic=0.0, roughness=0.45):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.diffuse_color = rgba
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return material


def make_materials():
    palette = {
        "shell": pbr("Acero negro · pintura al polvo", (.010, .011, .013, 1), .03, .53),
        "edge": pbr("Acero negro · bordes", (.013, .015, .019, 1), .09, .37),
        "tray": pbr("Acero negro · interior", (.032, .036, .041, 1), .08, .46),
        "inset": pbr("Acero negro · estampados", (.022, .025, .030, 1), .07, .49),
        "mesh": pbr("Malla negra perforada", (.011, .013, .016, 1), .04, .63),
        "mask": pbr("Serigrafía negra del vidrio", (0.007, 0.010, 0.014, 1), .06, .25),
        "glass": pbr("Vidrio templado ahumado · 4 mm", (.72, .77, .83, 1), 0, .013),
        "rubber": pbr("Goma antideslizante", (.014, .016, .019, 1), 0, .72),
        "plastic": pbr("Polímero negro", (.021, .025, .030, 1), .08, .4),
        "hub": pbr("Polímero negro · cubos", (.041, .048, .055, 1), .10, .32),
        "dark": pbr("Cavidades", (.004, .005, .007, 1), 0, .64),
        "metal": pbr("Acero cepillado", (.38, .42, .47, 1), .75, .27),
        "screw": pbr("Acero pavonado · tornillería", (.083, .089, .098, 1), .71, .35),
        "gold": pbr("Latón · separadores", (.38, .24, .084, 1), .72, .3),
        "usb": pbr("Inserto USB 3.0", (.014, .14, .39, 1), .02, .32),
    }
    glass = palette["glass"].node_tree.nodes.get("Principled BSDF")
    glass.inputs["Transmission Weight"].default_value = 1
    glass.inputs["IOR"].default_value = 1.50
    glass.inputs["Specular IOR Level"].default_value = .055
    for name in ("shell", "edge", "tray", "inset", "mesh", "plastic"):
        shader = palette[name].node_tree.nodes.get("Principled BSDF")
        shader.inputs["Specular IOR Level"].default_value = .17

    spectrum = bpy.data.images.new("Espectro ARGB", width=256, height=4, alpha=True)
    spectrum.colorspace_settings.name = "sRGB"
    row = []
    for i in range(256):
        rgb = colorsys.hsv_to_rgb(i / 256, .82, 1)
        row.extend((*rgb, 1))
    spectrum.pixels.foreach_set(row * 4)
    spectrum.pack()

    for name, label, strength, roughness in (
        ("led", "ARGB · aro difusor", 1.25, .26),
        ("blade", "ARGB · aspas esmeriladas", .30, .40),
    ):
        material = pbr(label, (.66, .80, .90, 1), .03, roughness)
        nodes = material.node_tree.nodes
        shader = nodes.get("Principled BSDF")
        texture = nodes.new("ShaderNodeTexImage")
        texture.image = spectrum
        material.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
        material.node_tree.links.new(texture.outputs["Color"], shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value = strength
        palette[name] = material

    accent = pbr("LED azul hielo", (.070, .49, .90, 1), .08, .31)
    shader = accent.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Emission Color"].default_value = (.035, .40, .90, 1)
    shader.inputs["Emission Strength"].default_value = 1.1
    palette["accent"] = accent
    return palette


def mesh(name, parent, center, vertices, faces, material, axes=XY,
         smooth=False, angular_phase=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(coord * MM for coord in point(vertex, axes))
                      for vertex in vertices], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    parent.users_collection[0].objects.link(obj)
    obj.parent = parent
    obj.location = Vector(center) * MM
    data.materials.append(material)
    if smooth:
        data.polygons.foreach_set("use_smooth", [True] * len(data.polygons))
    if angular_phase is not None:
        uv_data = data.uv_layers.new(name="Espectro").data
        angles = [atan2(y, x) / tau for x, y, _ in vertices]
        for face in data.polygons:
            loops = tuple(face.loop_indices)
            u_values = [angles[data.loops[i].vertex_index] for i in loops]
            wraps = max(u_values) - min(u_values) > .5
            for i, u in zip(loops, u_values):
                uv_data[i].uv = (u + angular_phase + (wraps and u < 0), .5)
    return obj


def soften(obj, radius, segments=2):
    bevel = obj.modifiers.new("Cantos suavizados", "BEVEL")
    bevel.width = radius * MM
    bevel.segments = segments
    bevel.affect = "EDGES"
    bevel.harden_normals = True
    normals = obj.modifiers.new("Normales ponderadas", "WEIGHTED_NORMAL")
    normals.keep_sharp = True
    return obj


def box(name, parent, center, size, material, radius=.6, axes=XY):
    x, y, z = (extent / 2 for extent in size)
    verts = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
             (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
             (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = mesh(name, parent, center, verts, faces, material, axes)
    return soften(obj, radius) if radius else obj


def extrude(name, parent, center, profile, depth, material, axes=XY, radius=0):
    count = len(profile)
    verts = [(x, y, z) for z in (-depth / 2, depth / 2) for x, y in profile]
    faces = [tuple(reversed(range(count))), tuple(range(count, count * 2))]
    for i in range(count):
        j = (i + 1) % count
        faces.append((i, j, count + j, count + i))
    obj = mesh(name, parent, center, verts, faces, material, axes)
    return soften(obj, radius) if radius else obj


def tube(name, parent, center, outer, inner, depth, material, axes=XY,
         steps=64, angular_phase=None):
    angles = [i * tau / steps for i in range(steps)]
    if not inner:
        profile = [(outer * cos(angle), outer * sin(angle)) for angle in angles]
        return extrude(name, parent, center, profile, depth, material, axes,
                       min(.7, depth * .19))
    vertices = [(r * cos(a), r * sin(a), z)
                for z in (-depth / 2, depth / 2) for r in (outer, inner) for a in angles]
    faces = []
    for i in range(steps):
        j = (i + 1) % steps
        a, b, c, d = i, steps + i, steps * 2 + i, steps * 3 + i
        e, f, g, h = j, steps + j, steps * 2 + j, steps * 3 + j
        faces.extend(((a, e, g, c), (b, d, h, f), (c, g, h, d), (a, b, f, e)))
    return mesh(name, parent, center, vertices, faces, material, axes,
                angular_phase=angular_phase)


def frame(name, parent, center, width, height, depth, border, material, axes):
    for sign in (-1, 1):
        box(name, parent, point((sign * (width - border) / 2, 0, 0), axes, center),
            (border, height, depth), material, .7, axes)
        box(name, parent, point((0, sign * (height - border) / 2, 0), axes, center),
            (width - 2 * border, border, depth), material, .7, axes)


def sheet(name, parent, center, width, height, holes, thickness, material, axes):
    """Extrude one sheet with real rectangular cut-outs, in local XY coordinates."""
    us = sorted({-width / 2, width / 2} | {x for x0, _, x1, _ in holes for x in (x0, x1)})
    vs = sorted({-height / 2, height / 2} | {y for _, y0, _, y1 in holes for y in (y0, y1)})
    boundary = {}
    faces = []
    for x0, x1 in zip(us, us[1:]):
        for y0, y1 in zip(vs, vs[1:]):
            u, v = (x0 + x1) / 2, (y0 + y1) / 2
            if any(a < u < c and b < v < d for a, b, c, d in holes):
                continue
            corners = ((x0, y0), (x1, y0), (x1, y1), (x0, y1))
            faces.append(tuple(boundary.setdefault(corner, len(boundary)) for corner in corners))
    verts = [(u, v, 0) for u, v in boundary]
    obj = mesh(name, parent, center, verts, faces, material, axes)
    rim = obj.modifiers.new("Espesor de la lámina", "SOLIDIFY")
    rim.thickness = thickness * MM
    return obj


def perforate(name, parent, center, size, pitch, ratio, material, axes,
              circle=None):
    """Generate a staggered grille with open holes and a metal edge at each hole."""
    width, height = size
    rows = max(1, round(height / pitch))
    dy = height / rows
    vertices, faces = [], []
    angles = [(cos(a * tau / 8), sin(a * tau / 8)) for a in range(8)]
    for row in range(rows):
        count = max(1, round(width / pitch))
        dx = width / count
        cuts = [-width / 2]
        cuts.extend(-width / 2 + (j + (.5 if row % 2 else 0)) * dx
                    for j in range(1, count - (row % 2)))
        cuts.append(width / 2)
        v = -height / 2 + (row + .5) * dy
        for left, right in zip(cuts, cuts[1:]):
            du = right - left
            u = (left + right) / 2
            if circle is not None and u * u + v * v > circle * circle:
                continue
            first = len(vertices)
            radius = min(du, dy) * ratio
            for x, y in angles:
                scale = .5 / max(abs(x), abs(y))
                vertices.append((u + x * scale * du, v + y * scale * dy, 0))
            for z in (0, -.65):
                vertices.extend((u + radius * x, v + radius * y, z) for x, y in angles)
            for i in range(8):
                j = (i + 1) % 8
                faces.append((first + i, first + j, first + 8 + j, first + 8 + i))
                faces.append((first + 8 + i, first + 8 + j, first + 16 + j, first + 16 + i))
    return mesh(name, parent, center, vertices, faces, material, axes)


def screw(parent, center, axes, mat, radius=2.4, depth=1.4):
    tube("Tornillo", parent, center, radius, 0, depth, mat["screw"], axes, 20)
    head = point((0, 0, depth / 2 + .025), axes, center)
    for extents in ((radius * 1.15, .47, .055), (.47, radius * 1.15, .055)):
        box("Huella Phillips", parent, head, extents, mat["dark"], .02, axes)


def foot(parent, center, mat):
    def outline(w, d, z):
        cut = 3
        return [(-w + cut, -d, z), (w - cut, -d, z), (w, -d + cut, z),
                (w, d - cut, z), (w - cut, d, z), (-w + cut, d, z),
                (-w, d - cut, z), (-w, -d + cut, z)]
    verts = outline(15, 17, 2) + outline(22.5, 25.5, 23)
    faces = [tuple(reversed(range(8))), tuple(range(8, 16))]
    faces.extend((i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8))
    soften(mesh("Pata trapezoidal", parent, center, verts, faces, mat["plastic"]), 1.1, 3)
    box("Almohadilla de goma", parent, (center[0], center[1], 1), (28, 32, 2),
        mat["rubber"], .5)


def build_shell(model, root, mat):
    shell = assembly("01 · Bastidor y base", model, root)
    for x in (-75, 75):
        for y in (-176, 176):
            foot(shell, (x, y, 0), mat)

    base_center = (0, 0, 22)
    sheet("Bandeja inferior de acero", shell, base_center, 208, 420,
          [(-75, -178, 75, -47), (-75, 54, 75, 179)], 2, mat["shell"], XY)
    for y in (-112.5, 116.5):
        perforate("Filtro inferior extraíble", shell, (0, y, 21), (150, 130), 6.4,
                  .32, mat["mesh"], XY)
        frame("Guía del filtro", shell, (0, y, 20), 158, 139, 2.2, 5, mat["edge"], XY)

    # The panoramic front/left junction is supported by the steel above and below the glass.
    for x, y in ((99, -199), (99, 202), (-99, 202)):
        box("Montante del bastidor", shell, (x, y, 260), (9, 13, 428), mat["edge"], 1.2)
    for x in (-101, 101):
        box("Larguero de base", shell, (x, 0, 26), (8, 411, 12), mat["inset"], .9)
        box("Larguero de techo", shell, (x, 0, 477), (8, 403, 12), mat["shell"], .7)
    for y in (-204, 205):
        box("Travesaño bajo el vidrio", shell, (0, y, 109), (204, 9, 11), mat["edge"], .9)
        box("Perfil debajo del techo", shell, (0, y, 481.3), (204, 10, 11.4),
            mat["edge"], .9)
    box("Canal del panel lateral", shell, (-99.2, 0, 112), (9, 412, 9), mat["edge"], .7)

    side_lower = assembly("02 · Franja inferior perforada", model, root)
    left_axes = ((0, -1, 0), (0, 0, 1), (-1, 0, 0))
    perforate("Franja perforada lateral", side_lower, (-106, 0, 64), (417, 82),
              4.8, .36, mat["mesh"], left_axes)
    frame("Bordes plegados laterales", side_lower, (-104.7, 0, 64), 424, 89,
          2.2, 4, mat["shell"], left_axes)
    perforate("Franja perforada frontal", side_lower, (0, -211.85, 64), (204, 82),
              4.8, .36, mat["mesh"], XZ)
    frame("Bordes plegados frontales", side_lower, (0, -211.2, 64), 211.5, 89,
          2.2, 4, mat["shell"], XZ)
    box("Deflector detrás de la rejilla frontal", side_lower, (0, -202, 65),
        (201, 1.2, 77), mat["inset"], .45)
    box("Deflector detrás de la rejilla lateral", side_lower, (-97, 0, 65),
        (1.2, 398, 77), mat["inset"], .45)

    emblem = ((-9, -6.9), (-5.3, -6.9), (9, 6.9), (5.1, 6.9))
    emblem_other = ((5.1, -6.9), (9, -6.9), (-5.3, 6.9), (-9, 6.9))
    for profile in (emblem, emblem_other):
        extrude("Emblema X", side_lower, (0, -212.12, 62), profile, .7,
                mat["metal"], XZ, .22)

    front = assembly("03 · Cristal frontal", model, root)
    box("Vidrio frontal", front, (0, -210.35, 298.6), (211.65, 4, 377.2),
        mat["glass"], .7)
    box("Máscara inferior frontal", front, (0, -212.41, 117), (211.2, .15, 14),
        mat["mask"], .04)
    box("Máscara del montante frontal", front, (93, -212.41, 299), (25, .15, 366),
        mat["mask"], .04)
    box("Máscara superior frontal", front, (0, -212.41, 483), (211.2, .15, 9),
        mat["mask"], .04)

    glass_side = assembly("04 · Cristal lateral desmontable", model, root)
    box("Vidrio lateral izquierdo", glass_side, (-104, .30, 298.6), (4, 419.6, 377.2),
        mat["glass"], .72)
    for y, z, length, height in ((1, 117.5, 418, 15), (1, 482, 418, 10),
                                 (204, 298, 12, 372)):
        box("Máscara negra del cristal", glass_side, (-105.90, y, z),
            (.16, length, height), mat["mask"], .04)
    for y in (-169, 155):
        box("Pestaña de encaje", glass_side, (-101.25, y, 112.4), (4, 12, 8),
            mat["edge"], .5)

    right = assembly("05 · Panel derecho desmontable", model, root)
    sheet("Tapa lateral de acero", right, (104.6, 0, 253.5), 421.8, 461,
          [(-186, -167.5, -93, 162.5)], 1.4, mat["shell"], YZ)
    perforate("Ventilación lateral derecha", right, (104.55, -139.5, 251),
              (93, 330), 4.8, .35, mat["mesh"], YZ)
    for y in (-207.5, 208):
        box("Pliegue de tapa derecha", right, (104.4, y, 253.5), (2, 4, 460.5),
            mat["shell"], .55)
    for z in (38, 465):
        screw(right, (97.5, 210, z), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), mat, 4, 3)


def build_top(model, root, mat):
    roof = assembly("06 · Techo y filtro magnético", model, root)
    # Real opening under the removable filter, with a right-hand I/O strip.
    holes = [(-91, -187, 63, 192)]
    usb = [(83, -136, mat["plastic"]), (83, -56, mat["plastic"]), (83, -23, mat["usb"])]
    holes.extend((x - 4.3, y - 8.4, x + 4.3, y + 8.4) for x, y, _ in usb)
    for y in (-115, -95):
        holes.append((79.3, y - 3.7, 86.7, y + 3.7))
    sheet("Tapa superior con recortes de E/S", roof, (0, 0, 489.7), WIDTH, 423.4,
          holes, 2.3, mat["shell"], XY)
    for x, y, fill in usb:
        box("Carcasa USB-A", roof, (x, y, 486.0), (9.1, 17.6, 1.9), mat["metal"], .55)
        box("Receso USB-A", roof, (x, y, 487.1), (7.7, 15.9, .5), mat["dark"], .5)
        box("Lengüeta USB-A", roof, (x + 1.13, y, 488.1), (2.55, 12.2, .98), fill, .25)
        for offset in (-4, -1.4, 1.4, 4):
            box("Contacto", roof, (x + .7, y + offset, 488.66), (1.3, .53, .09),
                mat["gold"], .025)
    for y in (-115, -95):
        tube("Bisel jack 3.5 mm", roof, (83, y, 489.2), 3.6, 2.1, .6, mat["metal"], XY, 32)
        tube("Interior del jack", roof, (83, y, 486.7), 3.8, 0, 3.3, mat["dark"], XY, 32)

    for y, radius in ((-183, 8.3), (-157, 4.2), (-1, 4.4)):
        tube("Anillo de botón", roof, (83, y, 489.82), radius + .85, radius, .36,
             mat["dark"], XY, 48)
        tube("Botón de E/S", roof, (83, y, 489.83), radius -.28, 0, .33,
             mat["plastic"], XY, 48)
    tube("Símbolo de encendido", roof, (83, -183, 489.99), 3.05, 2.72, .02,
         mat["metal"], XY, 40)
    box("Trazo de encendido", roof, (83, -181.7, 490), (.45, 3.4, .03), mat["metal"], 0)
    for y in (-169, -174):
        tube("Indicador de estado", roof, (83, y, 489.87), 1.05, 0, .25,
             mat["accent"], XY, 20)

    top_filter = assembly("Filtro superior desmontable", model, roof)
    perforate("Tejido microperforado superior", top_filter, (-14, 2.5, 489.18),
              (154, 379), 4.7, .34, mat["mesh"], XY)
    frame("Marco del filtro magnético", top_filter, (-14, 2.5, 489.28),
          156, 381, .8, 1.5, mat["edge"], XY)
    for x in (-76, 57):
        box("Riel del radiador superior", roof, (x, 0, 481), (13, 390, 1.8), mat["tray"], .8)
        for y in range(-165, 166, 30):
            box("Ranura estampada del riel", roof, (x, y, 482), (3.6, 12, .45),
                mat["dark"], .65)


def build_rear(model, root, mat):
    rear = assembly("07 · Panel trasero y ranuras PCI", model, root)
    rear_axes = ((-1, 0, 0), (0, 0, 1), (0, 1, 0))
    cutouts = [(-82, 5, -36, 165), (-25, 29, 86, 155), (-64, -130, 53, 0),
               (-72, -223, 73, -140), (-82, 178, 85, 202)]
    sheet("Lámina trasera", rear, (0, 211.7, 247), 210, 468, cutouts, 1.5, mat["shell"], rear_axes)

    perforate("Rejilla de extracción trasera", rear, (-30.5, 212.05, 339),
              (111, 126), 5.8, .36, mat["mesh"], rear_axes)
    frame("Relieve del extractor", rear, (-30.5, 212.05, 339), 117, 131.5,
          .62, 3.1, mat["inset"], rear_axes)
    perforate("Escape pasivo superior", rear, (-1.5, 212.12, 437), (167, 24),
              5.1, .35, mat["mesh"], rear_axes)
    frame("Marco para la E/S de placa madre", rear, (59, 211.9, 332),
          52, 166, .85, 3.2, mat["tray"], rear_axes)

    pci = assembly("Siete tapas PCI ventiladas", model, rear)
    for i in range(7):
        z = 127.5 + i * 17.35
        perforate(f"Tapa PCI {i + 1}", pci, (8, 212.5, z), (104, 12),
                  4.35, .31, mat["mesh"], rear_axes)
        frame("Perfil de la tapa de expansión", pci, (8, 211.5, z), 110.5, 16,
              1.5, 2.0, mat["tray"], rear_axes)
        screw(pci, (-49, 211.9, z), rear_axes, mat, 1.8, .9)
    for x in (-71, -60):
        box("Retención vertical PCI", rear, (x, 211.45, 181), (4, 2, 127),
            mat["inset"], .7)
    frame("Marco de fuente ATX", rear, (-.5, 211.9, 65.5), 150, 89,
          1.1, 4, mat["edge"], rear_axes)
    for x, z in ((-71, 32), (-70, 97), (69, 30), (67, 102)):
        tube("Orificio de fijación ATX", rear, (x, 212, z), 2.75, 1.8, .8,
             mat["screw"], rear_axes, 24)
    for x in (-93, 92):
        for z in (36, 109, 268, 407, 468):
            screw(rear, (x, 211.9, z), rear_axes, mat, 2.2, 1)
    for x in (-81, 19):
        for z in (292, 385):
            screw(rear, (x, 211.95, z), rear_axes, mat, 2.05, 1)


def build_interior(model, root, mat):
    interior = assembly("08 · Interior y bandeja de placa madre", model, root)
    # Local u follows the depth of the chassis; v is vertical.
    tray_center = (73, 66, 287)
    openings = [(-63, -11, 121, 105), (-115, -97, -92, -22), (-115, 19, -92, 94),
                (12, 137, 66, 153), (-83, 137, -44, 153)]
    sheet("Bandeja de placa madre con acceso a CPU", interior, tray_center, 263, 329,
          openings, 1.5, mat["tray"], YZ)
    frame("Estampado del recorte de CPU", interior, (71.8, 95, 334),
          194, 123, 1.7, 4, mat["inset"], YZ)
    for y, z in ((-37.5, 227.5), (-37.5, 343.5)):
        frame("Estampado del paso de cables", interior, (71.8, y, z),
              27, 79, 1.2, 2.3, mat["inset"], YZ)

    for y in (3, 88):
        box("Relieve de la bandeja", interior, (71.5, y, 222), (2.5, 53, 99),
            mat["inset"], 3.2)
        for z in (181, 262):
            for dy in (-19, 19):
                tube("Perforación para soporte de 2.5 pulgadas", interior,
                     (69.8, y + dy, z), 1.7, .85, .72, mat["dark"], FAN_SIDE, 20)
    for y, z in [(-48, 151), (36, 151), (158, 151), (-48, 253),
                 (189, 253), (-48, 404), (36, 404), (158, 404), (189, 373)]:
        tube("Separador de placa madre", interior, (67.4, y, z), 2.4, 1.1,
             7.5, mat["gold"], FAN_SIDE, 6)
    for y in (-60, -31, 14, 62, 105, 158, 191):
        for z in (145, 416):
            box("Anclaje para brida", interior, (70.9, y, z), (2.4, 9, 2.4),
                mat["edge"], .55)

    radiator = assembly("Soporte lateral para dos ventiladores", model, interior)
    for y in (-201.5, -76):
        box("Riel lateral estampado", radiator, (76, y, 293), (4, 12, 272),
            mat["tray"], .85)
    for z in (160, 292, 425):
        box("Puente del soporte lateral", radiator, (76, -139, z), (3.5, 140, 9),
            mat["inset"], .85)
    for z in (171, 410):
        for y in (-191.5, -85.5):
            screw(radiator, (74.6, y, z), FAN_SIDE, mat, 2.15, 1.05)

    shroud = assembly("Cubierta de la fuente y jaula de discos", model, interior)
    deck_holes = [(-67, y - 55.5, 48, y + 55.5) for y in (-127, -5, 117)]
    deck_holes += [(57, -76, 82, -17), (57, 48, 82, 101)]
    sheet("Cubierta de fuente con tres posiciones de 120 mm", shroud, (0, 0, 114),
          192, 405, deck_holes, 1.6, mat["tray"], XY)
    for y in (-127, -5, 117):
        perforate("Malla del soporte inferior", shroud, (-9.5, y, 113.75),
                  (115, 111), 6.4, .37, mat["mesh"], XY)
        for x in (-62, 44):
            for dy in (-51.5, 51.5):
                tube("Orificio de ventilador inferior", shroud, (x, y + dy, 114.18),
                     2.35, 1.75, .29, mat["inset"], XY, 20)

    for x in (-53, 53):
        box("Lateral de jaula de discos", shroud, (x, -124, 63), (1.6, 119, 61),
            mat["inset"], 1)
    for z in (43, 82):
        frame("Bandeja extraíble SSD o HDD", shroud, (0, -124, z), 101, 119, 2.3,
              8, mat["tray"], XY)
        box("Tirador de bandeja", shroud, (0, -67, z), (33, 8, 5.5),
            mat["plastic"], 1)
    for x in (-59, 59):
        box("Apoyo de fuente con goma", shroud, (x, 127, 26), (14, 133, 3.8),
            mat["rubber"], .85)


def fan_frame(parent, center, axes, material):
    # Square G20A frame with clipped corners and a circular duct.
    steps = 64
    verts = []
    for z, square in ((-12.5, True), (-12.5, False), (12.5, True), (12.5, False)):
        for i in range(steps):
            angle = tau * i / steps
            u, v = cos(angle), sin(angle)
            radius = 55.4
            if square:
                radius = min(59.8 / max(abs(u), abs(v)), 73.5 / (abs(u) + abs(v)))
            verts.append((radius * u, radius * v, z))
    faces = []
    for i in range(steps):
        j = (i + 1) % steps
        a, b, c, d = i, steps + i, steps * 2 + i, steps * 3 + i
        e, f, g, h = j, steps + j, steps * 2 + j, steps * 3 + j
        faces.extend(((a, e, g, c), (b, d, h, f), (c, g, h, d), (a, b, f, e)))
    return soften(mesh("Marco G20A de 120 mm", parent, center, verts, faces, material, axes),
                  .85, 3)


def fan_blades(parent, center, axes, mat, phase, reverse):
    # Lofted blade surfaces with camber, sweep, thickness and separate tips.
    vertices, faces = [], []
    rows, cols = 7, 8
    for blade in range(9):
        base = len(vertices)
        theta = tau * blade / 9
        for layer in (-1, 1):
            for rstep in range(rows):
                s = rstep / (rows - 1)
                r = 17.5 + s * 35.2
                for cstep in range(cols):
                    t = cstep / (cols - 1)
                    angle = theta + (1 if reverse else -1) * (
                        .54 * s ** 1.36 + (t - .5) * (.44 + .18 * sin(pi * s)))
                    height = -3.5 + 7.8 * t + 2.1 * sin(pi * t) * (1 - .44 * s)
                    vertices.append((r * cos(angle), r * sin(angle), height + layer * .58))

        layer_size = rows * cols
        for layer in range(2):
            for r in range(rows - 1):
                for c in range(cols - 1):
                    i = base + layer * layer_size + r * cols + c
                    quad = (i, i + cols, i + cols + 1, i + 1)
                    faces.append(quad if bool(layer) == reverse else quad[::-1])
        outline = [*range(cols), *range(2 * cols - 1, layer_size, cols),
                   *range(layer_size - 2, layer_size - cols - 1, -1),
                   *range(layer_size - 2 * cols, 0, -cols)]
        for a, b in zip(outline, outline[1:] + outline[:1]):
            face = (base + a, base + b, base + b + layer_size, base + a + layer_size)
            faces.append(face[::-1] if reverse else face)
    mesh("Nueve aspas curvadas", parent, center, vertices, faces, mat["blade"], axes,
         smooth=True, angular_phase=phase)


def add_fan(model, fans, name, center, axes, mat, phase, reverse=True):
    fan = assembly(name, model, fans)
    fan_frame(fan, center, axes, mat["plastic"])
    for sign in (-1, 1):
        ring_center = point((0, 0, sign * 9.4), axes, center)
        tube("Difusor ARGB", fan, ring_center, 55.0, 51.2, 2.5, mat["led"],
             axes, 80, phase)
        trim_center = point((0, 0, sign * 12.85), axes, center)
        tube("Borde de difusor", fan, trim_center, 56.1, 55.1, .95,
             mat["plastic"], axes, 80)
        for x in (-52.6, 52.6):
            for y in (-52.6, 52.6):
                hole = point((x, y, 12.65 * sign), axes, center)
                tube("Buje antivibración", fan, hole, 4.95, 2.02, 1,
                     mat["rubber"], axes, 24)
                if sign > 0:
                    screw(fan, point((x, y, 12.9), axes, center), axes, mat, 1.75, .6)
    for side in (-1, 1):
        for x in (-59.55, 59.55):
            pos = point((x, 0, 7.3 * side), axes, center)
            box("Difusor del canto G20A", fan, pos, (1.05, 81, 1.32),
                mat["accent"], .37, axes)
    fan_blades(fan, center, axes, mat, phase, reverse)
    tube("Cubo del rotor", fan, center, 19.2, 0, 20.4, mat["hub"], axes, 64)
    for z in (-10.5, 10.5):
        tube("Etiqueta del rotor", fan, point((0, 0, z), axes, center),
             13.7, 0, .5, mat["edge"], axes, 48)
        tube("Aro satinado del rotor", fan, point((0, 0, z * 1.02), axes, center),
             14.0, 13.3, .42, mat["screw"], axes, 48)
    for angle in (.25, 2.32, 4.38):
        axis_u = (cos(angle), sin(angle), 0)
        axis_v = (-sin(angle), cos(angle), 0)
        spoke_axes = tuple(point(v, axes) for v in (axis_u, axis_v, (0, 0, 1)))
        spoke_center = point((35 * cos(angle), 35 * sin(angle), -11.25), axes, center)
        box("Brazo de soporte del motor", fan, spoke_center, (43, 4.0, 2.5),
            mat["plastic"], .9, spoke_axes)


def build_fans(model, root, mat):
    cooling = assembly("09 · Seis ventiladores G20A ARGB", model, root)
    for i, y in enumerate((-128.5, -8, 112.5)):
        add_fan(model, cooling, f"G20A Reverse · techo {i + 1}",
                (-9, y, 465.8), FAN_TOP, mat, .11 * i)
    for i, z in enumerate((232, 354)):
        add_fan(model, cooling, f"G20A Reverse · lateral {i + 1}",
                (62.5, -139, z), FAN_SIDE, mat, .19 + .14 * i)
    add_fan(model, cooling, "G20A · extractor trasero",
            (-30.5, 197.7, 339), XZ, mat, .42, reverse=False)


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def studio(scene, container):
    rig = assembly("Estudio · solo Blender", container)
    floor = pbr("Fondo de estudio", (.16, .19, .23, 1), 0, .7)
    segments = 80
    profile = [(1800 + 760 * sin(a * pi / 20), 759 - 760 * cos(a * pi / 20))
               for a in range(11)] + [(2560, 5200)]
    verts = [(r * cos(i * tau / segments), r * sin(i * tau / segments), z)
             for r, z in profile for i in range(segments)]
    faces = [tuple(range(segments))]
    for layer in range(len(profile) - 1):
        offset = layer * segments
        for i in range(segments):
            j = (i + 1) % segments
            faces.append((offset + i, offset + i + segments,
                          offset + j + segments, offset + j))
    mesh("Ciclorama sin horizonte", rig, (0, 0, 0), verts, faces, floor, smooth=True)

    def light(name, location, target, power, size, color, reflections=False):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = power
        data.shape = "RECTANGLE"
        data.size, data.size_y = size
        data.color = color
        data.specular_factor = .20 if reflections else .025
        data.transmission_factor = 0
        obj = bpy.data.objects.new(name, data)
        container.objects.link(obj)
        obj.location = location
        obj.visible_glossy = reflections
        obj.visible_transmission = False
        aim(obj, target)

    light("Luz principal", (-.38, -.15, 1.07), (0, 0, .22), 32, (.68, .58), (.97, .98, 1))
    light("Contorno superior", (.53, .35, .67), (0, 0, .25), 16, (.23, .48),
          (.87, .94, 1), reflections=True)
    light("Relleno frontal", (.56, -.78, .43), (0, 0, .20), 14, (.62, .46), (1, .96, .90))
    light("Luz de detalle trasero", (-.73, .55, .54), (0, 0, .20), 13, (.47, .53), (.86, .93, 1))
    light("Rebote del fondo", (0, .75, .92), (0, 1.75, .04), 44, (1.4, .8), (.78, .87, 1))
    light("Relleno suave de la bandeja", (-.082, .02, .30), (.073, .059, .28),
          .70, (.18, .22), (.93, .96, 1))

    def camera(name, position, lens):
        data = bpy.data.cameras.new(name)
        data.lens = lens
        obj = bpy.data.objects.new(name, data)
        container.objects.link(obj)
        obj.location = position
        aim(obj, (0, 0, .239))
        return obj

    scene.world = bpy.data.worlds.new("Ambiente de estudio")
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes.get("Background")
    ambient.inputs["Color"].default_value = (.38, .44, .54, 1)
    ambient.inputs["Strength"].default_value = .27
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 9
    scene.cycles.transmission_bounces = 8
    cameras = (
        camera("Frente y lateral panorámico", (-.86, -.90, .282), 66),
        camera("Trasera y panel derecho", (.75, .96, .705), 65),
    )
    scene.camera = cameras[0]
    return cameras


def validate_bounds(scene, model):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    corners = [obj.matrix_world @ Vector(corner) for item in model.objects
               if item.type == "MESH" for obj in (item.evaluated_get(depsgraph),)
               for corner in obj.bound_box]
    extents = [(max(v[i] for v in corners) - min(v[i] for v in corners)) / MM
               for i in range(3)]
    if any(abs(actual - reference) > 0.2 for actual, reference in zip(
            extents, (WIDTH, DEPTH, HEIGHT))):
        raise ValueError(f"Bounding box is outside the expected dimensions: {extents}")
    print(f"Dimensiones del modelo en mm (X, Y, Z): {extents}", flush=True)
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.length_unit = "MILLIMETERS"


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", type=Path)
    parser.add_argument("--render-dir", type=Path)
    parser.add_argument("--draft", action="store_true")
    return parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


def main():
    args = arguments()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    model = collection("Alphard · modelo")
    lights = collection("Estudio · luces y cámaras")
    root = assembly("Xigmatek Alphard E-ATX · EN43802", model)
    root["SKU"] = "EN43802"
    root["Medidas exteriores (mm), largo × ancho × alto"] = [DEPTH, WIDTH, HEIGHT]
    root["Referencia"] = "https://www.xigmatek.com/product/alphard/"
    mat = make_materials()
    build_shell(model, root, mat)
    build_top(model, root, mat)
    build_rear(model, root, mat)
    build_interior(model, root, mat)
    build_fans(model, root, mat)

    cameras = studio(scene, lights)
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1140
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.resolution_percentage = 62 if args.draft else 100
    scene.cycles.samples = 16 if args.draft else 64
    bpy.context.view_layer.update()
    validate_bounds(scene, model)

    if args.model_dir:
        destination = args.model_dir.resolve()
        destination.mkdir(parents=True, exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        for item in lights.objects:
            item.hide_set(True)
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type == "VIEW_3D":
                    view = area.spaces.active
                    view.region_3d.view_location = (0, 0, .24)
                    view.region_3d.view_distance = 1.03
                    view.region_3d.view_rotation = cameras[0].rotation_euler.to_quaternion()
                    view.shading.color_type = "MATERIAL"
        bpy.ops.wm.save_as_mainfile(filepath=str(destination / "Xigmatek Alphard E-ATX.blend"),
                                    compress=True)
        for obj in model.objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = root
        bpy.ops.export_scene.gltf(filepath=str(destination / "Xigmatek Alphard E-ATX.glb"),
                                  export_format="GLB", use_selection=True, export_extras=True,
                                  export_apply=True, export_cameras=False, export_lights=False)

    if args.render_dir:
        destination = args.render_dir.resolve()
        destination.mkdir(parents=True, exist_ok=True)
        for camera, name in zip(cameras, ("Alphard - Frente y lateral.png", "Alphard - Trasera.png")):
            scene.camera = camera
            scene.render.filepath = str(destination / name)
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
