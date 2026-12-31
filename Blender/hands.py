"""Procedural cycling gloves. Geometry is relative to the grip centre."""
def hand(s):
    import bpy
    from math import sin, cos, tau
    from mathutils import Vector

    def mat(name, rgb, roughness):
        key = "DH glove " + name
        material = bpy.data.materials.get(key)
        if material is None:
            material = bpy.data.materials.new(key)
            color = tuple((c/255)**2.2 for c in bytes.fromhex(rgb)) + (1,)
            material.diffuse_color = color
            material.use_nodes = True
            shader = material.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value = color
            shader.inputs["Roughness"].default_value = roughness
        return material

    nylon = mat("nylon", "747c3e", .88)
    panel = mat("back panel", "89934e", .7)
    seam = mat("binding", "def544", .76)
    suede = mat("suede", "161920", .85)
    guard = mat("knuckle", "343a24", .44)
    thread = mat("piping", "444c57", .75)
    patch = mat("knit", "515b32", .94)

    # Dimensions in thousandths of the cockpit's local unit.
    def sweep(name, rows, material, sides=10, exponent=1):
        centres = [Vector(r[:3]) for r in rows]
        vertices = []
        faces = []
        normal = Vector((1,0,0))
        def shaped(t):
            return abs(t)**exponent * (-1 if t<0 else 1)
        for i, centre in enumerate(centres):
            tangent = (centres[min(i+1,len(rows)-1)] - centres[max(i-1,0)]).normalized()
            if abs(normal.dot(tangent)) > .97:
                normal = Vector((0,0,1))
            normal = (normal - tangent*normal.dot(tangent)).normalized()
            radial = tangent.cross(normal)
            a,b = rows[i][3:]
            for k in range(sides):
                angle = tau*k/sides
                point = centre + normal*(shaped(cos(angle))*a) + radial*(shaped(sin(angle))*b)
                vertices.append((point.x*s*.001,-point.z*.001,point.y*.001))
                if i:
                    u,v = i*sides+k, i*sides+(k+1)%sides
                    faces.append((u-sides,v-sides,v,u))
        faces += [tuple(reversed(range(sides))), tuple(range(len(vertices)-sides,len(vertices)))]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices,[],faces if s==1 else [f[::-1] for f in faces])
        mesh.update()
        for face in mesh.polygons:
            face.use_smooth = len(face.vertices)==4
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj

    # The back of the hand is one continuous textile surface over the
    # metacarpals. Its welt and abrasion patch follow the same crown.
    sweep("Palm underlay",[(0,29,-47,81,24),(0,25,-25,99,42),
          (4,14,9,107,56),(12,9,41,103,64),(28,1,79,97,64),
          (45,-8,108,88,59),(59,-16,128,73,54)],suede,24,.89)
    sweep("Palm shell",[(-6,57,-42,79,9),(-3,64,-24,95,19),
          (1,62,2,109,31),(10,51,36,109,39),(23,34,69,101,42),
          (41,18,97,91,41),(59,6,119,74,32)],nylon,28,.87)
    sweep("Palm heel",[(75,25,-76,23,24),(89,20,-53,28,42),
          (100,17,-12,26,48),(103,7,33,24,55),(99,-5,72,22,52),
          (96,-16,101,13,32)],suede,20,.88)
    sweep("Palm thumb",[(-37,-6,85,40,45),(-73,-27,56,43,43),(-91,-45,26,40,37),
          (-94,-53,-4,32,32),(-84,-57,-38,27,26),(-68,-54,-59,18,20)],suede,18)
    sweep("Palm thumb gusset",[(-93,21,-74,16,15),(-97,26,-31,27,31),
          (-96,18,7,28,36),(-81,5,50,32,40),(-56,-8,81,30,33)],patch,20,.74)
    # A flush leather knuckle reinforcement with a double seam, not rigid pads.
    # Stretch fabric follows each tendon. Paired diagonal reflective
    # strips are sewn to the outer half of the back.
    # A broad tapered suede yoke follows the metacarpals.
    sweep("Palm yoke",[(-7,81,-18,73,4),(0,89,3,91,8),
          (7,91,22,86,7),(17,87,42,68,6),(23,79,56,39,3)],patch,28,.81)
    # Lime binding along the dorsal reinforcement and twin stitch lines.
    for z in (12,37):
        for j in range(13):
            x=-59+10*j
            y=(99 if z==12 else 95)-.0015*(x-10)**2
            sweep("Palm stitch",[(x,y,z,1,1),(x+6,y,z,1,1)],thread,6)
    sweep("Palm stripe",[(-51,94,18,1,1),(-33,98,21,4,2),
          (4,99,24,5,2),(37,98,21,4,2),(58,94,16,1,1)],seam,12)
    for side in (-1,1):
        for j in range(8):
            z=9+j*9
            x=12+side*74+j*3
            y=78-j*3
            sweep("Palm binding",[(x,y,z,1.6,1.6),(x+2,y-2,z+6,1.6,1.6)],thread,6)
    sweep("Palm cuff",[(23,-6,69,91,75),(29,-9,78,105,79),(46,-16,104,112,76),
          (63,-21,122,99,72),(79,-25,129,85,61)],suede,24,.87)
    sweep("Palm strap",[(26,55,73,57,5),(32,59,79,73,10),
          (47,55,96,82,13),(62,49,112,77,9),(63,42,117,59,4)],guard,22,.71)
    for j in range(5):
        x=15+j*12
        sweep("Palm cuff rib",[(x,67,84,1.4,1.5),(x+14,64,101,1.5,1.5)],thread,8)
    for i,(prefix,x) in enumerate(zip(("Index","Middle","RingDigit","Little"),(-75,-25,23,67))):
        radius=(25,25,24,21)[i]
        y=(62,66,61,52)[i]
        # A relaxed index covers the lever. The other three fingers close
        # underneath the grip so only their folded edges face the lens.
        tip=[(-80,4,-83,25,24),(-85,-31,-99,25,24),(-89,-62,-117,24,24),
             (-93,-106,-133,24,23),(-94,-141,-130,22,22),(-95,-151,-111,19,17),(-95,-146,-94,13,14)] if not i else [
             (x,-7,-93,radius-2,22),(x,-34,-79,radius-3,20),
             (x,-53,-51,19,18),(x,-54,-27,17,16),(x,-52,-14,12,12)]
        sweep(prefix+" digit",[(x,36,35,radius,20),(x,y-10,8,radius+1,27),
              (x,y-3,-38,radius,25),(x,32,-69,radius,21)]+tip,suede,16,.78)
        sweep(prefix+" gusset",[(x,y+17,4,radius-6,8),(x,y+18,-19,radius-2,9),(x,y+14,-38,radius-2,10),
             (x,y-4,-58,radius-3,11),(x,36,-79,radius-5,7)],panel,14,.77)
        for z in (-25,-33):
            sweep(prefix+" flex seam",[(x-15,y+20,z,1,1),(x,y+29,z-2,2,1.5),
                (x+15,y+20,z,1,1)],patch,8)
