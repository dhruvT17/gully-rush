import {cockpit} from './cockpit.js'
import {landscape} from './landscape.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const world=new T.Scene(), cam=new T.PerspectiveCamera(72,1,.03,140)
const renderer=new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
onresize=()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
onresize()
world.background=new T.Color(0xffebc9)
world.fog=new T.FogExp2(0xffebc9,.029)
world.add(cam,new T.HemisphereLight(0xfff9ee,0xe7c3af,1.35))
const sun=new T.DirectionalLight(0xffe5bc,3)
sun.position.set(7,10,4);world.add(sun)
const teal=0x106461,gold=0xffb126,dark=0x203638,red=0xdc5536
import {path, ground, ramps, newRide, step, rampHeight} from './physics.js'
const batches=new Map()
function box(x,y,z,w,h,l,color,parent){
 const geo=new T.BoxGeometry(w,h,l)
 if(!parent){
  if(!batches.has(color)) batches.set(color,[])
  batches.get(color).push(geo.translate(x,y,z));return
 }
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color}))
 mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
for(let d=-6;d<=492;d++){
 const x=path(d),y=ground(d)

 for(const s of [-1,1]){
  box(x+s*3,y,-d,.33,.4,1.04,d%4<2?0xa5402d:0xffefcd)
  if(d%7 || (s===1 && d%91<49) || (s===-1 && d%91>68))continue
  const a=x+s*5.85,h=4+Math.abs(d%5)
  box(a,y+h/2-1,-d,4,h+2,6.8,[0x55bbb3,0xff9071,0xfab545,0x98c78f][Math.abs(d+s)%4])
  box(a,y+h,-d,4.6,.25,7,d%2?red:dark)
  for(let i=-2;i<=2;i+=2)box(a-s*2,y+3.35,-d+i,.13,1.45,1.05,teal)
  for(let k=-2;k<=2;k+=2){
   box(a-s*2.11,y+3.35,-d+k,.11,1.23,.84,0x233444)
   box(a-s*2.18,y+3.35,-d+k,.07,1.25,.07,0xe6bb86)
   box(a-s*2.18,y+3.46,-d+k,.07,.06,.9,0xe6bb86)
   box(a-s*2.2,y+2.68,-d+k,.45,.13,1.2,0x77412e)
  }
  if(h>5){
   box(a-s*2.38,y+4.32,-d,1,.16,6,0x713425)
   box(a-s*2.83,y+5.14,-d,.1,.11,6,0x713425)
   for(let n=-12;n<=12;n++)box(a-s*2.83,y+4.73,-d+n*.25,.06,.81,.06,0x87452d)
  }
  for(const side of [-1,1]){
   box(a-s*2.1,y+.8,-d+side*2,.26,1.65,1.7,0x442924)
   box(a-s*2.35,y+.42,-d+side*2,.65,.84,1.8,0x975032)
   for(let n=-3;n<=3;n++)box(a-s*2.4,y+.94,-d+side*2+n*.24,.32,.22,.21,n%2?gold:0xb43e20)
  }
  box(a-s*2,y+1,-d,.2,2.3,1.5,dark)
  for(let i=-3;i<=3;i++)box(a-s*2.4,y+2.35,-d+i,1.3,.18,.99,i%2?0xffebca:d%2?red:gold)
 }
 if(d%21===0 && d>0)for(let i=-6;i<=6;i++)box(x+i*.52,y+4+i*i*.024,-d,.49,.46,.045,[teal,gold,red][Math.abs(i)%3])
}
for (const lip of ramps) {
  for (let i = 0; i < 12; i++) {
    const d = lip - 3 + (i + 0.5) / 4
    const height = rampHeight(d)
    box(path(d), ground(d) + height / 2, -d, 5.6, height, 0.26, i % 2 ? 0xb47743 : 0xa56a3c)
  }
}
for(let i=-1;i<=1;i++)box(path(480)+i*2.8,i?ground(480)+2:ground(480)+4,-480,i?.4:6,i?4:.55,.45,gold)
for(const [color,list] of batches){
 const mesh=new T.Mesh(mergeGeometries(list),new T.MeshStandardMaterial({color}))
 mesh.castShadow=mesh.receiveShadow=true;world.add(mesh)
}
const hazards=Array.from({length:10},(_,i)=>{
 const d=40+i*45,x=path(d)+[0,1.4,-1.4][i%3],dog=i%2===0
 const group=new T.Group();world.add(group);group.position.set(x,ground(d),-d)
 if(dog){
  box(0,.34,0,.76,.31,.34,0xb96829,group)
  box(.34,.56,0,.32,.34,.35,0xd48840,group)
  for(const s of [-1,1]){box(.34,.77,.11*s,.13,.16,.09,dark,group);box(.25*s,.14,0,.11,.28,.26,0xb96829,group)}
 }else{
  box(0,.52,0,1.15,1,1,0x99542e,group)
  for(const h of [.16,.88])box(0,h,0,1.21,.13,1.04,gold,group)
 }
 group.children.forEach(m=>m.castShadow=true);return {d,x,dog,group}
})
const draw=cockpit(renderer),lightScene=landscape(world,renderer,sun,path,ground)
const keys=new Set(),panel=document.querySelector('section'),hud=document.querySelector('aside')
let ride,time,mode,coins,notice,accumulator
function screen(title,line){
 mode=title;panel.hidden=!title
 panel.innerHTML='<b>GULLY RUSH　 /　 DOWNHILL</b><h1>'+title+'</h1>'+line
}
function reset(){
 ride=newRide();accumulator=coins=notice=0;time=60
 hazards.forEach(o=>o.group.visible=true)
 screen('','')
}
reset();screen('Bazaar Lane','Deliver the tiffin in 60 seconds. Hop dogs, dodge crates and ride the ramps.<p>Press ENTER to ride</p>')
onkeydown=e=>{
 keys.add(e.code)
 if(e.repeat)return
 if(e.code==='KeyR'||e.code==='Enter'&&mode)reset()
 if(e.code==='KeyP'&&(!mode||mode==='Paused'))mode?screen('',''):screen('Paused','P to resume')
 if(e.code==='Space'&&!mode)ride.hop=0.1
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();if(!mode)screen('Paused','P to resume')}
const held=(a,b)=>Number(keys.has('Key'+a)||keys.has('Arrow'+b))
let last=performance.now()
renderer.setAnimationLoop(now=>{
 const dt=Math.min(.2,(now-last)/1000);last=now
 const steer=held('D','Right')-held('A','Left')
 if(!mode){
  const input = {turn: steer, brake: held('S','Down'), pedal: held('W','Up')}
  accumulator += dt
  while (accumulator >= 1/120 && !mode) {
    accumulator -= 1/120
    step(ride,input,1/120)
    time -= 1/120
  const {d,x,y} = ride
  function hit(n){
    time -= n
    notice = now + 850
    Object.assign(ride,{v:3,x:path(d),steering:0,y:0,vy:0,hop:0})
  }
  if(Math.abs(x-path(d))>2.8)hit(8)
  for(const o of hazards)if(o.group.visible&&d>=o.d){
   o.group.visible=false
   if(Math.abs(x-o.x)<(o.dog?.68:.84)){
    if(o.dog&&y>.57)coins+=15
    else hit(o.dog?3:8)
   }
  }
  if(time<=0)screen('Too cold!','R to retry')
  else if(d>=480){
   coins+=50
   const best=Math.min(Number(localStorage.bazaarBest||60),60-time)
   localStorage.bazaarBest=best
   screen('Delivered!',coins+' coins　 ·　 Best '+best.toFixed(2)+' s　 ·　 R to retry')
  }
 }
 }
 const {d,x,y,v,steering,compression} = ride
 const height = ground(d) + Math.max(y,rampHeight(d))
 cam.position.set(x,height+1.55-compression,-d)
 cam.fov = 70 + Math.max(0,v-8)*0.85
 cam.updateProjectionMatrix()
 const lookAhead = 6 + v * 0.55
 cam.lookAt(path(d+lookAhead),ground(d+lookAhead)+.6,-d-lookAhead)
 cam.rotateZ(-steering * 0.065)
 hud.textContent=Math.max(0,time).toFixed(1)+' s　● '+coins
 hud.style.color=now<notice?'salmon':'ivory'
 document.querySelector('progress').value=d
 lightScene(x,ground(d),-d);draw(world,cam,v,d,steering,y-compression,dt)
})

