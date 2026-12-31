"""Run in Blender background mode. Coordinates in metres. Exports a kit for instancing."""
from pathlib import Path
import bpy, math, random, numpy as np
from mathutils import Vector as V
from math import pi, sin, cos
out=Path(__file__).resolve().parent/'Generated'
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(512)
r=random.uniform
rng=np.random.default_rng(91)
N=512
def save(name,pix):
 image=bpy.data.images.new(name,width=N,height=N,alpha=True)
 image.pixels.foreach_set(np.clip(pix,0,1).astype('f').ravel())
 image.filepath_raw=str(out/(name+'.png'));image.file_format='PNG'
 image.save();image.pack()
 return image
def noise(h,w):
 a=rng.normal(size=(h,w))
 y,x=np.indices((N,N))*np.array([h/N,w/N])[:,None,None]
 i,j=y.astype(int),x.astype(int)
 u=x-j;v=y-i
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 return ((1-u)*a[i,j]+u*a[i,(j+1)%w])*(1-v)+((1-u)*a[(i+1)%h,j]+u*a[(i+1)%h,(j+1)%w])*v
y,x=np.indices((N,N))/N
wear=noise(6,7)*.04+noise(27,26)*.035+noise(80,80)*.026+noise(240,240)*.035
wash=noise(5,90)*.085
patina=np.maximum(0,.28-y+wear)*1.1+np.maximum(0,y-.78+wash)*.84
base=.85+wear+noise(N,N)*.045-patina-(wear<-.106)*.19
plaster=save('Limewash',np.stack((base,base*.968,base*.89,np.ones_like(x)),axis=-1))
# A branching spray, with leaf tips cut out by the alpha channel.
p=np.zeros((N,N,4));p[:,:,:3]=(.10,.23,.042)
def mark(a,b,w,col):
 x,y=a;dx,dy=b[0]-x,b[1]-y
 x0=max(0,int(min(x,b[0])-w-2));y0=max(0,int(min(y,b[1])-w-2))
 x1=min(N,int(max(x,b[0])+w+2));y1=min(N,int(max(y,b[1])+w+2))
 if x0>=x1 or y0>=y1:return
 j,i=np.mgrid[y0:y1,x0:x1];q=max(1,dx*dx+dy*dy)
 t=((i-x)*dx+(j-y)*dy)/q
 mask=(((i-x)*dy-(j-y)*dx)**2/q < w*w*(.015+4*t*(1-t)))&(t>=0)&(t<=1)
 p[y0:y1,x0:x1][mask]=(*col,1)
def spray(a,angle,length,depth):
 b=(a[0]+length*cos(angle),a[1]+length*sin(angle))
 mark(a,b,depth+1,(.13,.077,.025))
 for i in range(1,10):
  f=i/10
  c=(a[0]*(1-f)+b[0]*f,a[1]*(1-f)+b[1]*f)
  for sign in [-1,1]:
   t=angle+sign*r(.51,1.28)
   if depth and i%2==1:spray(c,t,length*(1-f*.51)*r(.43,.54),depth-1)
   else:
    g=r(.14,.58)*(.65+c[1]/810)
    l=r(18,41)
    tip=(c[0]+l*cos(t),c[1]+l*sin(t))
    w=r(5,11)
    mark(c,tip,w,(g*.55,g*.78,g*.19))
    mid=(c[0]+w*.43*sin(t),c[1]-w*.43*cos(t))
    mark(mid,tip,w*.58,(g*.84,g,g*.32))
    mark(c,tip,.62,(g,g*.95,g*.49))
spray((256,6),pi/2,426,2)
leaves=save('Spray',p)
def material(name,image=None,vertex=True):
 m=bpy.data.materials.new(name);m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.82
 if vertex:
  c=nt.nodes.new('ShaderNodeVertexColor');c.layer_name='Color'
  nt.links.new(c.outputs[0],bs.inputs['Base Color'])
 if image:
  tex=nt.nodes.new('ShaderNodeTexImage');tex.image=image
  nt.links.new(tex.outputs[0],bs.inputs['Base Color'])
  if image==leaves:nt.links.new(tex.outputs[1],bs.inputs['Alpha'])
 return m
paint=material('Hand painted joinery')
leafMat=material('Leaf spray',leaves,False)
lime=material('Mineral limewash',plaster,False)
P=[];F=[];C=[];UV=[]
def face(coords,col,uv=None):
 i=len(P);P.extend(coords);F.append(tuple(range(i,i+len(coords))));C.extend([col]*len(coords))
 UV.extend(uv or [(0,0),(1,0),(1,1),(0,1)][:len(coords)])
def finish(name,loc,mat=paint):
 m=bpy.data.meshes.new(name);m.from_pydata(P,[],F);m.update()
 attr=m.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
 for i,c in enumerate(C):attr.data[i].color_srgb=(*(min(1,v/255) for v in c),1)
 uv=m.uv_layers.new()
 for loop in m.loops:uv.data[loop.index].uv=UV[loop.vertex_index]
 m.materials.append(mat)
 o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);o.location=loc
 P.clear();F.clear();C.clear();UV.clear()
def box(x,y,z,w,d,h,col):
 vs=[(x+i*w/2,y+j*d/2,z+k*h/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face([vs[i] for i in f],col)
def stick(a,b,r1,r2,c,n=7):
 a,b=V(a),V(b);d=(b-a).normalized();u=d.orthogonal().normalized();v=d.cross(u)
 def direction(i):return u*cos(2*pi*i/n)+v*sin(2*pi*i/n)
 for i in range(n):
  l,h=direction(i),direction(i+1)
  face([a+l*r1,a+h*r1,b+h*r2,b+l*r2],tuple(t*r(.8,1.08) for t in c))
wood=(98,59,35);trim=(52,91,82);gold=(196,147,78)
# Local front points toward -Y. Deep reveals and louvres cast real shadows.
for k in range(2):
 frame=trim if k else (109,59,38)
 box(0,0,0,1,.14,1.49,wood)
 for i in range(3):
  for j in range(4):
   box((i-1)*.287,-.076,(j-1.5)*.319,.278,.02,.309,(27+j*10,47+j*13,54+j*14))
 for x in [-.47,-.145,.145,.47]:box(x,-.108,0,.055 if abs(x)>.3 else .027,.075,1.44,frame)
 for z in [-.666,-.32,0,.32,.666]:box(0,-.113,z,.96,.082,.042,frame)
 for s in [-1,1]:
  x=.626*s
  box(x,-.046,0,.234,.085,1.4,frame)
  for i in range(12):
   box(x,-.099,.583-i*.106,.19,.044,.066,tuple(t*r(.86,1.15) for t in frame))
  for z in [-.51,.5]:box(x,-.132,z,.192,.026,.031,(52,46,38))
  for z in [-.694,.698]:box(s*.464,-.141,z,.104,.07,.081,gold)
  stick((s*.39,-.04,-1.02),(s*.39,-.258,-.758),.042,.052,wood)
 for z,w,d,h,c in [(-.739,1.58,.347,.096,wood),(-.802,1.26,.26,.04,frame),(.744,1.61,.308,.083,frame),(.814,1.7,.41,.058,wood),(.775,1.65,.336,.021,gold)]:
  box(0,-d/2,z,w,d,h,c)
 finish('Bay'+str(k),(k*2,-1,1.65))
# House shell with separately placed openings in the game.
box(0,0,0,1,1,1,(255,255,255))
finish('House',(0,1,.5),lime)
for kind in ['Cedar','Oak']:
 pine=kind=='Cedar';H=6.9 if pine else 4.5
 pos=(-3 if pine else 4,1,0)
 # Buttress roots and a tapered, irregular trunk.
 for i in range(7):
  a=i*2*pi/7
  stick((0,0,.51),(.48*cos(a),.48*sin(a),.012),.112,.038,wood,6)
 for j in range(8):
  t=j/8
  stick((.08*t,.02*t,H*t),(.08*(t+.125),.02*(t+.125),H*(t+.125)),
        .19-.166*t,.19-.166*(t+.125),(83,65,47),12)
 sprays=[]
 for i in range(44 if pine else 21):
  a=i*2.4+r(-.2,.2);t=i/(44 if pine else 21)
  h=(1.46 if pine else 1.2)+t*(H-1.42)
  u=V((cos(a),sin(a),0));z=V((0,0,1));cross=z.cross(u)
  start=V((.08*t,.02*t,h))
  length=(1.78*(1-t)**.7+.19 if pine else 1.52-.56*t)*r(.75,1.13)
  tip=start+u*length+z*(r(-.36,.13) if pine else r(.66,1.38))
  stick(start,tip,.052*(1-t)+.021,.009,wood,5)
  for j in range(5):
   f=.23+j*.18
   point=start.lerp(tip,f)
   s=(-1 if j%2 else 1)
   end=point+(u*.38+cross*s*.52+z*(.03 if pine else .56))*r(.64,1.2)
   stick(point,end,.017,.006,wood,3)
   for turn in [0,1]:
    w=(cross*.63+u*(-.33*s)) if not turn else (z*.5+cross*.24)
    extent=(end-point)*1.52+z*(r(-.17,.15) if pine else .15)
    sprays.append((point-u*.16,extent,w*r(.6,1.05)))
 finish(kind+'Bark',pos)
 for index,(base,extent,w) in enumerate(sprays):
  shade=round(205+50*min(1,base.z/H))
  face([base-w,base+w,base+extent+w,base+extent-w],(shade,shade,shade-9))
  if index%2==0:
   tip=base+extent*.55
   branch=extent*.84+V((0,0,-.19 if pine else .22))
   width=w*.71
   face([tip-width,tip+width,tip+branch+width,tip+branch-width],(shade,shade,shade))
 finish(kind+'Leaves',pos,leafMat)
# Recessed timber doors and weathered brass hardware.
for k in range(2):
 frame=[wood,trim][k]
 box(0,-.07,1.2,1.52,.21,2.4,wood)
 for side in [-1,1]:
  x=side*.32
  for j in range(5):
   box(x+(j-2)*.118,-.19,1.13,.116,.06,2.19,tuple(t*r(.84,1.14) for t in frame))
  for y in [.49,1.68]:
   box(x,-.23,y,.53,.047,.82,wood)
   box(x,-.258,y,.448,.037,.736,frame)
   box(x,-.282,y,.386,.029,.666,tuple(t*1.15 for t in frame))
  for y in [.21,2.01]:
   box(side*.5,-.301,y,.24,.024,.054,(50,46,39))
  box(side*.68,-.201,1.18,.115,.13,2.36,wood)
  box(side*.69,-.281,1.18,.035,.033,2.31,gold)
  box(side*.118,-.308,1.1,.092,.036,.255,(64,49,32))
  stick((side*.118,-.31,1.1),(side*.118,-.397,1.1),.025,.056,gold,12)
 box(0,-.206,2.323,1.58,.22,.15,wood)
 box(0,-.19,.034,1.65,.48,.068,(150,135,119))
 finish('Door'+str(k),(k*2,-3,0))
# Ceramic insulators, steel collars and an overhanging lantern.
stick((0,0,-.45),(0,0,4.24),.076,.048,(85,67,51),12)
for y in [.18,3.76,4.04]:
 stick((0,0,y),(0,0,y+.065),.084,.084,(59,63,63),12)
box(0,0,3.98,.08,.65,.08,wood)
for y in [-.26,.26]:
 for z in [4.02,4.08,4.14]:
  stick((0,y,z),(0,y,z+.063),.048,.033,(199,211,205),10)
stick((0,0,3.45),(0,-.4,3.59),.025,.023,(53,54,52))
stick((0,-.4,3.59),(0,-.4,3.34),.023,.028,(53,54,52))
stick((0,-.4,3.34),(0,-.4,3.17),.036,.139,(45,55,55),10)
stick((0,-.4,3.17),(0,-.4,2.89),.106,.083,(255,219,147),10)
stick((0,-.4,2.89),(0,-.4,2.83),.114,.039,(45,55,55),10)
finish('StreetLamp',(5,-3,0))
# Folded cloth with a stitched edge. Instanced along the sagging line.
for j in range(8):
 def point(i,h):
  x=i/8-.5
  return (x,.044*sin(i*1.4)*h+.09*h*h,.5-h+.046*sin(i*.84)*h)
 for a,b,col in [(0,.09,210),(.09,.94,255),(.94,1,194)]:
  face([point(j,b),point(j+1,b),point(j+1,a),point(j,a)],(col,col,col))
finish('Pennant',(6,-3,1))
# Cast iron storm drain with a recessed grate and raised perimeter.
iron=(74,80,77)
box(0,0,-.013,.39,.29,.02,(36,42,44))
for side in [-1,1]:
 box(side*.187,0,0,.016,.29,.018,iron)
 box(0,side*.136,0,.37,.017,.018,iron)
for i in range(13):
 box((i-6)*.027,0,0,.013,.26,.016,iron)
box(0,0,.002,.36,.018,.018,iron)
finish('Drain',(4,-4,.1))
# Rough stone coping with chipped edges on the downhill side.
for i in range(3):
 x=(i-1)*.164
 top=.052+r(-.009,.007)
 shade=r(.81,1.17)
 col=tuple(c*shade for c in (155,139,120))
 section=[(-.198,-.055),(.198,-.055),(.198,top-.017),(.175,top),(-.168,top),(-.198,top-.023)]
 ends=[[(x+dx,y,z) for y,z in section] for dx in [-.081,.081]]
 for j in range(6):
  k=(j+1)%6
  face([ends[0][j],ends[0][k],ends[1][k],ends[1][j]],col)
 for end in ends:
  for j in range(1,5):
   face([end[0],end[j],end[j+1]],col)
finish('Coping',(5,-4,.1))
# A woven canvas strip with a rolled leading edge and a scalloped hem.
for j in range(12):
 x=j/12-.5
 def canvas(u,t):
  return (u,-t, -.36*t-.057*sin(pi*t)+.012*cos(2*pi*u))
 for i in range(10):
  a,b=i/10,(i+1)/10
  u=x+1/12
  face([canvas(x,a),canvas(u,a),canvas(u,b),canvas(x,b)],(246,240,223))
 def hem(u):
  return (u,-1,-.47-.083*cos(pi*u))
 face([canvas(x,1),canvas(x+1/12,1),hem(x+1/12),hem(x)],(232,224,209))
 stick(hem(x),hem(x+1/12),.006,.006,(220,213,195),5)
stick((-.5,-1,-.36),(.5,-1,-.36),.013,.013,(171,157,130),8)
finish('Awning',(7,-4,2))
# A shallow wooden produce crate with an uneven pile of fruit and stems.
for x in [-.39,.39]:
 box(x,0,.09,.036,.61,.18,wood)
for y in [-.29,.29]:
 for j in range(2):
  box(0,y,.059+j*.083,.78,.03,.065,(148,94,59))
for x in [-.36,.36]:
 for y in [-.26,.26]:
  box(x,y,.096,.047,.047,.193,wood)
finish('ProduceTray',(8,-4,0))
for j in range(5):
 for k in range(3):
  x=(j-2)*.138
  y=(k-1)*.159
  z=.19+r(-.025,.027)
  radius=r(.065,.081)
  for h in range(6):
   a,b=(h-3)*pi/6,(h-2)*pi/6
   for i in range(10):
    def skin(t,angle):
     return (x+radius*cos(t)*cos(angle),y+radius*cos(t)*sin(angle),z+radius*sin(t))
    u,v=i*pi/5,(i+1)*pi/5
    face([skin(a,u),skin(a,v),skin(b,v),skin(b,u)],(231,210,175))
  stick((x,y,z+radius*.9),(x+.01,y,z+radius*1.22),.008,.005,(91,75,45),5)
finish('Fruit',(9,-4,0))
# Three modular courses of hand-cut stone. The visible faces have a
# beveled perimeter and an uneven centre, with deep mortar behind them.
for variant in range(3):
 for row in range(9):
  base=row/9
  width=.48 if (row+variant)%2 else .64
  left=-.5-((row+variant)%3)*.11
  while left<.5:
   right=min(.5,left+width*r(.78,1.24))
   a=max(-.5,left)+.004
   b=right-.004
   left=right
   if b-a<.04:continue
   low=base+.004
   high=base+1/9-.004
   depth=r(.011,.025)
   tint=r(.81,1.09)
   color=tuple(t*tint for t in (155,142,126))
   outline=[(a,low+.013),(a+.021,low),(b-.015,low),(b,low+.013),
            (b,high-.014),(b-.017,high),(a+.012,high),(a,high-.016)]
   mid=(a+b)/2
   outer=[(x,-.003,z) for x,z in outline]
   inner=[(x+(mid-x)*.06,-depth*r(.95,1.05),z+((low+high)/2-z)*.19) for x,z in outline]
   for k in range(8):
    n=(k+1)%8
    face([outer[k],outer[n],inner[n],inner[k]],tuple(t*.95 for t in color))
   face(inner,color,[(x+.5,z) for x,y,z in inner])
 finish('Masonry'+str(variant),(variant*1.4,-5,0))
# A rain channel runs along the curb. The trough is sunk between two lips.
for j in range(8):
 x=j/8-.5
 box(x+.0625,0,-.017,.121,.31,.032,(91,87,75))
 for side in (-1,1):
  box(x+.0625,side*.149,.002,.121,.042,.025,(162,151,130))
finish('Channel',(4,-5,.1))
# A hanging vine rooted at a coping seam. Folded leaves catch light on
# two faces each and the entire cluster can be drawn as one instance.
for branch in range(7):
 x=(branch-3)*.131
 run=r(.32,.91)
 a=V((x,.17,.035))
 for i in range(11):
  t=i/10
  b=V((x+.036*sin(7*t+branch),-.035-.04*sin(3*t)-.018*branch,
       .103-run*t*t))
  stick(a,b,.007*(1-.45*t),.005*(1-.55*t),(89,84,42),4)
  for side in (-1,1):
   scale=r(.67,1.29)*(1-.38*t)
   tip=b+V((side*r(.051,.106),r(-.085,.025),r(-.136,-.055)))*scale
   mid=b.lerp(tip,.44)
   w=V((.042,r(-.028,.032),.034*side))*scale
   light=r(.58,1.24)*(1-.28*t)
   tone=tuple(c*light for c in (109,147,61))
   face([b,mid+w,tip],tone)
   face([b,tip,mid-w],tuple(c*.78 for c in tone))
  a=b
finish('TrailingIvy',(7,-3,1))

for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active;sp.shading.type='MATERIAL';sp.overlay.show_overlays=False
  sp.region_3d.view_location=(.5,0,3);sp.region_3d.view_distance=12
  sp.region_3d.view_rotation=V((.2,1,-.2)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Hillside.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Hillside.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_materials='NONE',export_yup=True,export_texcoords=True)
