"""Generate full bike in metres, and export only parts visible in first person."""
import bpy,math,runpy
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
root=Path(__file__).resolve().parent
out=root/'Generated'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=60
def v(x,y,z):return Vector((x,-z,y))*.5
def mat(name,h,metal=0):
 m=bpy.data.materials.new(name)
 m.diffuse_color=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
 m.metallic=metal
 m.roughness=.36 if metal else .66
 return m
ink=mat('Graphite','232936',.25)
black=mat('Vulcanised rubber','151820')
tread=mat('Knobs','34363c')
gold=mat('Kashima','e39839',.5)
blue=mat('Compression dial','258bf4',.4)
silver=mat('Brushed alloy','c5cdd2',.6)
jade=mat('Lagoon enamel','00b1ad',.28)
red=mat('Vermilion','ff5015')
slate=mat('Shell','495563')
white=mat('Bone','fff2cc')
def start():
 global points,faces,colors
 points=[];faces=[];colors=[]
def ring(a,b,r,m,n=12,r2=None):
 a=v(*a);b=v(*b);d=(b-a).normalized()
 u=d.orthogonal().normalized();w=d.cross(u)
 base=len(points)
 for p,radius in [(a,r),(b,r if r2 is None else r2)]:
  for i in range(n):
   t=i*2*pi/n
   points.append(p+(u*cos(t)+w*sin(t))*radius*.5)
 for i in range(n):
  j=(i+1)%n
  faces.append([base+i,base+j,base+n+j,base+n+i])
 faces.extend([list(range(base,base+n))[::-1],list(range(base+n,base+2*n))])
 colors.extend([m]*(n+2))
def tube(m,r,*path,n=10):
 for a,b in zip(path,path[1:]):ring(a,b,r,m,n)
def block(p,size,m,angle=0):
 x,y,z=p;a,b,c=[i/2 for i in size]
 i=len(points)
 for k in [-c,c]:
  for h,j in [(-a,-b),(a,-b),(a,b),(-a,b)]:
   points.append(v(x+h,y+j*cos(angle)-k*sin(angle),z+k*cos(angle)+j*sin(angle)))
 for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
  faces.append([i+j for j in f]);colors.append(m)
def complete(name,loc=(0,0,0)):
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(points,[],faces)
 obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
 obj.location=v(*loc)
 mats=list(dict.fromkeys(colors))
 for m in mats:mesh.materials.append(m)
 for poly,m in zip(mesh.polygons,colors):poly.material_index=mats.index(m)
 mesh.update();start()
 return obj
start()
# 780 mm riser bar with lock rings, hydraulic reservoirs and fasteners
for s in (-1,1):
 tube(ink,.032,(0,0,0),(.15*s,0,0),(.29*s,.035,0),(.5*s,.035,.013),(.78*s,.035,.02),n=20)
 for a,b,r,m in [(0,.13,.039,ink),(.34,.36,.034,gold),(.393,.465,.049,ink),(.47,.49,.039,silver),(.5,.78,.045,black),(.499,.522,.049,red),(.77,.79,.049,jade)]:
  ring((a*s,.035,.013),(b*s,.035,.013),r,m,24)
 for k in range(38):
  x=(.526+k*.0064)*s
  ring((x,.035,.013),(x+.003*s,.035,.013),.046,tread,20)
 for x in [.497,.52,.772,.79]:
  ring((s*x,.035,.013),(s*(x+.004),.035,.013),.051,ink,32)
 for y in [.022,.048]:
  ring((s*.51,y,.057),(s*.51,y,.061),.007,silver,8)
 block((.425*s,.038,-.025),(.12,.079,.108),ink)
 block((.425*s,.08,-.032),(.105,.008,.075),tread)
 for x in [.388,.462]:
  ring((x*s,.084,-.032),(x*s,.089,-.032),.009,silver,10)
  ring((x*s,.089,-.032),(x*s,.09,-.032),.0045,black,6)
 for j in range(6):
  block(((.409+.006*j)*s,.085,-.032),(.002,.002,.031),gold if j==0 else ink)
 for x in [.394,.45,.51]:
  ring((x*s,.035,.052),(x*s,.035,.071),.009,silver,8)
  ring((x*s,.035,.071),(x*s,.035,.073),.005,black,6)
 for k in range(5):
  x=(.21+.012*k)*s
  ring((x,.035*(abs(x)-.15)/.14,0),(x+.004*s,.035*(abs(x)+.004-.15)/.14,0),.0345,jade if k<3 else white)
 tube(ink,.023,(.419*s,.04,-.04),(.419*s,-.012,-.042))
# A four-bolt faceplate and stepped stem collar.
block((0,-.035,.002),(.152,.122,.109),ink)
block((0,-.035,.058),(.147,.113,.018),black)
block((0,-.035,.068),(.089,.039,.009),ink)
for k in range(3):
 block((0,-.045+.009*k,.073),(.042,.004,.003),silver)
for s in [-1,1]:
 for y in [-.066,.001]:
  ring((s*.055,y,.069),(s*.055,y,.075),.014,ink,20)
  ring((s*.055,y,.075),(s*.055,y,.078),.011,silver,20)
  ring((s*.055,y,.078),(s*.055,y,.079),.006,black,6)
for s in [-1,1]:
 for y in [-.066,.001]:
  ring((s*.055,y,.05),(s*.055,y,.07),.012,silver,12)
  ring((s*.055,y,.07),(s*.055,y,.071),.007,black,6)
riser=complete('Riser')
# Each fitted bar shares its grip centres with the hand and lever pivots.
# Vary the sweep between those centres and the stem on the actual mesh.
original=riser.data.copy()
for level in range(4):
 if level:
  variant=riser.copy()
  variant.data=original.copy()
  scene.collection.objects.link(variant)
  variant.name='Riser'+str(level)
  variant.location=v(0,level*1.1,-2.4)
 else:
  variant=riser
 for pt in variant.data.vertices:
  x=abs(pt.co.x)*2
  if x<.085 or x>.39:continue
  t=(x-.085)/.305
  arch=sin(pi*t)
  pt.co.z+=.5*arch*[-.026,.018,.043,.078][level]
  pt.co.y-=.5*arch*[0,.012,.055,.028][level]
 for face in variant.data.polygons:
  x=abs(face.center.x)*2
  if .085<x<.38 and face.material_index==list(variant.data.materials).index(ink):
   face.material_index=list(variant.data.materials).index([ink,jade,gold,red][level])
 for side in [-1,1]:
  for j in range(1+level):
   x=.17+.024*j
   arch=sin(pi*(x-.085)/.305)
   y=.035*(x-.15)/.14+arch*[-.026,.018,.043,.078][level]
   z=arch*[0,.012,.055,.028][level]
   ring((side*x,y,z),(side*(x+.009),y+.002,z),.036,ink,24)
 bands=complete('Band'+str(level))
 bands.location=variant.location.copy()
for level,metal in enumerate([silver,jade,gold,red]):
 for s in [-1,1]:
  suffix='L' if s<0 else 'R'
  tube(metal,.014,(0,0,0),(s*.035,-.035,0),(s*.112,-.052,.012),(s*.165,-.044,.016),(s*.185,-.022,.012),n=18)
  ring((0,0,-.014),(0,0,.02),.02,gold)
  ring((0,0,.019),(0,0,.027),.013,ink,16)
  ring((0,0,.027),(0,0,.029),.007,silver,6)
  ring((s*.059,-.044,.009),(s*.086,-.047,.012),.016,ink,16)
  ring((s*.066,-.044,.011),(s*.072,-.045,.012),.017,metal,16)
  for i in range(3+level):
   x=(.11+i*.011)*s
   ring((x,-.05,.013),(x+.006*s,-.05,.013),.015,black)
  lever=complete('Lever'+suffix+str(level),(.419*s,-.012,-.042))
  if level:lever.location=v(s*1.3,level*.6,-2)
  # Raised, colour-coded brake reservoir with a machined bleed port.
  block((s*.425,.092,-.037),(.106,.018,.087),metal)
  for x in [.388,.462]:
   ring((s*x,.102,-.037),(s*x,.109,-.037),.012,ink,12)
   ring((s*x,.109,-.037),(s*x,.111,-.037),.006,silver,6)
  for i in range(1+level):
   block((s*.425,.103,-.055+i*.011),(.034,.004,.004),black)
 complete('BrakeCap'+str(level),(0,level*.6,-3.1))
 # Anodized pivot with a threaded reach adjuster behind each blade.
 # The cassette is behind the rider. Show the matching shifter at the grip.
 block((.367,.047,.051),(.098,.065,.089),ink)
 block((.368,.082,.051),(.081,.014,.065),metal)
 for i in range(9+level):
  block((.336+i*.0058,.091,.051),(.003,.004,.028),black)
 ring((.406,.045,.084),(.406,.045,.112),.019,metal,16)
 tube(ink,.012,(.407,.04,.088),(.46,.02,.114),(.457,-.009,.119))
 complete('Shifter'+str(level),(0,level*.6,-3.6))
# Double crown and adjustable damper caps
for s in [-1,1]:
 x=s*.143
 ring((x,-.128,-.096),(x,-.94,-.49),.039,gold,20)
 for y in [-.165,-.38]:
  z=-.096+(y+.128)*.485
  ring((x,y+.04,z+.019),(x,y-.04,z-.019),.055,ink,20)
  tube(ink,.041,(x,y,z),(0,y,z+.041))
 for y,r,m in [(-.13,.046,black),(-.112,.037,blue if s>0 else red),(-.098,.022,silver),(-.092,.012,ink)]:
  z=-.096+(y+.128)*.485
  ring((x,y,z),(x,y+.012,z+.006),r,m,12)
complete('Crown')
for s in [-1,1]:
 x=s*.143
 ring((x,-.696,-.372),(x,-1.34,-.69),.061,ink,16,.046)
 for i in range(4):
  y=-.72-i*.034;z=-.372+(y+.696)*.494
  ring((x,y,z),(x,y-.02,z-.01),.063,jade if i else black)
tube(ink,.035,(-.143,-.76,-.51),(-.09,-.57,-.63),(.09,-.57,-.63),(.143,-.76,-.51))
complete('Lowers')
# Staggered shoulder knobs, bead stripes, rim, crossed spokes, disc and hub
def hoop(radius,width,height,m,x=0):
 for i in range(112):
  t=i*pi/56
  block((x,radius*cos(t),radius*sin(t)),(width,height,(radius+height/2)*.0564),m,t)
# Rounded casing, with a slightly flatter centre than a slick road tyre.
for i in range(112):
 for j in range(16):
  a=i*2*pi/112;b=j*2*pi/16
  R=.643+.055*cos(b)
  points.append(v(.057*sin(b),R*cos(a),R*sin(a)))
for i in range(112):
 for j in range(16):
  k=(i+1)%112;l=(j+1)%16
  faces.append([i*16+j,k*16+j,k*16+l,i*16+l])
  colors.append(black)

hoop(.588,.067,.04,ink)
for s in (-1,1):
 hoop(.646,.003,.009,gold,.057*s)
 for i in range(16):
  t=i*pi/8+s*.07
  ring((s*.071,0,0),(s*.018,.575*cos(t),.575*sin(t)),.0028,silver,5)
# Separated tread is exchangeable in the browser workshop.
complete('Casing')
for i in range(36):
 t=i*pi/18
 for s in (-1,1):
  a=t+.019*s
  block((s*.019,.699*cos(a),.699*sin(a)),(.032,.018,.053),tread,a)
  a+=.072
  block((s*.047,.678*cos(a),.678*sin(a)),(.021,.021,.045),tread,a)
complete('StockTread')
# Alternative front profiles get their own pivots and export with the bike.
for level,count in enumerate((34,40,28),1):
 for i in range(count):
  for side in (-1,1):
   a=2*pi*i/count+side*(.012+.005*level)
   block((side*.018,.697*cos(a),.697*sin(a)),(.033,.014+.005*level,.051),tread,a)
   a+=.074
   block((side*.046,.679*cos(a),.679*sin(a)),(.022+.003*level,.023,.048),
         (jade,gold,red)[level-1] if i%8==0 else ink,a)
 complete('Tread'+str(level),(level*1.55,-1.34,-.69))
ring((-.147,0,0),(.147,0,0),.043,ink,20)
hoop(.18,.007,.036,silver,-.09)
for i in range(6):
 t=i*pi/3
 ring((-.09,0,0),(-.09,.18*cos(t),.18*sin(t)),.009,silver,6)
wheel=complete('Wheel',(0,-1.34,-.69))
for name in ['Casing','StockTread']:
 item=bpy.data.objects[name]
 item.location=wheel.location.copy()
 rearPart=item.copy();scene.collection.objects.link(rearPart)
 rearPart.name='Rear'+name;rearPart.location=v(0,-1.34,1.79)
rear=wheel.copy();scene.collection.objects.link(rear);rear.name='Rear';rear.location=v(0,-1.34,1.79)
# Linkage frame and drivetrain
bb=(0,-1.39,.91);head=(0,-.42,-.11);seat=(0,-.6,1.21)
tube(jade,.083,bb,(0,-1.22,.51),head,(0,-.13,.022),n=16)
tube(jade,.06,(0,-.24,-.03),seat,bb)
tube(ink,.036,seat,(0,-.37,1.28))
block((0,-.344,1.29),(.23,.081,.45),black,-.12)
for s in [-1,1]:
 tube(jade,.034,(s*.064,-1.32,.87),(s*.132,-1.34,1.79),(s*.07,-.88,1.11))
 ring((s*.1,-1.39,.91),(s*.138,-1.39,.91+.32*s),.022,ink)
 block((s*.22,-1.39,.91+.32*s),(.187,.037,.17),red)
 if s>0:
  for y in [-1.24,-1.54]:tube(black,.009,(.132,y,.91),(.132,-1.34+(y+1.39)*.68,1.79))
ring((-.115,-1.39,.91),(.115,-1.39,.91),.078,ink)
ring((.119,-1.39,.91),(.13,-1.39,.91),.155,ink,32)
for i in range(9):ring((.05+i*.009,-1.34,1.79),(.056+i*.009,-1.34,1.79),.198-i*.016,silver,24)
tube(ink,.046,(0,-.56,.43),(0,-.91,1.1))
for i in range(12):
 y=-.58-.023*i;z=.469+.044*i
 ring((0,y,z),(0,y-.01,z+.019),.074,red)
complete('Chassis')
hand=runpy.run_path(str(root/'hands.py'))['hand']
for s in [-1,1]:
 old=set(scene.objects)
 hand(s)
 new=set(scene.objects)-old
 for prefix,x in [('Palm',None),('Index',-75),('Middle',-25),('RingDigit',23),('Little',67)]:
  parts=[o for o in new if o.name.startswith(prefix)]
  bpy.ops.object.select_all(action='DESELECT')
  for o in parts:o.select_set(True)
  bpy.context.view_layer.objects.active=parts[0]
  new=new.difference(parts)
  bpy.ops.object.join()
  o=bpy.context.object;o.name=prefix+('L' if s<0 else 'R')
  # Round the glove shells and the edges of each isolated protective pad.
  mod=o.modifiers.new('Tailored edges','SUBSURF')
  mod.levels=1
  mod.render_levels=1
  bpy.ops.object.modifier_apply(modifier=mod.name)
  pivot=v(s*x*.001,.041,.054) if x is not None else Vector()
  for pt in o.data.vertices:pt.co=pt.co*.5-pivot
  o.location=v(s*.68,.035,.045)+pivot
# Full-face enduro helmet. Cross sections taper into the cheek pads and
# wrap around a recessed eye port. Shop uses this assembled shell in place.
shell=mat('Helmet lacquer','ce3922',.22)
visor=mat('Smoke lens','174459',.52)
def arc(rows,m,steps=40):
 base=len(points)
 for y,w,depth,offset,opening in rows:
  for k in range(steps+1):
   a=opening+(2*pi-2*opening)*k/steps
   points.append(v(w*sin(a),y,offset+depth*cos(a)))
 for j in range(len(rows)-1):
  for k in range(steps):
   i=base+j*(steps+1)+k
   faces.append([i,i+1,i+steps+2,i+steps+1]);colors.append(m)
arc([(.94,.01,.01,-.14,0),(.91,.32,.41,-.14,0),(.81,.57,.65,-.13,0),
 (.62,.74,.87,-.11,0),(.41,.83,.99,-.09,0),(.18,.875,1.05,-.08,0),
 (.09,.89,1.06,-.075,0),(.05,.89,1.06,-.08,1.06),(-.46,.86,1.03,-.08,1.11),
 (-.69,.78,.96,-.1,1.2),(-.77,.7,.87,-.1,1.24)],shell)
arc([(.12,.88,1.05,-.07,0),(.06,.87,1.04,-.07,0),(.02,.84,.99,-.07,0)],ink)
arc([(-.68,.79,.97,-.1,1.19),(-.78,.73,.94,-.1,1.22),
 (-.81,.67,.85,-.1,1.24)],black)
# Curved goggle lens and perimeter seals
for y,h,m in [(.045,.052,black),(-.008,.362,visor),(-.37,.066,ink)]:
 arc([(y,.813,1.03,.024,0),(y-h,.79,1,.025,0)],m)
for side in (-1,1):
 for j in range(3):
  x=side*(.14+j*.205)
  y=[.923,.87,.745][j]
  tube(black,.038,(x,y-.054,-.41),(x,y,-.16),(x,y-.031,.16),n=10)
 ring((side*.84,.18,.19),(side*.91,.18,.19),.098,ink,24)
 ring((side*.91,.18,.19),(side*.926,.18,.19),.055,silver,16)
 ring((side*.926,.18,.19),(side*.93,.18,.19),.027,black,6)
 for j in range(3):
  tube(ink,.028,(side*.869,-.14-.09*j,.21),(side*.876,-.22-.09*j,-.25))
 tube(white,.016,(side*.842,-.39,-.28),(side*.855,-.34,.15),(side*.81,-.37,.4))
# Sculpted peak and chin guard with an inner lining
def loft(rows,paints):
 base=len(points)
 for j,row in enumerate(rows):
  for i,pos in enumerate(row):
   points.append(v(*pos))
   if j:
    k=base+j*len(row)+i
    l=base+j*len(row)+(i+1)%len(row)
    faces.append([k-len(row),l-len(row),l,k]);colors.append(paints[i])
def peak(t):
 y=.315-.101*t*t
 return [(.826*t,y+h+.125*(z-.847),z) for z,h in
         [(.26,-.035),(.26,.035),(1.37-.13*t*t,.035),(1.45-.13*t*t,.014),(1.43-.13*t*t,-.034)]]
loft([peak(j/20) for j in range(-20,21)],[ink,ink,shell,shell,black])
def guard(t):
 a=1.47*t
 return [((.782+r)*sin(a),-.73+.258*t*t+h,(1.18+r)*cos(a)+.05) for r,h in
         [(-.09,.108),(.08,.133),(.122,.088),(.13,-.095),(.105,-.143),(.076,-.202),(-.065,-.184)]]
loft([guard(j/24) for j in range(-24,25)],[ink,shell,shell,shell,ink,black,black])
for j in range(-3,4):
 block((j*.078,-.738,1.355-.006*j*j),(.047,.154,.031),black,.045)
helmet=complete('EnduroHelmet',(-1.72,-.61,0))
for poly in helmet.data.polygons:poly.use_smooth=True
# Sleeve geometry is built around the wrist pivot. The runtime rotates the
# whole mesh with the wrist, including the ribbing and raised seams.
for side in (-1,1):
 suffix='L' if side<0 else 'R'
 def sleeve_point(t,a,r):
  folds=1+.037*sin(a*5+t*16)+.023*sin(a*8-t*22)
  return (side*t*.65+r*folds*cos(a),-t*.62+.89*r*folds*sin(a),t+.14*r*sin(a*2+t*23))
 rows=[(0,.079,black),(.035,.087,ink),(.06,.089,black),(.1,.085,ink),
       (.125,.09,red),(.14,.108,red),(.16,.118,white),(.177,.11,ink),
       (.19,.124,slate),(.206,.123,slate),(.22,.113,slate),(.24,.133,slate),
       (.28,.14,slate),(.315,.13,ink),(.34,.145,slate),(.45,.153,slate),
       (.57,.173,slate),(.8,.19,slate)]
 for j in range(1,len(rows)):
  t0,r0,_=rows[j-1]
  t1,r1,m=rows[j]
  for k in range(32):
   a=k*pi/16
   b=(k+1)*pi/16
   base=len(points)
   points.extend(v(*sleeve_point(t,u,rad)) for t,u,rad in
                 [(t0,a,r0),(t0,b,r0),(t1,b,r1),(t1,a,r1)])
   faces.append([base,base+1,base+2,base+3])
   colors.append(ink if k in (7,8,9) and t0>.2 else m)
 for i in range(7):
  t=.016+i*.009
  tube(ink,.0025,*[sleeve_point(t,k*pi/12,.087+.003*sin(t*22)) for k in range(25)],n=5)
 for t in [.108,.114,.119]:
  tube(gold if t==.114 else ink,.004,*[sleeve_point(t,k*pi/16,.091) for k in range(33)],n=6)
 for a in [7*pi/16,10*pi/16]:
  tube(white,.0025,*[sleeve_point(t,a,rad+.002) for t,rad,_ in rows[10:]],n=6)
 obj=complete('Sleeve'+suffix,(side*1.6,0,-1))
 for poly in obj.data.polygons:poly.use_smooth=True
 # Brake and shifter housings leave the reservoirs through ferrules.
 for j,path in enumerate([
  [(.386,.048,-.063),(.316,.08,-.13),(.171,.091,-.235),(.015,.074,-.31),(-.092,-.038,-.305),(-.114,-.29,-.24)],
  [(.421,.019,-.057),(.308,.044,-.11),(.151,.058,-.19),(-.024,.035,-.248),(-.135,-.082,-.229),(-.15,-.31,-.203)]]):
  path=[(x*side,y,z) for x,y,z in path]
  tube(black,.006 if not j else .0045,*path,n=10)
  ring(path[0],path[1],.012,ink,12,.008)
  ring(path[0],tuple(a+.23*(b-a) for a,b in zip(*path[:2])),.014,silver,12)
 complete('Cable'+suffix)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active;sp.shading.color_type='MATERIAL';sp.shading.show_cavity=True;sp.overlay.show_overlays=False
  sp.region_3d.view_location=(0,-.28,-.49);sp.region_3d.view_distance=2.05
  sp.region_3d.view_rotation=Vector((-4,1,-1)).to_track_quat('-Z','Y')
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Enduro.blend'))
# Bake per-face colours on the export copy only.
for o in list(scene.objects):
 if o.name=='Chassis' or o.name.startswith('Rear'):continue
 o.select_set(True)
 mesh=o.data
 attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
 for poly in mesh.polygons:
  col=mesh.materials[poly.material_index].diffuse_color
  for i in poly.loop_indices:attr.data[i].color=col
 mesh.materials.clear()
bpy.ops.export_scene.gltf(filepath=str(out/'Enduro.glb'),use_selection=True,export_format='GLB',export_vertex_color='ACTIVE',export_materials='NONE',export_yup=True)

