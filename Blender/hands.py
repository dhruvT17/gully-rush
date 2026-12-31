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

    nylon = mat("nylon", "f74916", .88)
    panel = mat("back panel", "ff6820", .7)
    seam = mat("binding", "e3dabe", .76)
    suede = mat("suede", "22262a", .85)
    guard = mat("knuckle", "9d3219", .44)
    thread = mat("piping", "a6a4a0", .75)
    orange = mat("saffron", "ff6915", .68)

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

    sweep("Palm shell",[(43,-21,101,66,55),(28,-8,78,85,72),(10,9,54,100,71),
                        (1,24,32,105,62),(-2,39,8,98,42),(-4,45,-9,86,25)],nylon,16,.85)
    sweep("Palm cuff",[(23,-6,62,85,76),(26,-9,72,88,79),(36,-16,87,86,78),
                       (42,-21,95,84,75)],suede,16)
    sweep("Palm rolled hem",[(38,-17,88,86,77),(40,-19,92,88,79),(42,-21,96,83,76)],guard,16)
    sweep("Palm thumb", [(-30,-4,66,47,42),(-59,-25,44,46,41),(-78,-41,16,36,35),
                         (-86,-57,-14,29,31),(-83,-68,-39,25,27),
                         (-63,-68,-60,21,23),(-51,-60,-65,9,12)],suede,12)
    sweep("Palm thumb seam",[(-42,12,97,2,2),(-70,-5,76,2,2),(-93,-22,48,2,2),
                             (-104,-34,22,2,2),(-108,-44,-4,1,1)],guard,6)
    for i in range(4):
        prefix = ("Index","Middle","RingDigit","Little")[i]
        x = [-75,-25,23,67][i]
        y = [70,73,68,61][i]
        radius = [23,24,23,20][i]
        # The index reaches past the grip and hooks over the lever.
        tip = [(-103,29,-134,23,22),(-112,2,-162,21,21),(-112,-36,-170,19,19),
               (-112,-65,-162,17,17),(-111,-74,-144,11,12)] if i==0 else [
               (x,-2,-99,radius-2,22),(x,-35,-91,radius-3,21),
               (x,-55,-71,17,19),(x,-58,-47,14,16),(x,-56,-37,9,9)]
        sweep(prefix+" digit",[(x,41,54,radius,21),(x,y-5,26,radius+2,26),
              (x,y,0,radius,24),(x,y-7,-45,radius,22),
              (x,42,-82,radius-1,22)] + tip,panel if i in (1,2) else nylon,12,.85)
        sweep(prefix+" armour",[(x,y+20,-12,radius-7,5),(x,y+25,-5,radius-2,6),
              (x,y+23,20,radius-2,7),(x,y+15,36,radius-4,11),
              (x,y+3,43,radius-8,5)],nylon,12,.78)
        # Flexible reflective piping follows the padded knuckle across each finger.
        for offset in (-7,4):
            sweep(prefix+" flex",[(x-radius+6,y+27,offset,1.8,1.8),
                    (x,y+31,offset+3,1.9,1.9),(x+radius-6,y+27,offset,1.8,1.8)],
                    thread if offset==4 else suede,6)
        for k in (0,1):
            sweep(prefix+" rib",[(x,y+20-k*4,-22-k*12,radius-5,3),
                  (x,y+19-k*4,-27-k*12,radius-5,3)],guard,8,.6)
        for j in range(3):
            offset=-39-j*9
            sweep(prefix+" grip crease",[(x-radius+6,y+11-j*4,offset,1.3,1.3),
                  (x,y+17-j*4,offset+2,1.3,1.3),(x+radius-6,y+11-j*4,offset,1.3,1.3)],nylon,6)
        # Split protective shells leave a flex joint over each knuckle.
        sweep(prefix+" ridge",[(x-11,y+26,21,2,2),(x,y+29,24,3,2),
              (x+11,y+26,21,2,2)],orange,8)
        sweep(prefix+" distal pad",[(x,59,-66,radius-9,4),(x,53,-80,radius-6,6),
              (x,35,-96,radius-8,4)],guard,10,.68)
    # Continuous stretch panel bridges the finger webs and closes over the wrist.
    sweep("Palm yoke",[(0,82,3,76,8),(0,86,19,89,12),(2,81,39,94,13),
         (4,71,59,84,16),(9,59,76,71,15)],nylon,24,.83)
    for k in range(3):
        x=-47+k*43
        sweep("Palm vent",[(x,83,48,3,2),(x+4,80,62,4,3),
              (x+9,69,79,2,2)],guard,8)
    sweep("Palm padded back",[(0,69,49,79,13),(2,62,68,84,17),
          (8,45,88,76,14),(17,29,100,60,7)],nylon,16,.7)
    # Perforated leather reinforcement and a double row of contrast stitches.
    for side in (-1,1):
        for i in range(5):
            x=side*(22+i*6)
            sweep("Palm vent eye",[(x,81-i,62,2.5,2),(x,80-i,67,2.5,2)],nylon,8)
        for i in range(6):
            x=side*(67-i*2)
            sweep("Palm edge binding",[(x,73-i*5,63+i*7,1.7,2),
                  (x-side,71-i*5,68+i*7,1.7,2)],orange,6)
    # The back panel follows the metacarpals, with a shallow channel
    # between the two protective pads and a reinforced outer edge.
    for side in (-1,1):
        x=side*33
        sweep("Palm panel",[(x,79,47,28,6),(x,78,59,31,8),
             (x+3,72,71,32,8),(x+7,62,85,29,7),(x+9,50,97,25,5)],panel,18,.68)
        for k in range(7):
            t=k*7
            sweep("Palm topstitch",[(x+side*25,86-t*.56,49+t,1.3,1.3),
                (x+side*25,85-t*.56,53+t,1.3,1.3)],seam,6)
    for k in range(2):
        z=54+k*10
        sweep("Palm flash",[(-51,86-k*4,z,2,1),(-31,87-k*4,z+3,3,2),
              (-11,85-k*4,z+7,2,1)],seam,10)
    sweep("Palm wrist band", [(-35,46,105,9,4),(-15,44,107,16,6),
         (16,39,111,16,6),(50,27,119,12,5)],nylon,16,.6)
    # Raised woven badge on the cuff, with twin seam lines
    sweep("Palm tab", [(-32,48,109,8,4),(-26,47,113,16,6),
          (35,29,135,16,6),(41,26,135,10,4)],guard,12,.52)
    for k in range(3):
        x=k*17-14
        sweep("Palm tab embroidery",[(x-3,55-k*5,117+k*6,4,2),
            (x+6,40-k*5,130+k*6,4,2)],orange,8,.6)
    for side in (-1,1):
        sweep("Palm seam",[(side*62,80,47,2,2),(side*60,74,72,2,2),
            (side*55+9,57,102,2,2),(side*42+17,34,125,1,1)],thread,6)

    # Contrast stitched cuff binding and a pull loop on the outer wrist.
    for k in range(9):
        x=-33+9*k
        sweep("Palm stitch",[(x,43-x*.27,128+x*.34,1.6,1.6),
            (x+5,42-x*.27,130+x*.34,1.6,1.6)],thread,6)
    sweep("Palm pull",[(66,24,121,7,5),(77,19,133,8,6),
          (85,8,142,7,4),(88,0,129,6,3)],orange,10,.6)
