"""Mount the documented PC-2027 hardware in the Alphard, with its lower intake pair."""
import argparse
import importlib.util
from math import cos, pi, sin, tau
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

MM = .001
sys.dont_write_bytecode = True


def load_case_tools(path):
    spec = importlib.util.spec_from_file_location("alphard_case", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def bounds(root):
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(corner)
              for obj in [root, *root.children_recursive] if obj.type == "MESH"
              for corner in obj.bound_box]
    return (Vector(min(point[i] for point in points) for i in range(3)),
            Vector(max(point[i] for point in points) for i in range(3)))


def nested(parent, name):
    return next(obj for obj in [parent, *parent.children_recursive] if obj.name.startswith(name))


def remove_group(parent):
    for child in reversed(parent.children_recursive):
        bpy.data.objects.remove(child, do_unlink=True)
    bpy.data.objects.remove(parent, do_unlink=True)


def palette():
    names = {
        "shell": "Acero negro · pintura al polvo",
        "edge": "Acero negro · bordes",
        "tray": "Acero negro · interior",
        "inset": "Acero negro · estampados",
        "mesh": "Malla negra perforada",
        "metal": "Acero cepillado",
        "screw": "Acero pavonado · tornillería",
        "dark": "Cavidades",
        "hub": "Polímero negro · cubos",
        "plastic": "Polímero negro",
        "rubber": "Goma antideslizante",
        "gold": "Latón · separadores",
        "blade": "ARGB · aspas esmeriladas",
        "led": "ARGB · aro difusor",
        "accent": "LED azul hielo",
    }
    return {key: bpy.data.materials[name] for key, name in names.items()}


def update_rear(base, model, root, mat):
    remove_group(nested(root, "07 · Panel trasero"))
    rear = base.assembly("07 · Panel trasero y ranuras PCI", model, root)
    axes = ((-1, 0, 0), (0, 0, 1), (0, 1, 0))
    # Horizontal PCI pitch is shared by the chassis and the old GPU bracket.
    pitch, first = 20.32, 134.8
    cutouts = [
        (-73, 19, -26, 180),  # Rear I/O, with the board on its existing standoffs.
        (-25, 29, 86, 155),
        (-70, first - 8 - 247, 53, first + 6 * pitch + 8 - 247),
        (-73, -223, 73, -137),
        (-82, 195, 85, 216),
    ]
    base.sheet("Lámina trasera", rear, (0, 211.7, 247), 210, 468,
               cutouts, 1.5, mat["shell"], axes)
    base.perforate("Rejilla de extracción trasera", rear, (-30.5, 212.05, 339),
                   (111, 126), 5.8, .36, mat["mesh"], axes)
    base.frame("Relieve del extractor", rear, (-30.5, 212.05, 339), 117, 131.5,
               .62, 3.1, mat["inset"], axes)
    base.perforate("Escape pasivo superior", rear, (-1.5, 212.12, 452.5), (167, 21),
                   5.1, .35, mat["mesh"], axes)
    base.frame("Marco para la E/S de placa madre", rear, (49.5, 211.9, 346.5),
               52, 166, .85, 2.5, mat["inset"], axes)
    pci = base.assembly("Tapas PCI libres", model, rear)
    for i in (0, 1, 2, 3, 6):
        z = first + i * pitch
        base.perforate(f"Tapa PCI {i + 1}", pci, (8, 212.32, z),
                       (113, 13), 4.35, .31, mat["mesh"], axes)
        base.frame("Perfil de la tapa de expansión", pci, (8, 211.5, z),
                   120, 18.8, 1.5, 2.2, mat["tray"], axes)
        base.screw(pci, (-51.5, 211.9, z), axes, mat, 1.8, .9)
    base.box("Retención vertical PCI", rear, (-56, 211.35, 195.5), (4, 2, 140),
             mat["inset"], .65)
    base.frame("Marco de fuente ATX", rear, (0, 211.9, 67), 150, 89,
               1.1, 3, mat["edge"], axes)
    for x, z in ((-70, 34), (-70, 103), (69, 31), (67, 104)):
        base.screw(rear, (x, 211.9, z), axes, mat, 2.2, .9)
    for x in (-93, 92):
        for z in (36, 110, 273, 407, 468):
            base.screw(rear, (x, 211.9, z), axes, mat, 2.2, .9)
    return rear


def update_lower_bay(base, model, root, mat):
    interior = nested(root, "08 · Interior")
    for item in list(root.children_recursive):
        if item.name.startswith("Deflector detrás de la rejilla"):
            bpy.data.objects.remove(item, do_unlink=True)
    for item in list(interior.children_recursive):
        if item.name.startswith(("Separador de placa madre", "Lateral de jaula de discos",
                                 "Guía de SSD", "Bandeja extraíble SSD", "Tirador de bandeja")):
            bpy.data.objects.remove(item, do_unlink=True)
        elif item.name.startswith(("Bandeja de placa madre", "Estampado", "Relieve de la bandeja",
                                   "Anclaje para brida", "Perforación para soporte")):
            item.location.x += 4.8 * MM
    shroud = nested(interior, "Cubierta de la fuente y jaula")
    bay = base.assembly("Soportes de discos en el centro inferior", model, shroud)
    for x in (-52.5, 52.5):
        for y in (-77, 17):
            base.box("Soporte vertical de la jaula", bay, (x, y, 59), (1.7, 8, 65),
                     mat["inset"], .65)
        for height in (33, 62, 91):
            base.box("Riel de la jaula centrada", bay, (x, -30, height), (2, 105, 5),
                     mat["inset"], .65)
    for z in (32.6, 61.3):
        base.frame("Bandeja inferior de almacenamiento", bay, (0, -35, z),
                   101.5, 102, 2.2, 7.5, mat["tray"], base.XY)
    for x in (-27, 27):
        base.box("Soporte del SSD superior", bay, (x, -27, 112.4),
                 (8, 103, 3), mat["tray"], .7)
        for y in (-63, 10):
            base.screw(bay, (x, y, 111), base.FAN_TOP, mat, 1.85, .9)


def acrylic_frame(base, parent, center, material):
    steps = 64
    vertices = []
    for z, square in ((-12.5, True), (-12.5, False), (12.5, True), (12.5, False)):
        for i in range(steps):
            angle = tau * i / steps
            x, y = cos(angle), sin(angle)
            radius = min(59.8 / max(abs(x), abs(y)), 107 / (abs(x) + abs(y))) if square else 55.4
            vertices.append((radius * x, radius * y, z))
    faces = []
    for i in range(steps):
        j = (i + 1) % steps
        a, b, c, d = i, steps + i, steps * 2 + i, steps * 3 + i
        e, f, g, h = j, steps + j, steps * 2 + j, steps * 3 + j
        faces.extend(((a, e, g, c), (b, d, h, f), (c, g, h, d), (a, b, f, e)))
    base.soften(base.mesh("Marco de acrílico rojo", parent, center, vertices, faces, material), 1.0, 3)


def color_fans(base, model, root, mat):
    color = bpy.data.images["Espectro ARGB"]
    row = []
    for i in range(256):
        red = .83 + .17 * (1 - abs(2 * i / 256 - 1))
        row.extend((red, .041 + .065 * (i / 256), .017, 1))
    color.pixels.foreach_set(row * 4)
    color.pack()
    shader = mat["accent"].node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (.65, .027, .012, 1)
    shader.inputs["Emission Color"].default_value = (1, .04, .009, 1)
    mat["accent"].name = "ARGB · difusor rojo"

    # Shift the side fan assembly towards the front glass, matching the reference photos.
    for number in (1, 2):
        nested(root, f"G20A Reverse · lateral {number}").location.y -= 6 * MM

    intake = base.assembly("Ventiladores adicionales · entrada inferior", model, root)
    acrylic = base.pbr("Acrílico rojo · ventiladores inferiores", (.75, .18, .10, 1), 0, .13)
    shader = acrylic.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Transmission Weight"].default_value = .75
    shader.inputs["Emission Color"].default_value = (.31, .012, .004, 1)
    shader.inputs["Emission Strength"].default_value = .22
    warm = base.pbr("ARGB · LEDs de las esquinas", (.87, .06, .012, 1), .02, .22)
    shader = warm.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Emission Color"].default_value = (1, .08, .009, 1)
    shader.inputs["Emission Strength"].default_value = 2.8
    for label, height in (("superior", 127), ("inferior", 37)):
        group = base.assembly(f"Extra rojo · entrada {label}", model, intake)
        center = (-9.5, -145, height)
        acrylic_frame(base, group, center, acrylic)
        base.fan_blades(group, center, base.XY, mat, .2, True)
        base.tube("Cubo del rotor", group, center, 19.2, 0, 20.4, mat["hub"], base.XY, 64)
        for x in (-52.6, 52.6):
            for y in (-52.6, 52.6):
                base.tube("LED rojo de esquina", group, (center[0]+x, center[1]+y, height+12.5),
                          2.4, 0, .7, warm, base.XY, 20)
                base.screw(group, (center[0]+x, center[1]+y, height+12.8), base.XY,
                           mat, 1.45, .65)
        base.tube("Difusor rojo superior", group, (center[0], center[1], height+11.7),
                  55.2, 52.8, 1.4, mat["led"], base.XY, 64, .12)


COMMON = Matrix.Translation(Vector((31.2, 50.2, 131.8)) * MM) @ Matrix.Rotation(-pi / 2, 4, "Z")
PARTS = {
    "ASUS PRIME": "10 · ASUS PRIME B550M-A AC · micro-ATX",
    "AMD Ryzen": "11 · AMD Ryzen 5 5600X · AM4",
    "Kingston HyperX 8 GB · 1": "12 · Kingston HyperX 8 GB · 1",
    "Kingston HyperX 8 GB · 2": "13 · Kingston HyperX 8 GB · 2",
    "Patriot Signature": "14 · Patriot Signature 16 GB",
    "Kioxia BG6": "15 · Kioxia BG6 512 GB · NVMe M.2",
    "GameMax Gamma": "16 · GameMax Gamma 500 Green · disipador AM4",
    "Gigabyte Radeon": "17 · Gigabyte Radeon RX 9070 GRE · GAMING OC 12G",
    "Xilence Performance": "18 · Xilence Performance X+ 750 W · fuente ATX",
    "Western Digital Blue": "19 · Western Digital Blue 1 TB · HDD central",
    "Crucial MX100": "20 · Crucial MX100 256 GB · debajo del HDD",
    "Crucial BX500": "21 · Crucial 960 GB · anclado bajo la cubierta",
}


def centered(obj, orientation, target_x, target_y, *, bottom=None, rear=None, top=None):
    obj.matrix_world = orientation @ obj.matrix_world
    low, high = bounds(obj)
    center = (low + high) / 2
    delta = Vector((0, 0, 0))
    if target_x is not None:
        delta.x = target_x * MM - center.x
    if target_y is not None:
        delta.y = target_y * MM - center.y
    if bottom is not None:
        delta.z = bottom * MM - low.z
    if top is not None:
        delta.z = top * MM - high.z
    if rear is not None:
        delta.y = rear * MM - high.y
    obj.matrix_world = Matrix.Translation(delta) @ obj.matrix_world


def load_hardware(model, root, old_path):
    existing = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(old_path), import_pack_images=True)
    imported = set(bpy.data.objects) - existing
    old_root = next(obj for obj in imported if obj.name.startswith("ESGaming EBOX270-D1"))
    selection = {}
    for prefix, label in PARTS.items():
        obj = next(child for child in old_root.children if child.name.startswith(prefix))
        world = obj.matrix_world.copy()
        obj.parent = root
        obj.matrix_world = world
        obj.name = label
        selection[prefix] = obj
        for item in [obj, *obj.children_recursive]:
            imported.discard(item)
            if model not in item.users_collection:
                model.objects.link(item)
            for container in list(item.users_collection):
                if container != model:
                    container.objects.unlink(item)
    for obj in imported:
        bpy.data.objects.remove(obj, do_unlink=True)

    default_rotation = Matrix.Rotation(-pi / 2, 4, "Z")
    vertical_to_horizontal = Matrix.Rotation(pi / 2, 4, "Y") @ default_rotation
    for prefix, obj in selection.items():
        if prefix == "Xilence Performance":
            centered(obj, vertical_to_horizontal, 0, None, bottom=26.7, rear=211.3)
        elif prefix == "Western Digital Blue":
            centered(obj, vertical_to_horizontal, 0, -35.5, bottom=62.5)
        elif prefix == "Crucial MX100":
            centered(obj, vertical_to_horizontal, 0, -32, bottom=34)
        elif prefix == "Crucial BX500":
            centered(obj, vertical_to_horizontal, 3, -26, top=111)
        else:
            obj.matrix_world = COMMON @ obj.matrix_world
        low, high = bounds(obj)
        print(f"{obj.name}: {tuple(round(p/MM, 1) for p in low)} → {tuple(round(p/MM, 1) for p in high)}", flush=True)
    return selection


def cable(base, parent, label, points, radius, material):
    data = bpy.data.curves.new(label, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 12
    data.bevel_depth = radius * MM
    data.bevel_resolution = 3
    path = data.splines.new("BEZIER")
    path.bezier_points.add(len(points) - 1)
    for point, coordinates in zip(path.bezier_points, points):
        point.co = Vector(coordinates) * MM
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(label, data)
    parent.users_collection[0].objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(material)
    obj.select_set(True)
    return obj


def add_cables(base, model, root, mat):
    cables = base.assembly("22 · Cableado · PCIe, ATX, EPS y SATA", model, root)
    bpy.ops.object.select_all(action="DESELECT")
    gpu_path = [(-60, 2, 246), (-67, 13, 235), (-66, 32, 191), (-64, 49, 140),
                (-51, 47, 121), (61, 60, 121), (68, 60, 109), (38, 69, 67)]
    for displacement in (-4, 4):
        points = [(x, y + displacement, z) for x, y, z in gpu_path]
        cable(base, cables, "Alimentación PCIe de la Radeon", points, 2.4, mat["rubber"])
    others = (
        ("ATX 24 pines", [(70,-44,324),(69,-54,330),(83,-57,335),(92,-38,323),(93,19,297),(91,52,180),(80,63,108),(35,59,76)], 3.6),
        ("EPS 8 pines", [(65,149,410),(69,152,438),(82,128,438),(94,116,404),(94,103,236),(87,67,108),(33,56,82)], 2.7),
        ("SATA HDD y SSD", [(24,-34,73),(28,12,77),(49,62,78),(67,71,92),(89,73,173),(89,40,191),(72,-34,233)], 1.65),
    )
    for name, coords, size in others:
        cable(base, cables, name, coords, size, mat["rubber"])
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.convert(target="MESH")


def aim(object_, point):
    object_.rotation_euler = (Vector(point) - object_.location).to_track_quat("-Z", "Y").to_euler()


def render_scenes(output, root, scene, draft):
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1140
    scene.render.resolution_percentage = 60 if draft else 100
    scene.cycles.samples = 14 if draft else 48
    scene.cycles.use_denoising = True
    primary = scene.camera
    primary.location = (-.85, -.91, .413)
    aim(primary, (0, 0, .238))
    scene.render.filepath = str(output / "Alphard - Montaje.png")
    bpy.ops.render.render(write_still=True)
    hidden = [nested(root, "04 · Cristal lateral"), nested(root, "02 · Franja inferior")]
    saved = {item: item.hide_render for group in hidden for item in [group, *group.children_recursive]}
    for item in saved:
        item.hide_render = True
    primary.location = (-.74, -.26, .255)
    primary.data.lens = 62
    aim(primary, (0, -.018, .115))
    scene.render.filepath = str(output / "Alphard - Discos y entradas.png")
    bpy.ops.render.render(write_still=True)
    for item, state in saved.items():
        item.hide_render = state


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case", type=Path, required=True)
    parser.add_argument("--old", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--draft", action="store_true")
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    case = options.case.resolve()
    base = load_case_tools(case.parent / "generar_modelo.py")
    output = options.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(case))
    model = bpy.data.collections["Alphard · modelo"]
    root = next(item for item in model.objects if item.parent is None)
    mat = palette()
    update_rear(base, model, root, mat)
    update_lower_bay(base, model, root, mat)
    color_fans(base, model, root, mat)
    hardware = load_hardware(model, root, options.old.resolve())
    add_cables(base, model, root, mat)
    board_lo, board_hi = bounds(hardware["ASUS PRIME"])
    card_lo, card_hi = bounds(hardware["Gigabyte Radeon"])
    cooler_lo, _ = bounds(hardware["GameMax Gamma"])
    assert card_hi.x < .070 and card_lo.x > -.101
    assert cooler_lo.x > -.101
    assert board_hi.z < .445 and board_lo.z > .15

    scene = bpy.context.scene
    scene.camera.location = (-.85, -.91, .413)
    aim(scene.camera, (0, 0, .238))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "PC-2027 - Alphard montado.blend"), compress=True)
    for item in model.objects:
        item.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=str(output / "PC-2027 - Alphard montado.glb"),
                              export_format="GLB", use_selection=True, export_extras=True,
                              export_apply=True, export_cameras=False, export_lights=False)
    render_scenes(output, root, scene, options.draft)


if __name__ == "__main__":
    main()
