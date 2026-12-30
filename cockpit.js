import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export function cockpit(renderer){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10),bike=new T.Group()
 camera.position.z=4
 const light=new T.DirectionalLight(0xffecd5,3)
 light.position.set(-4,6,3)
 scene.add(bike,light,new T.HemisphereLight(0xe3f7ff,0x927566,1.6))
 const black=0x171c25,pad=0x343947,orange=0xff6014,metal=0xbac6ce
 function piece(g,c,x=0,y=0,z=0){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.49,metalness:c===metal?.45:.12}))
  m.position.set(x,y,z);bike.add(m);return m
 }
 const block=(x,y,z,w,h,l,c)=>piece(new RoundedBoxGeometry(w,h,l,3,.024),c,x,y,z)
 function pipe(c,r,...p){
  return piece(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(a=>new T.Vector3(...a))),28,r,16),c)
 }
 function cap(x,y,z,r,c){
  piece(new T.CylinderGeometry(r,r,.018,24),c,x,y,z).rotation.x=Math.PI/2
 }
 pipe(0x00a89f,.081,[0,-.6,.05],[0,-.24,0],[0,-.06,0])
 block(0,-.19,-.04,.39,.07,.11,black)
 for(const s of [-1,1]){
  const X=n=>n*s
  pipe(black,.034,[0,0,0],[X(.15),0,0],[X(.28),.036,0],[X(.71),.036,.01])
  for(const [x,r,w,c] of [[.61,.047,.24,black],[.49,.052,.022,orange],[.428,.046,.028,pad],[.72,.05,.018,orange]]){
   piece(new T.CylinderGeometry(r,r,w,32),c,X(x),.036,.01).rotation.z=Math.PI/2
  }
  pipe(black,.006,[X(.43),.038,-.04],[X(.22),.119,-.09],[-X(.04),.085,-.13],[-X(.13),-.2,-.14])
  pipe(pad,.014,[X(.415),.02,0],[X(.42),-.046,0],[X(.54),-.062,0],[X(.59),-.044,0])
  cap(X(.425),.03,.06,.012,metal)
  pipe(orange,.103,[X(1.23),-.45,.29],[X(.89),-.16,.22],[X(.72),-.042,.15])
  pipe(black,.093,[X(.77),-.073,.17],[X(.72),-.038,.15],[X(.67),0,.1])
  block(X(.645),.032,.079,.191,.16,.12,black).rotation.z=-s*.39
  for(let i=0;i<4;i++){
   const x=X(.57+i*.042)
   block(x,.081,.082,.04,.094,.094,pad).rotation.z=-s*.18
   block(x,.098,.133,.031,.035,.013,black)
  }
  block(X(.645),.026,.149,.112,.032,.012,orange).rotation.z=-s*.38
  block(X(.578),-.023,.055,.076,.064,.085,black).rotation.z=s*.8
  cap(X(.15),-.18,.04,.041,black);cap(X(.15),-.18,.06,.027,0x198fff)
 }
 block(0,-.039,.04,.134,.16,.11,black)
 cap(0,-.071,.11,.042,orange);cap(0,-.071,.124,.023,black)
 block(0,.077,.091,.142,.144,.07,pad)
 const face=document.createElement('canvas');face.width=face.height=160
 const ctx=face.getContext('2d'),map=new T.CanvasTexture(face)
 map.colorSpace=T.SRGBColorSpace
 const display=new T.Mesh(new T.PlaneGeometry(.119,.119),new T.MeshBasicMaterial({map}))
 display.position.set(0,.077,.13);bike.add(display)
 const tyre = new T.Group()
 bike.add(tyre)
 tyre.position.set(0, -0.23, -0.48)
 const rubber = piece(new T.TorusGeometry(.34,.038,12,64),black)
 tyre.add(rubber)
 rubber.rotation.y = Math.PI/2
 for(let i=0;i<44;i++){
   const angle = i * Math.PI/22
   const tread = block(0,.38*Math.cos(angle),.38*Math.sin(angle),.056,.012,.03,pad)
   tread.rotation.x = angle
   tyre.add(tread)
 }
 let speed,lean=0
 renderer.autoClear=false
 return (world,view,v,d,turn,jump,dt)=>{
  if(speed!==Math.round(v*3.6)){
   speed=Math.round(v*3.6)
   ctx.fillStyle='#0b151e';ctx.fillRect(0,0,160,160)
   ctx.textAlign='center';ctx.font='bold 88px Arial';ctx.fillStyle='white';ctx.fillText(speed,80,100)
   ctx.font='bold 24px Arial';ctx.fillStyle='#52ffdf';ctx.fillText('KM/H',80,133);map.needsUpdate=true
  }
  lean=T.MathUtils.damp(lean,turn,8,dt)
  camera.left=-view.aspect;camera.right=view.aspect;camera.updateProjectionMatrix()
  bike.scale.setScalar(Math.min(1.94,view.aspect))
  bike.position.y=-.53+.009*Math.sin(d*2)+jump*.065
  tyre.rotation.x = -d / .38
  tyre.position.x = lean * .035
  tyre.position.y = -.23 + .045 * jump
  bike.rotation.set(jump*.12,-lean*.16,-lean*.075)
  renderer.clear();renderer.render(world,view);renderer.clearDepth();renderer.render(scene,camera)
 }
}


