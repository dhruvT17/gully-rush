"""Build workshop components in Blender, grouped by slot and tier."""
import bpy
from math import sin,cos,tau,pi
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parent/'Generated'
def finish(name,color,metal,rough):
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((c/255)**2.2 for c in bytes.fromhex(color))+(1,)
    m.metallic=metal
    m.roughness=rough
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    return m
steel=finish('Satin steel','d6dcd9',.64,.32)
ink=finish('Graphite','293440',.42,.37)
rubber=finish('Grip rubber','151821',0,.84)
bronze=finish('Machined brass','e8ac55',.55,.27)
lens=finish('Smoke blue','216682',.33,.16)
paint=[finish('Enamel '+str(i),c,.24,.31) for i,c in enumerate(['bbc8cb','27c7a7','ed922a','da4631'])]
def part(name,row):
    global verts,faces,colors,smooth,title,loc
    verts=[];faces=[];colors=[];smooth=[];title=name+str(n);loc=(n*4,row*3,0)
def save():
    mesh=bpy.data.meshes.new(title)
    mesh.from_pydata([(x,-z,y) for x,y,z in verts],[],faces)
    mats=list(dict.fromkeys(colors))
    for m in mats:mesh.materials.append(m)
    for p,m,s in zip(mesh.polygons,colors,smooth):
        p.material_index=mats.index(m);p.use_smooth=s
    mesh.update()
    obj=bpy.data.objects.new(title,mesh)
    bpy.context.collection.objects.link(obj);obj.location=loc
def face(indices,m,s=True):
    faces.append(indices);colors.append(m);smooth.append(s)
def loft(rows,m,caps=True):
    start=len(verts);w=len(rows[0])
    for j,row in enumerate(rows):
        verts.extend(row)
        if j:
            for k in range(w):
                a=start+(j-1)*w+k;b=start+(j-1)*w+(k+1)%w
                face([a,b,b+w,a+w],m)
    if caps:
        face(list(range(start,start+w))[::-1],m,False)
        face(list(range(len(verts)-w,len(verts))),m,False)
def rod(a,b,r,m,k=12,r2=None):
    a,b=Vector(a),Vector(b);d=(b-a).normalized()
    u=d.orthogonal().normalized();v=d.cross(u)
    loft([[p+(u*cos(t*tau/k)+v*sin(t*tau/k))*rad for t in range(k)] for p,rad in [(a,r),(b,r2 or r)]],m)
def line(pts,r,m,k=10):
    for a,b in zip(pts,pts[1:]):rod(a,b,r,m,k)
def circle(r,z,m,x=0,y=0,h=.04,k=28):
    rod((x,y,z-h/2),(x,y,z+h/2),r,m,k)
def annulus(profile,m,k=48,x=0):
    loft([[(x+r*cos(i*tau/k),r*sin(i*tau/k),z) for i in range(k)] for r,z in profile],m,False)
def rim(r,w,z,h,m,k=48):
    annulus([(r-w,z-h),(r,z-h),(r,z+h),(r-w,z+h),(r-w,z-h)],m,k)
for n,accent in enumerate(paint):
    part('gears',0)
    for i in range(9+n):
        r=1-i*.069;z=i*.049;teeth=38-2*i
        m=accent if i==0 else steel
        # Cut the tooth profile into each sprocket instead of stacking boxes.
        rows=[]
        for rad,dz,depth in [(r*.81,-.012,0),(r,-.012,.046),(r,.012,.046),(r*.81,.012,0),(r*.81,-.012,0)]:
            rows.append([((rad-depth*(k%3==0))*cos(k*tau/(teeth*3)),(rad-depth*(k%3==0))*sin(k*tau/(teeth*3)),z+dz) for k in range(teeth*3)])
        loft(rows,m,False)
        for j in range(5):
            a=tau*j/5+i*.14
            rod((.12*cos(a),.12*sin(a),z),(r*.84*cos(a+.21),r*.84*sin(a+.21),z),.031,ink,6)
    rim(.151,.079,z/2,z/2+.03,ink,24);rim(.138,.055,z+.038,.013,accent,24)
    # Recessed lockring, tool splines and spoke carrier rivets.
    rim(.15,.024,z+.058,.014,steel,60)
    for i in range(12):
        a=i*tau/12
        circle(.011,z+.071,ink,.118*cos(a),.118*sin(a),.014,8)
    for i in range(5):
        a=i*tau/5+.16
        circle(.027,-.025,steel,.56*cos(a),.56*sin(a),.046,12)
    save()
    part('brakes',1)
    rim(.98,.157,0,.023,steel,80);rim(.813,.028,0,.022,accent)
    for j in range(6+n):
        a=j*tau/(6+n)
        rod((.17*cos(a),.17*sin(a),0),(.81*cos(a+.37),.81*sin(a+.37),0),.047,accent,8)
        circle(.042,.025,steel,.25*cos(a),.25*sin(a),.04,8)
    rim(.216,.115,0,.031,ink)
    for j in range(40+n*4):
        a=j*tau/(40+n*4);r=.94 if j%2 else .87
        circle(.025,0,ink,r*cos(a),r*sin(a),.049,8)
    for s in (-1,1):
        rod((.92,.02,s*.112),(.735,.53,s*.112),.139,accent,16)
    for y in [.105,.41]:
        x=.92-y*.36
        circle(.082,0,ink,x,y,.492,12);circle(.054,.253,steel,x,y,.024,6)
    for j in range(3+n):
        y=.18+j*.031
        rod((.75,y,.246),(.94,y,.246),.011,ink,6)
    rim(.969,.007,.024,.002,ink,96)
    rim(.839,.006,.024,.002,ink,96)
    for i in range(6+n):
        a=i*tau/(6+n)
        circle(.023,.05,ink,.25*cos(a),.25*sin(a),.018,6)
    rod((.81,.45,.09),(.74,.61,.09),.042,steel)
    line([(.74,.61,.09),(.68,.76,.1),(.62,.88,.06)],.022,rubber)
    save()
    part('bars',2)
    for s in (-1,1):
        y=n*.072;z=.09+n*.035
        line([(0,0,0),(.39*s,0,0),(.71*s,y,.04),(1.03*s,y,z),(1.53*s,y,z)],.058,ink,20)
        for i in range(23):
            x=1.024+i*.022
            rod((x*s,y,z),((x+.021)*s,y,z),.098 if i in (0,22) else .089,accent if i in (0,22) else rubber,14)
        rod((.89*s,y,z),(.975*s,y,z),.084,accent)
        line([(.94*s,y,z),(.99*s,y-.115,z+.12),(1.14*s,y-.19,z+.14),(1.32*s,y-.155,z+.14)],.023,steel)
        line([(.93*s,y,z),(.65*s,.27,0),(.41*s,.3,.01),(.1*s,-.25,.04)],.012,rubber)
    circle(.175,.03,accent,h=.27,k=8)
    for x in [-.083,.083]:
        for y in [-.083,.083]:circle(.026,.18,steel,x,y,.047,6)
    save()
    part('horn',3)
    if n<2:
        loft([[(r*cos(i*tau/48),y,-r*sin(i*tau/48)) for i in range(48)] for y,r in [(-.1,.72),(-.04,.77),(.08,.74),(.29,.65),(.46,.51),(.58,.29),(.62,.07)]],bronze if n else steel)
        rod((0,-.18,0),(0,-.095,0),.729,ink,40)
        rod((0,.605,0),(0,.66,0),.08,ink,8)
        rim(.28,.074,0,.088,ink);line([(-.23,-.1,0),(-.87,.05,0),(-.89,.38,0)],.047,ink)
        rod((-.89,.38,-.105),(-.89,.38,.105),.106,accent)
    else:
        for x in ([0] if n==2 else [-.475,.475]):
            annulus([(.13,-.64),(.163,-.27),(.22,.08),(.322,.34),(.46,.53),(.46,.565),(.427,.565),(.296,.36),(.19,.1),(.107,-.26)],accent,40,x)
            annulus([(.455,.52),(.48,.545),(.469,.577),(.433,.58)],bronze,40,x)
            circle(.142,-.24,ink,x);circle(.202,-.65,ink,x,h=.23)
        rod((-.55,-.15,-.62),(.55,-.15,-.62),.09,ink)
    # Clamp and pinch bolt beneath the bell or trumpet.
    y=-.4 if n<2 else -.32
    z=0 if n<2 else -.62
    rod((0,y+.05,z),(0,-.13,z),.086,ink)
    for j in range(24):
        a=j*tau/24;b=(j+1)*tau/24
        rod((0,y+.15*cos(a),z+.15*sin(a)),(0,y+.15*cos(b),z+.15*sin(b)),.03,ink,8)
    rod((-.13,y-.14,z),(.13,y-.14,z),.028,steel,8)
    save()
    if n==3:continue
    part('kit',4)
    for scale,m in [(1,accent),(.964,rubber)]:
        rows=[]
        for j in range(19):
            a=(19-j)*pi/38
            row=[]
            for k in range(56):
                t=k*tau/56
                row.append((.85*sin(a)*cos(t)*scale,.9*cos(a)-(.16+.07*n)*(1-sin(t))*sin(a)**6-(1-scale)*2,1.05*sin(a)*sin(t)*scale))
            rows.append(row)
        loft(rows,m)
    for s in (-1,1):
        for a in [.21,.56,.92]:
            x=s*.845*sin(a);y=.897*cos(a)-(.16+.07*n)*sin(a)**6
            line([(x,y-.073,-.39),(x,y,0),(x,y-.028,.31)],.047,ink)
        line([(s*.78,-.09,.3),(s*.58,-.81,.1),(s*.69,-.29,-.45)],.041,rubber)
        rod((s*.77,.15,.19),(s*.886,.15,.19),.077,steel)
    line([(-.58,-.81,.1),(0,-.97,.18),(.58,-.81,.1)],.034,ink)
    if n:
        loft([[(i*.04,.32-.19*(i/20)**2+h+.12*z,z) for h,z in [(0,.23),(.064,.23),(.064,1.36-.18*(i/20)**2),(0,1.36-.18*(i/20)**2)]] for i in range(-20,21)],ink)
    for s in (-1,1):
        rod((s*.88,.15,.19),(s*.90,.15,.19),.041,ink,6)
        line([(s*.78,-.12,.26),(s*.59,-.76,.12),(s*.70,-.29,-.43)],.012,accent)
    rod((-.14,-.94,.18),(.14,-.94,.18),.068,rubber,8)
    rod((-.05,-.94,.18),(.05,-.94,.18),.071,accent,8)
    if n==2:
        for r,m in [(.21,rubber),(.163,lens)]:
            loft([[ (x,-.124+r*cos(i*tau/20),1.01-.56*x*x+r*.5*sin(i*tau/20)+(.085 if m==lens else 0)) for i in range(20)] for x in [j*.072 for j in range(-10,11)]],m)
    save()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Equipment.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Equipment.glb'),export_format='GLB',export_yup=True)
