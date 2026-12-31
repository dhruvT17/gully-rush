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

    nylon = mat("nylon", "1479ca", .88)
    panel = mat("back panel", "1885d6", .7)
    seam = mat("binding", "53729a", .76)
    suede = mat("suede", "161920", .85)
    guard = mat("knuckle", "22272e", .44)
    thread = mat("piping", "444c57", .75)
    patch = mat("knit", "222a31", .94)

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
    sweep("Palm underlay",[(-1,26,-83,87,18),(-1,29,-59,107,57),
          (0,18,-17,117,72),(6,8,30,118,78),(16,-1,69,110,79),
          (43,-14,105,101,68),(58,-19,120,85,56)],suede,24,.78)
    sweep("Palm shell",[(-5,24,-102,68,6),(-1,43,-96,91,15),
          (-3,58,-77,103,30),(-4,66,-46,111,37),(1,62,-4,119,44),
          (9,45,37,119,52),(22,29,70,112,51),(42,17,95,105,47),
          (56,3,115,85,40)],nylon,28,.76)
    sweep("Palm heel",[(75,25,-76,23,24),(89,20,-53,28,42),
          (100,17,-12,26,48),(103,7,33,24,55),(99,-5,72,22,52),
          (96,-16,101,13,32)],suede,20,.88)
    sweep("Palm thumb",[(-37,-6,85,40,45),(-73,-27,56,43,43),(-91,-45,26,40,37),
          (-94,-53,-4,32,32),(-84,-57,-38,27,26),(-68,-54,-59,18,20)],suede,18)
    sweep("Palm thumb gusset",[(-93,21,-74,16,15),(-97,26,-31,27,31),
          (-96,18,7,28,36),(-81,5,50,32,40),(-56,-8,81,30,33)],patch,20,.74)
    # A flush leather knuckle reinforcement with a double seam, not rigid pads.
    sweep("Palm saddle",[(28,98,-55,28,3),(25,101,-49,39,5),(18,104,-31,46,6),
          (8,107,-7,50,5),(-1,105,13,50,5),(-9,99,32,45,5),(-11,94,37,37,3)],patch,24,.66)
    for edge in (-1,1):
        for j in range(9):
            z=-42+8*j
            x=21-.45*(z+42)+edge*40
            y=110-.004*(z+12)**2
            sweep("Palm saddle stitch",[(x,y,z,1,1),(x-2,y-.37,z+4,1,1)],thread,6)
    sweep("Palm cuff",[(23,-6,69,91,75),(29,-9,78,105,79),(46,-16,104,112,76),
          (63,-21,122,99,72),(79,-25,129,85,61)],suede,24,.87)
    sweep("Palm strap",[(26,55,73,57,5),(32,59,79,73,10),
          (47,55,96,82,13),(62,49,112,77,9),(63,42,117,59,4)],guard,22,.71)
    for j in range(5):
        x=15+j*12
        sweep("Palm cuff rib",[(x,67,84,1.4,1.5),(x+14,64,101,1.5,1.5)],thread,8)
    for i,(prefix,x) in enumerate(zip(("Index","Middle","RingDigit","Little"),(-75,-25,23,67))):
        radius=(26,27,26,23)[i]
        y=(69,71,68,62)[i]
        # A relaxed index covers the lever. The other three fingers close
        # underneath the grip so only their folded edges face the lens.
        tip=[(-89,26,-136,25,22),(-98,-4,-155,24,21),(-98,-37,-162,22,20),
             (-107,-115,-167,23,22),(-110,-166,-165,21,21),(-109,-189,-152,20,20),(-106,-196,-130,13,14)] if not i else [
             (x,-7,-93,radius-2,22),(x,-34,-79,radius-3,20),
             (x,-53,-51,19,18),(x,-54,-27,17,16),(x,-52,-14,12,12)]
        sweep(prefix+" digit",[(x,36,35,radius,20),(x,y-10,8,radius+1,27),
              (x,y-3,-38,radius,25),(x,41,-76,radius,24)]+tip,suede,16,.78)
        sweep(prefix+" gusset",[(x,73,-51,radius-3,6),(x,65,-69,radius-2,11),
             (x,51,-86,radius-3,10),(x,33,-94,radius-6,6)],panel,14,.77)
