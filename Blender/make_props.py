"""Run with Blender -b --factory-startup -P make_props.py -- OUTPUT_DIRECTORY."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.length_unit = "METERS"
scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.55, 0.62, 0.72)
scene.view_settings.view_transform = "Standard"
bpy.context.preferences.filepaths.save_version = 0
pi = math.pi
quarter = pi / 2


def paint(name, rgb, metallic=0, roughness=0.55):
    def linear(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    rgba = tuple(linear(c / 255.0) for c in bytes.fromhex(rgb)) + (1.0,)
    material = bpy.data.materials.new(name)
    material.diffuse_color = rgba
    material.metallic = metallic
    material.roughness = roughness
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return material


steel = paint("Brushed steel", "b7c3c6", 0.52, 0.32)
iron = paint("Forged iron", "414248", 0.38)
brass = paint("Brass", "ce8942", 0.44, 0.36)
black = paint("Tar black", "191b22")
orange = paint("Orange webbing", "eb5b10")
teal = paint("Peacock enamel", "048a87", 0.14, 0.26)
deep = paint("Deep enamel", "065452", 0.14, 0.27)
yellow = paint("Mango yellow", "ffba19")
white = paint("Cream enamel", "fff3ce")
red = paint("Vermilion", "cf351b")
blue = paint("Indigo", "184b76", 0.13)
ochre = paint("Weathered amber", "eba11c", 0.09)
rust = paint("Oxide", "834229")
woods = [paint("Cedar %02d" % i, c) for i, c in enumerate(
    ["a05b32", "c9783d", "ad6331", "d69451", "764124", "e0a15e"])]


def part(name, vertices, faces, material, position=(0, 0, 0), bevel=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.parent = root
    obj.location = position
    mesh.materials.append(material)
    if bevel:
        edge = obj.modifiers.new("Edge roundover", "BEVEL")
        edge.width = bevel
        edge.segments = 2
        edge.harden_normals = True
        normal = obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        normal.keep_sharp = True
    return obj


def panel(name, xy, thickness, mat, position, bevel=0):
    """Extrude in local Z. Rotate +90 on X to face the viewer at -Y."""
    area = sum(x * b - y * a for (x, y), (a, b) in zip(xy, xy[1:] + xy[:1]))
    if area < 0:
        xy = xy[::-1]
    n = len(xy)
    points = [(x, y, z) for z in (-thickness / 2, thickness / 2) for x, y in xy]
    faces = [tuple(reversed(range(n))), tuple(range(n, n * 2))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, j + n, i + n))
    return part(name, points, faces, mat, position, bevel)


def board(name, points, thickness, mat, position, bevel=0):
    obj = panel(name, points, thickness, mat, position, bevel)
    obj.rotation_euler.x = quarter
    return obj


def box(name, position, size, mat, bevel=0):
    a, b, h = size[0] / 2, size[1] / 2, size[2]
    return panel(name, [(-a, -b), (a, -b), (a, b), (-a, b)], h, mat, position, bevel)


def turned(name, profile, mat, position=(0, 0, 0), sides=32):
    points = []
    for radius, height in profile:
        for j in range(sides):
            angle = 2 * pi * j / sides
            points.append((radius * math.cos(angle), radius * math.sin(angle), height))
    faces = []
    for level in range(len(profile) - 1):
        base = sides * level
        for j in range(sides):
            a, b = base + j, base + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces += [tuple(reversed(range(sides))), tuple(range(len(points) - sides, len(points)))]
    obj = part(name, points, faces, mat, position)
    if sides >= 16:
        for poly in obj.data.polygons:
            poly.use_smooth = abs(poly.normal.z) < 0.95
    return obj


def disc(name, position, radius, height, mat, count=24, axis="Z"):
    obj = turned(name, [(radius, -height / 2), (radius, height / 2)], mat, position, count)
    if axis == "X":
        obj.rotation_euler.y = quarter
    if axis == "Y":
        obj.rotation_euler.x = quarter
    return obj


def bolt(position, radius, axis="Y", mat=steel):
    disc("Fastener", position, radius, radius * 0.47, mat, 8, axis)


def crate():
    box("Shadow between boards", (0, 0, .3), (.71, .50, .53), woods[4])
    for sign in [-1, 1]:
        for i in range(5):
            z = .092 + .104 * i
            box("Front board", (0, sign*.258, z), (.72, .024, .1015), woods[i % 3], .002)
            box("Side board", (sign*.358, 0, z), (.024, .51, .1015), woods[(i+1) % 3], .002)
            for k in range(2):
                x = (i * .173 + k * .257) % .44 - .22
                grain = [(-.072, 0), (.054, -.0016), (.083, .0004), (-.01, .0025)]
                board("Timber streak", grain, .001, woods[4 if k else 3],
                      (x, sign*.2702, z + (k-.5)*.039))
        for i in range(6):
            box("Lid slat", ((i-2.5)*.111, 0, .3+sign*.284), (.108, .456, .025), woods[i % 3], .002)
        for z in [.035, .565]:
            box("Front rail", (0, sign*.282, z), (.8, .036, .07), woods[3], .004)
            box("End rail", (sign*.382, 0, z), (.036, .528, .07), woods[1], .003)
            for x in [-.36, .36]:
                box("Corner plate", (x, sign*.301, z), (.071, .005, .061), iron, .002)
                for dx in [-.017, .017]:
                    bolt((x+dx, sign*.305, z), .006)
        for side in [-1,1]:
            box("Post", (side*.365, sign*.265, .3), (.07, .07, .463), woods[3], .004)
            for z in [.105,.495]:
                bolt((side*.365, sign*.301, z), .007)
        board("Diagonal brace", [(-.33,.07),(-.226,.07),(.33,.53),(.226,.53)],
              .022, woods[5], (0, sign*.282, 0), .003)
        for a in [-1,1]:
            bolt((a*.270, sign*.294, .3 + a*.194), .007, mat=iron)


def barrel():
    turned("Pressed shell", [(.271,.006),(.286,.028),(.29,.14),(.29,.74),(.286,.852),(.271,.874)], blue)
    disc("Safety stripe", (0,0,.44), .291, .30, ochre, 32)
    for z in [.015,.288,.592,.865]:
        turned("Rolled hoop", [(.287,-.015),(.297,-.011),(.301,-.005),(.301,.005),
                               (.297,.011),(.287,.015)], iron, (0,0,z))
        disc("Hoop glint", (0,0,z+.006), .3013,.003, steel, 32)
    for side in [-1,1]:
        for z in [.288,.592]:
            box("Seam tab", (0, side*.301, z), (.056,.006,.046), iron, .002)
            for x in [-.015,.015]:
                bolt((x, side*.306, z), .006)
    for x,r in [(-.17,.042),(.17,.027)]:
        disc("Threaded rim", (x,0,.875), r,.006,steel)
        disc("Bung", (x,0,.88), r*.78,.008,iron,8)
        box("Bung key", (x,0,.885), (r,.008,.004), steel)
    for k in range(22):
        a = k * 2.399
        z = [.06,.31,.64][k%3] + .013*(k%10)
        obj = board("Enamel wear", [(-.019,.005),(.014,.004),(.009,-.003),(-.006,-.008)],
                    .001, rust, (.292*math.sin(a),-.292*math.cos(a),z))
        obj.rotation_euler.z = a


def tiffin():
    for tier in range(3):
        z = tier*.074
        turned("Enamel tier %d" % (tier+1), [(.081,0),(.087,.002),(.090,.006),
               (.091,.011),(.091,.067),(.090,.073)], teal, (0,0,z), 40)
        turned("Locking rim", [(.091,.067),(.094,.068),(.094,.073),(.092,.075)], steel, (0,0,z),40)
        disc("Gasket", (0,0,z+.0665), .09125,.002,deep,40)
        # Each petal lies tangent to the enamel at its own angular position.
        for angle in [-.57,.57,pi-.57,pi+.57]:
            flower_z = z + .036
            for k in range(6):
                a = k*pi/3
                theta = angle + .084*math.sin(a)
                center = (.0913*math.sin(theta),-.0913*math.cos(theta),flower_z+.0076*math.cos(a))
                petal = [(0,-.005),(.0025,-.001),(.0026,.002),(0,.005),(-.0026,.002),(-.0025,-.001)]
                petal = [(x*math.cos(a)+y*math.sin(a),y*math.cos(a)-x*math.sin(a)) for x,y in petal]
                obj = board("Painted petal", petal,.0006,white if k%2 else yellow,center)
                obj.rotation_euler.z = theta
            obj = disc("Marigold centre",(.0913*math.sin(angle),-.0913*math.cos(angle),flower_z),
                       .0038,.0007,orange,10,"Y")
            obj.rotation_euler.z = angle
    turned("Dome lid", [(.09,.222),(.09,.226),(.083,.233),(.065,.236)],teal,sides=40)
    for s in [-1,1]:
        box("Keeper webbing",(0,s*.095,.118),(.021,.004,.236),orange,.001)
        for x in [-.008,.008]:
            box("Woven piping",(x,s*.0971,.118),(.0009,.0006,.233),yellow)
        box("Side clasp", (s*.094,0,.205),(.008,.025,.048), steel,.002)
        disc("Bail boss",(s*.1,0,.221),.011,.012,iron,16,"X")
        bolt((s*.108,0,.221),.006,"X",brass)
        # Pivot around the visible rivet.
        arm = box("Bail arm",(s*.092,0,.256),(.006,.014,.074),steel,.002)
        arm.rotation_euler.y = -s*.30
        box("Buckle side",(s*.013,-.100,.12),(.004,.005,.035),steel,.001)
        box("Buckle crosspiece",(0,-.100,.12+s*.015),(.025,.005,.004),steel,.001)
    box("Tongue",(0,-.103,.120),(.003,.003,.024),brass,.001)
    box("Lid strap",(0,0,.237),(.021,.194,.004),orange,.001)
    disc("Handle bail",(0,0,.29),.005,.166,steel,16,"X")
    disc("Orange grip",(0,0,.29),.010,.11,orange,20,"X")
    for i in range(-4,5):
        disc("Grip rib",(i*.011,0,.29),.0103,.0016,brass,16,"X")


def post(x,height):
    box("Foot",(x,0,.009),(.117,.117,.018),iron,.004)
    for s in [-1,1]:
        for r in [-1,1]:
            bolt((x+s*.042,r*.042,.019),.007,"Z")
    box("Post",(x,0,height/2),(.046,.046,height),iron,.003)
    for i in range(3):
        box("Reflector band",(x,0,.086+i*.183),(.048,.048,.085),yellow,.001)


def chevron():
    for x in [-.38,.38]:
        post(x,.83)
    box("Bent steel backing",(0,-.037,.735),(1,.03,.36),iron,.012)
    box("Yellow panel",(0,-.054,.735),(.981,.006,.342),yellow,.002)
    for x in [-.29,0,.29]:
        board("Right arrow",[(-.12,.14),(.004,.14),(.12,0),(.004,-.14),(-.12,-.14),(-.004,0)],
              .002,black,(x,-.058,.735))
    for x in [-.462,.462]:
        for z in [.603,.867]:
            bolt((x,-.058,z),.009)


def ramp_sign():
    post(0,.83)
    shape = [(-.306,0),(.306,0),(.32,.025),(.014,.516),(-.014,.516),(-.32,.025)]
    for i,(size,mat) in enumerate([(1,iron),(.974,red),(.786,yellow)]):
        points = [(x*size,(z-.176)*size+.176) for x,z in shape]
        board("Warning plate", points,.022 if not i else .004,mat,
              (0,-[.036,.049,.053][i],.484),.003 if not i else .001)
    board("Ramp symbol",[(-.154,0),(.099,.143),(.099,0)],.003,black,(0,-.056,.582))
    for x,z in [(-.266,.515),(.266,.515),(0,.948)]:
        bolt((x,-.057,z),.007)


def export_model(name, build, position):
    global collection, root
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    root = bpy.data.objects.new(name + "_origin", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = .065
    collection.objects.link(root)
    build()
    bpy.context.view_layer.update()
    # Bake the modifiers on disposable copies and merge for inexpensive game draws.
    graph = bpy.context.evaluated_depsgraph_get()
    bpy.ops.object.select_all(action="DESELECT")
    copies = []
    parts = list(root.children)
    for obj in parts:
        data = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
        data.transform(obj.matrix_world)
        clone = bpy.data.objects.new(name, data)
        scene.collection.objects.link(clone)
        clone.select_set(True)
        copies.append(clone)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    mesh = bpy.context.object
    mesh.name = name
    bpy.ops.export_scene.gltf(filepath=str(OUT / (name + ".glb")), export_format="GLB",
                              use_selection=True, export_yup=True, export_animations=False,
                              export_texcoords=False, export_materials="EXPORT")
    print("EXPORTED", name, tuple(round(n,4) for n in mesh.dimensions), len(parts))
    bpy.data.objects.remove(mesh, do_unlink=True)
    root.location = position


export_model("tiffin", tiffin, (-.34,-.42,0))
export_model("crate", crate, (-.66,.20,0))
export_model("barrel", barrel, (.05,.36,0))
export_model("chevron", chevron, (.96,.43,0))
export_model("ramp_sign", ramp_sign, (1.02,-.28,0))
bpy.data.orphans_purge(do_recursive=True)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        space = area.spaces.active
        space.shading.type = "SOLID"
        space.shading.color_type = "MATERIAL"
        space.shading.show_cavity = True
        space.overlay.show_overlays = False
        space.region_3d.view_location = (.15,0,.43)
        space.region_3d.view_distance = 3.25
        space.region_3d.view_rotation = Vector((-1,5,-1.65)).to_track_quat("-Z","Y")
        space.region_3d.view_perspective = "ORTHO"
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "Gully-Rush-Props.blend"))
