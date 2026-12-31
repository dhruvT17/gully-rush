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
slate=mat('Shell','ced2ca')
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
# A continuous tapered tube with parallel-transported sections. Artist
# coordinates are twice the size in metres, so .035 is a 35 mm clamp.
carbon=mat('Satin carbon','1b1c21',.28)
forged=mat('Forged black','292b31',.27)
edge=mat('Machined lip','50525a',.48)
alloy=mat('Stainless steel','9599a1',.65)
inset=mat('Recess','090a0e')
levelTrim=[forged,mat('Petrol','16665f'),mat('Burnished','99591f'),mat('Copper','9e3525')]

def sweep(sections,m,n=24,axis=(0,1,0)):
 centers=[Vector(row[:3]) for row in sections]
 normal=Vector(axis)
 first=len(points)
 for i,(center,row) in enumerate(zip(centers,sections)):
  tangent=(centers[min(i+1,len(centers)-1)]-centers[max(0,i-1)]).normalized()
  normal=(normal-tangent*normal.dot(tangent)).normalized()
  binormal=tangent.cross(normal)
  for k in range(n):
   angle=2*pi*k/n
   points.append(v(*(center+normal*(row[3]*cos(angle))+binormal*(row[-1]*sin(angle)))))
  if i:
   lo=first+(i-1)*n
   for k in range(n):
    x=lo+k;y=lo+(k+1)%n
    faces.append([x,y,y+n,x+n])
    colors.append(m)
 last=len(points)-n
 faces.extend([list(range(first,first+n))[::-1],list(range(last,last+n))])
 colors.extend([m,m])

def finish_part(name,loc=(0,0,0)):
 o=complete(name,loc)
 for poly in o.data.polygons:
  if len(poly.vertices)==4:poly.use_smooth=True
 return o

def socket(x,y,z,r):
 ring((x,y,z),(x,y+.003,z),r*1.18,inset,20)
 ring((x,y+.003,z),(x,y+.006,z),r,alloy,20,r*.91)
 ring((x,y+.006,z),(x,y+.0064,z),r*.53,inset,6)

def collar(s,x,w,r,m):
 # Small chamfers reflect light at the split clamp edges.
 sweep([(s*(x+t*w),.035,.013,r-k) for t,k in
        [(-.5,.003),(-.41,0),(.41,0),(.5,.003)]],m,28)

def smoothstep(t):
 t=max(0,min(1,t))
 return t*t*(3-2*t)

# Clamp and wrist placement stay fixed on all four workshop profiles.
for level,trim in enumerate(levelTrim):
 loc=(0,level*1.1,-2.4) if level else (0,0,0)
 def section(x,extra=0):
  d=abs(x)
  rise=smoothstep((d-.085)/.224)
  taper=smoothstep((d-.083)/.31)
  arch=sin(pi*max(0,min(1,(d-.083)/.308)))**2
  y=.035*rise+arch*[0,.016,.026,.045][level]
  z=.013*taper+arch*[0,.006,.039,.019][level]
  return (x,y,z,.035-.012*taper+extra)
 sweep([section(x*.009) for x in range(-57,58)],carbon,32)
 for side in (-1,1):
  # Rubber lock-on grip with finely spaced raised ribs.
  collar(side,.647,.283,.033,black)
  for j in range(28):
   x=side*(.536+j*.0084)
   ring((x,.035,.013),(x+side*.0022,.035,.013),.0339,carbon,16)
  for x,w,r in [(.783,.018,.036),(.514,.024,.037),(.47,.022,.029),(.419,.032,.033)]:
   collar(side,x,w,r,forged)
  for x in [.419,.514]:
   ring((x*side,.036,.038),(x*side,.036,.055),.012,forged,20)
   ring((x*side,.036,.055),(x*side,.036,.057),.008,alloy,18)
   ring((x*side,.036,.057),(x*side,.036,.058),.0045,inset,6)
  # Low cylindrical master cylinder and tapered lever pivot.
  sweep([(x*side,y,z,r) for x,y,z,r in
         [(.342,.008,-.044,.009),(.356,.008,-.044,.015),
          (.394,.008,-.044,.022),(.422,.008,-.041,.023),
          (.448,.008,-.034,.019),(.453,.008,-.033,.014)]],carbon)
  ring((.419*side,.032,.012),(.419*side,-.013,-.042),.022,forged,24,.019)
  ring((.419*side,.025,-.042),(.419*side,.031,-.042),.014,forged,20)
 # Sculpted split stem, four pinch bolts and a recessed headset cap.
 sweep([(0,y,z,h,w) for y,z,h,w in
        [(0,.012,.037,.054),(-.004,.035,.038,.054),(-.021,.067,.032,.044),
         (-.034,.096,.029,.039),(-.036,.128,.021,.033)]],
       carbon,32)
 for side in (-1,1):
  x=side*.044
  sweep([(x+d,0,0,r) for d,r in
         [(-.014,.041),(-.011,.045),(.011,.045),(.014,.041)]],carbon,32)
  for z in (-.026,.026):
   ring((x,.022,z),(x,.034,z),.012,forged,18)
   socket(x,.034,z,.0075)
 for y0,y1,r0,r1,m in [(-.113,-.086,.054,.054,carbon),(-.086,-.08,.054,.047,edge),
                        (-.08,-.027,.047,.047,forged),(-.027,-.022,.048,.048,inset),
                        (-.022,-.017,.045,.045,edge),(-.017,-.012,.045,.039,carbon)]:
  ring((0,y0,.106),(0,y1,.106),r0,m,40,r1)
 socket(0,-.012,.106,.012)
 finish_part('Riser'+(str(level) if level else ''),loc)
 for side in (-1,1):
  collar(side,.498,.006,.033,trim)
  for i in range(level+1):
   x=.089+i*.007
   sweep([section(side*x,.00065),section(side*(x+.0025),.00065)],trim,24)
 finish_part('Band'+str(level),loc)

for level,trim in enumerate(levelTrim):
 for s in (-1,1):
  suffix='L' if s<0 else 'R'
  # Forged blade hooks around the index. The contact remains fixed for
  # all tiers. Rotation actuates the entire lever about the piston pin.
  sweep([(s*x,y*.59,z*.65,h,w) for x,y,z,h,w in [
   (0,0,0,.017,.018),(.019,-.006,-.007,.013,.014),
   (.046,-.034,-.031,.011,.012),(.074,-.056,-.051,.01,.011),
   (.096,-.068,-.057,.009,.011),(.119,-.076,-.056,.009,.012),
   (.155,-.086,-.046,.011,.012),(.172,-.087,-.048,.013,.014),
   (.184,-.086,-.057,.014,.012),(.188,-.086,-.064,.009,.007)]],carbon,18)
  ring((0,-.018,0),(0,.026,0),.017,forged,24)
  socket(0,.026,0,.009)
  finish_part('Lever'+suffix+str(level),(.419*s,-.012,-.042) if not level else (s*1.3,level*.6,-2))
 for s in (-1,1):
  ring((s*.378,.024,-.044),(s*.439,.024,-.044),.012,trim,20)
  for x in [.384,.431]:socket(s*x,.034,-.044,.005)
  ring((s*.349,.008,-.044),(s*.356,.008,-.044),.013,trim,16)
 finish_part('BrakeCap'+str(level),(0,level*.6,-3.1))
 # Compact thumb paddle with a rounded, knurled pressing surface.
 ring((.419,.012,.022),(.419,-.035,.022),.036,carbon,28,.032)
 ring((.419,-.035,.022),(.419,-.04,.022),.032,trim,28,.028)
 sweep([(.418,-.028,.04,.009),(.411,-.04,.075,.008),(.414,-.047,.097,.008),
        (.43,-.049,.111,.009),(.45,-.048,.118,.012)],carbon,16)
 sweep([(.434,-.048,.118,.005,.007),(.447,-.047,.119,.01,.018),
        (.482,-.045,.119,.011,.023),(.498,-.043,.119,.01,.019),
        (.506,-.043,.119,.006,.011)],forged,20)
 for j in range(4+level):
  x=.452+.006*j
  ring((x,-.037,.108),(x,-.036,.129),.0017,trim,8)
 finish_part('Shifter'+str(level),(0,level*.6,-3.6))
# Twin stanchions share the line through the head bearings and dropouts.
def fork_z(y):return -.69+(y+1.34)*.63
def strut(x,y):return (x,y,fork_z(y))
for s in [-1,1]:
 x=s*.143
 ring(strut(x,-.18),strut(x,-.95),.037,gold,36)
 for y in [-.216,-.476]:
  ring(strut(x,y+.042),strut(x,y-.042),.051,black,36)
  tube(ink,.036,strut(x,y),(x*.71,y+.003,fork_z(y)+.014),(0,y,fork_z(y)+.019),n=24)
  for h in [-.02,.02]:
   ring((x,y+h,fork_z(y+h)+.041),(x,y+h,fork_z(y+h)+.051),.009,tread,6)
 for y,r,m in [(-.17,.051,black),(-.158,.046,tread),(-.146,.04,black),(-.134,.031,blue),
               (-.122,.028,blue),(-.11,.014,ink),(-.098,.009,silver)]:
  ring(strut(x,y),strut(x,y+.012),r,m,32 if m!=silver else 6)
 for k in range(12):
  a=k*pi/6
  ring((x+.034*cos(a),-.132-.015*sin(a),fork_z(-.132)+.027*sin(a)),
       (x+.034*cos(a),-.126-.015*sin(a),fork_z(-.126)+.027*sin(a)),.0028,silver,6)
crown=complete('Crown')
for poly in crown.data.polygons:poly.use_smooth=len(poly.vertices)==4
for s in [-1,1]:
 x=s*.143
 ring(strut(x,-.696),strut(x,-1.34),.055,ink,28,.044)
 for i in range(4):
  y=-.708-i*.019
  ring(strut(x,y),strut(x,y-.016),.058,black if i else tread,28)
# Rounded arch over the tyre.
arch=[(.143*cos(k*pi/24),-.79+.241*sin(k*pi/24),-.546-.111*sin(k*pi/24)) for k in range(25)]
tube(ink,.029,*arch,n=16)
complete('Lowers')

# Hydroformed frame, with a tapered shoulder, headset seals and graphics
# laid into the paint on a bias. It stays with the chassis during steering.
citron=mat('Ochre lacquer','ffc51b',.14)
carbon=mat('Carbon inset','222932',.20)
for y,r,m in [(-.121,.061,black),(-.14,.064,tread),(-.159,.066,black),(-.178,.073,ink)]:
 ring((0,y,.107+(y+.121)*.63),(0,y-.019,.107+(y+.102)*.63),r,m,40)
ring((0,-.197,.057),(0,-.408,-.076),.077,citron,40,.068)
rings=[(-.048,-.249,.071,.063),(.025,-.249,.084,.083),(.089,-.257,.086,.08),
       (.126,-.262,.084,.08),(.147,-.265,.083,.08),(.193,-.27,.081,.078),
       (.212,-.274,.08,.077),(.35,-.296,.075,.073),(.58,-.335,.066,.064),(.82,-.383,.06,.056)]
def curved(x):return math.copysign(abs(x)**.72,x)
for j,(z,y,w,h) in enumerate(rings):
 start_index=len(points)
 for i in range(48):
  a=i*pi/24
  x=curved(cos(a))*w
  bias=.54*x if 3<=j<=6 else 0
  points.append(v(x,y+curved(sin(a))*h-bias*.14,z+bias))
  if j:
   m=start_index+i;n=start_index+(i+1)%48
   faces.append([m-48,n-48,n,m])
   colors.append(carbon if j in (4,6) else citron)
top=complete('TopTube')
for poly in top.data.polygons:poly.use_smooth=len(poly.vertices)==4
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
for i in range(48):
 t=i*pi/24
 for s in (-1,1):
  a=t+.019*s
  block((s*.019,.699*cos(a),.699*sin(a)),(.029,.013,.042),tread,a)
  a+=.072
  block((s*.047,.678*cos(a),.678*sin(a)),(.021,.017,.037),tread,a)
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
 suffix='L' if s<0 else 'R'
 def local(x,y,z):
  return v(s*(.651+.00083*x),.035+.00074*y,.022+.0008*z)
 bones=bpy.data.armatures.new('Skeleton'+suffix)
 rig=bpy.data.objects.new('HandRig'+suffix,bones)
 scene.collection.objects.link(rig)
 rig.show_in_front=True
 bones.display_type='STICK'
 bpy.context.view_layer.objects.active=rig
 bpy.ops.object.mode_set(mode='EDIT')
 segments={}
 def joint(name,a,b,parent=None):
  bone=bones.edit_bones.new(name+suffix)
  bone.head=local(*a)
  bone.tail=local(*b)
  if parent:bone.parent=bones.edit_bones[parent+suffix]
  segments[name]=(bone.head.copy(),bone.tail.copy())
 joint('Wrist',(65,-19,139),(24,6,72))
 joint('Palm',(24,6,72),(0,45,-12),'Wrist')
 digits={'Thumb':[(-34,-4,76),(-72,-25,46),(-92,-53,1),(-67,-54,-60)],
         'Index':[(-75,63,6),(-80,29,-74),(-94,-83,-129),(-95,-149,-95)]}
 for name,x,y in [('Middle',-25,70),('RingDigit',23,66),('Little',67,57)]:
  digits[name]=[(x,y,5),(x,32,-69),(x,-29,-82),(x,-53,-20)]
 for name,path in digits.items():
  for j in range(3):
   joint(name+str(j),path[j],path[j+1],'Palm' if not j else name+str(j-1))
 bpy.ops.object.mode_set(mode='OBJECT')
 bpy.ops.object.select_all(action='DESELECT')
 for o in sorted(new,key=lambda obj:obj.name):
  o.select_set(True)
  part='Thumb' if o.name.startswith('Palm thumb') else o.name.split()[0]
  for pt in o.data.vertices:
   x,y,z=pt.co
   pt.co=local(s*x*1000,z*1000,-y*1000)
  o.vertex_groups.new(name=part).add(list(range(len(o.data.vertices))),1,'REPLACE')
 bpy.context.view_layer.objects.active=o
 bpy.ops.object.join()
 glove=bpy.context.object
 glove.name='Glove'+suffix
 groups={key:glove.vertex_groups.new(name=key+suffix) for key in segments}
 for pt in glove.data.vertices:
  part=glove.vertex_groups[pt.groups[0].group].name
  candidates=['Palm','Wrist'] if part=='Palm' else ['Palm']+[part+str(i) for i in range(3)]
  weights={}
  for key in candidates:
   base_point,end=segments[key]
   axis=end-base_point
   t=max(0,min(1,(pt.co-base_point).dot(axis)/axis.length_squared))
   dist=(pt.co-base_point-axis*t).length
   weights[key]=1/(dist*dist+.000045)**2
  total=sum(weights.values())
  for key,w in weights.items():groups[key].add([pt.index],w/total,'REPLACE')
 for key in ['Palm',*digits]:
  glove.vertex_groups.remove(glove.vertex_groups[key])
 smooth=glove.modifiers.new('Tailored edges','SUBSURF')
 smooth.levels=smooth.render_levels=1
 bpy.ops.object.modifier_apply(modifier=smooth.name)
 for face in glove.data.polygons:face.use_smooth=True
 glove.parent=rig
 glove.modifiers.new('Finger articulation','ARMATURE').object=rig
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
 # Elbow points outboard. Cross sections are perpendicular to the
 # forearm axis to avoid pinching when the wrist rolls over the brake.
 def sleeve_point(t,a,r):
  folds=1+(.014+.03*min(1,t*5))*sin(a*6+t*13)+.017*sin(4*a-t*31)
  u=r*folds*cos(a);v1=r*folds*sin(a)
  return (side*(t+.49*u+.064*v1),-.135*t+.986*v1,.54*t-.872*u+.093*v1)
 rows=[(-.077,.074,black),(-.043,.08,ink),(.015,.079,black),(.05,.078,black),
       (.057,.082,ink),(.064,.08,black),(.11,.083,black),(.118,.089,ink),
       (.135,.092,black),(.151,.09,blue),(.166,.093,black),(.21,.106,ink),
       (.229,.116,ink),(.242,.113,ink),(.265,.12,ink),(.321,.126,ink),
       (.34,.135,ink),(.36,.132,ink),(.39,.139,ink),(.405,.13,ink),(.43,.148,ink),(.47,.149,ink),(.68,.178,ink),(.95,.18,ink)]
 n=40
 for j,(t,r,m) in enumerate(rows):
  base=len(points)
  points.extend(v(*sleeve_point(t,2*pi*k/n,r)) for k in range(n))
  if j:
   for k in range(n):
    i=base+k;q=base+(k+1)%n
    f=[i-n,q-n,q,i]
    faces.append(f if side>0 else f[::-1])
    colors.append(black if k in (6,7) and t>.15 else m)
 for i in range(10):
  t=.02+i*.009
  tube(ink,.0015,*[sleeve_point(t,k*pi/16,.08+.02*t) for k in range(33)],n=5)
 for a in [.93,1.29]:
  tube(tread,.0016,*[sleeve_point(t,a,r+.001) for t,r,_ in rows[9:]],n=5)
 obj=complete('Sleeve'+suffix,(side*1.6,0,-1))
 for poly in obj.data.polygons:poly.use_smooth=True
 # Soft swept hose arcs clear the crown and the stem cap.
 for j in range(2 if side==1 else 1):
  p0=Vector((.342*side,.008,-.044) if not j else (.41,-.032,.014))
  p1=Vector((.106*side,.06-j*.14,-.073+j*.211))
  p2=Vector((-.118*side,.047-j*.22,-.207+j*.38))
  p3=Vector((-.146*side,-.36,-.214) if not j else (-.056,-.175,.104))
  def hose(t):
   return p0*(1-t)**3+3*p1*t*(1-t)**2+3*p2*t*t*(1-t)+p3*t**3
  sweep([(*hose(k/28),.005 if not j else .004) for k in range(29)],black,10)
  ring(hose(0),hose(.052),.01,carbon,14,.007)
  ring(hose(.014),hose(.024),.011,edge,14)
 finish_part('Cable'+suffix)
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
 if o.type!="MESH":continue
 mesh=o.data
 attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
 for poly in mesh.polygons:
  col=mesh.materials[poly.material_index].diffuse_color
  for i in poly.loop_indices:attr.data[i].color=col
 mesh.materials.clear()
bpy.ops.export_scene.gltf(filepath=str(out/'Enduro.glb'),use_selection=True,export_format='GLB',export_vertex_color='ACTIVE',export_materials='NONE',export_yup=True)

