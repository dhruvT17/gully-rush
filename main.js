import {buildTown} from './world.js'
import {parts, prices, readProfile, save, buy} from './progress.js'
import * as sound from './audio.js'
import {respawn} from './physics.js'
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
buildTown(world,path,ground)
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
  const fur = new T.MeshStandardMaterial({color:0xc57636})
  const body = new T.Mesh(new T.SphereGeometry(.2,12,8),fur)
  body.position.y=.36
  body.scale.set(2,.88,.95)
  group.add(body)
  box(-.42,.51,0,.09,.36,.1,0xb96829,group).rotation.z=.52
  box(.52,.51,0,.19,.13,.2,0xffd699,group)
  box(.62,.55,0,.065,.075,.1,dark,group)
  box(.39,.61,.18,.05,.06,.025,dark,group)
  box(.29,.43,0,.13,.11,.39,red,group)
  box(.34,.56,0,.32,.34,.35,0xd48840,group)
  for(const s of [-1,1]){box(.34,.77,.11*s,.13,.16,.09,dark,group);box(.25*s,.14,0,.11,.28,.26,0xb96829,group)}
 }else{
  box(0,.52,0,1.15,1,1,0x774022,group)
  for(let k=-2;k<=2;k++) box(.22*k,.52,.5,.205,.78,.035,0xc88344,group)
  box(0,.52,.55,1.29,.11,.07,0xe8a651,group).rotation.z=.58
  for(const h of [.16,.88])box(0,h,0,1.21,.13,1.04,gold,group)
 }
 group.children.forEach(m=>m.castShadow=true);return {d,x,dog,group,cleared:false}
})
const draw=cockpit(renderer),lightScene=landscape(world,renderer,sun,path,ground)
const keys = new Set()
const profile = readProfile()
const levels = profile.levels
const menu = document.querySelector('#menu')
const panel = menu.querySelector('article')
const hud = document.querySelector('#hud')
const clock = document.querySelector('#clock')
const stats = document.querySelector('#stats')
const progress = document.querySelector('progress')
const feedback = document.querySelector('#feedback')
const footer = document.querySelector('footer')
const tick = 1/120
let ride = newRide()
let mode, elapsed, coins, combo, chainTime, hornTime, slideTime, slideLock, penalty, accumulator
let duck = 0, lift = 0, feedbackUntil = 0, saved = true
const button = (action,label,style='') => '<button data-action="'+action+'" class="'+style+'">'+label+'</button>'
const bank = () => profile.bank+' coins　·　'+(profile.best ? 'Best '+profile.best.toFixed(2)+' s' : 'First delivery')
const bestLabel = () => '<small>'+bank()+(saved?'':'　·　Session only')+'</small>'

function show(next,html=''){
  if(next==='ride') previousTime=performance.now()
  mode = next
  const playing = mode==='ride'
  menu.hidden = playing
  hud.hidden = footer.hidden = !playing
  feedback.textContent=''
  panel.innerHTML=html
  keys.clear()
}

function title(){
  show('title',bestLabel()+'<h1>Gully<br>Rush</h1><h2>Bazaar Lane</h2>'+
    '<p>Get the tiffin downhill in 60 seconds. Hop over dogs and steer around crates.</p>'+
    button('start','Ride　↵')+button('shop','Upgrade shop','secondary')+
    '<p><small>A/D steer　 W pedal　 S brake　 Space hop</small></p>')
}
function shop(){
  const choices = parts.map(([id,name,description])=>{
    const level=levels[id]
    const price=prices[level]
    const state=price ? price+' coins' : 'Max'
    const disabled=(!price || price>profile.bank) ? ' disabled' : ''
    return '<button data-part="'+id+'"'+disabled+'>'+name+' · '+level+'/3<span>'+description+'</span><span>'+state+'</span></button>'
  }).join('')
  show('shop',bestLabel()+'<h2>Upgrade shop</h2><div id="shop">'+choices+'</div>'+
    button('start','Ride')+button('title','Back','secondary'))
}
function start(){
  ride=newRide()
  elapsed=coins=combo=chainTime=hornTime=slideTime=slideLock=penalty=accumulator=duck=lift=0
  for(const h of hazards){
    h.cleared=false
    h.group.visible=true
    h.group.position.x=h.x
  }
  show('ride')
}
function pause(){
  show('paused','<h2>Paused</h2><p>Q lifts the front wheel. Hold E to duck. Use H to clear a dog ahead.</p>'+
    button('resume','Resume')+button('lean','Lean '+(profile.lean?'on':'off'),'secondary')+
    button('title','Exit ride','secondary'))
}
function finish(success){
  const duration = elapsed + penalty
  const stars = duration<39 ? 3 : duration<49 ? 2 : 1
  if(success){
    coins+=50
    profile.best=Math.min(profile.best||60,duration)
    sound.cue('reward')
  }
  profile.bank+=coins
  saved=save(profile)
  const result = success ? '<h2>Delivered!</h2><div class="star">'+ '★'.repeat(stars)+'☆'.repeat(3-stars)+'</div>' : '<h2>Too cold!</h2>'
  show('results',bestLabel()+result+'<p>'+duration.toFixed(2)+' s including '+penalty.toFixed(1)+' s in penalties<br>+'+coins+' coins'+(success?' including 50 for delivery':'')+'</p>'+
    button('start','Ride again　R')+button('shop','Upgrade shop','secondary')+button('title','Home','secondary'))
}
const actions={start,shop,title,resume:()=>show('ride'),lean:()=>{
  profile.lean=!profile.lean
  saved=save(profile)
  pause()
}}
panel.onclick=e=>{
  const target=e.target.closest('button')
  if(!target) return
  sound.enable()
  if(target.dataset.part && buy(profile,target.dataset.part)){
    saved=save(profile)
    sound.cue('reward')
    shop()
  }else actions[target.dataset.action]?.()
}
function say(message){
  feedback.textContent=message
  feedbackUntil=performance.now()+950
}
function score(amount,label){
  combo=Math.min(5,combo+1)
  chainTime=4
  coins+=amount*combo
  say(label+'  +'+amount*combo)
  sound.cue('reward')
}
function hit(cost){
  const loss=cost*(1-levels.kit*.1)
  penalty+=loss
  combo=slideTime=0
  slideLock=1
  if(cost===8) respawn(ride)
  sound.cue('impact',cost===3?.45:1)
  say('−'+Number(loss.toFixed(1))+' s')
}
function horn(){
  if(hornTime>0) return
  hornTime=3-levels.horn*.45
  sound.cue('horn')
  for(const animal of hazards){
    const distance=animal.d-ride.d
    if(animal.dog && distance>0 && distance<9+levels.horn*2) animal.cleared=true
  }
}
window.onkeydown=e=>{
  if(e.repeat) return
  if(e.target.tagName==='BUTTON' && ['Enter','Space'].includes(e.code)) return
  sound.enable()
  keys.add(e.code)
  if(e.code==='KeyM'){
    const muted=sound.toggle()
    if(mode==='ride') say(muted?'Sound off':'Sound on')
  }
  if(e.code==='KeyR' || e.code==='Enter' && ['title','results'].includes(mode)) start()
  else if(['KeyP','Escape'].includes(e.code)){
    if(mode==='ride') pause()
    else if(mode==='paused') actions.resume()
    else title()
  }else if(mode==='ride'){
    if(e.code==='Space'){ e.preventDefault(); ride.hop=.1 }
    if(e.code==='KeyH') horn()
  }
}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=()=>{keys.clear();if(mode==='ride') pause()}
const held=(key,arrow)=>Number(keys.has('Key'+key)||keys.has('Arrow'+arrow))

function advance(input){
  const previous=ride.d
  step(ride,input,tick)
  elapsed+=tick
  chainTime-=tick
  slideLock-=tick
  hornTime-=tick
  if(chainTime<=0) combo=0
  if(ride.takeoff) sound.cue('lift')
  if(ride.landing) sound.cue('land',Math.min(1,ride.landing/5))
  if(input.skid && input.turn && ride.v>6 && ride.grounded && slideLock<=0){
    slideTime+=tick
  }else if(slideTime>0){
    if(!input.skid && slideTime>.35 && Math.abs(ride.x-path(ride.d))<2.4){
      score(10,'Clean slide')
      slideLock=3
    }
    slideTime=0
  }
  if(Math.abs(ride.x-path(ride.d))>2.8) hit(8)
  for(const hazard of hazards){
    if(hazard.cleared){
      hazard.group.position.x+=tick*4
      if(hazard.group.position.x>path(hazard.d)+3) hazard.group.visible=false
      continue
    }
    if(previous>=hazard.d || ride.d<hazard.d) continue
    const gap=Math.abs(ride.x-hazard.x)-(hazard.dog?.68:.84)
    if(gap<0){
      if(hazard.dog && ride.y>.57) score(15,'Dog jump')
      else hit(hazard.dog?3:8)
    }else if(gap<.35) score(5,'Near miss')
    hazard.group.visible=false
  }
  if(elapsed+penalty>=60) finish(false)
  else if(ride.d>=480) finish(true)
}

let previousTime=performance.now()
title()
let lastMenuFrame=-Infinity
renderer.setAnimationLoop(now=>{
  if(mode!=='ride' && now-lastMenuFrame<100) return
  lastMenuFrame=now
  const dt=Math.max(0,Math.min(.2,(now-previousTime)/1000))
  previousTime=now
  const input={turn:held('D','Right')-held('A','Left'),brake:held('S','Down'),
    pedal:held('W','Up'),skid:keys.has('ShiftLeft')||keys.has('ShiftRight'),levels}
  if(mode==='ride'){
    accumulator+=dt
    while(accumulator>=tick && mode==='ride'){
      accumulator-=tick
      advance(input)
    }
    duck=T.MathUtils.damp(duck,keys.has('KeyE')?1:0,10,dt)
    lift=T.MathUtils.damp(lift,keys.has('KeyQ') && duck<.1 && ride.grounded?1:0,8,dt)
    clock.textContent=Math.max(0,60-elapsed-penalty).toFixed(1)+' s'
    stats.textContent=coins+' coins　×'+Math.max(1,combo)
    progress.value=ride.d
    if(now>feedbackUntil) feedback.textContent=''
  }
  const {d,x,y,v,steering,compression}=ride
  const height=ground(d)+Math.max(y,rampHeight(d))
  cam.position.set(x,height+1.55-compression-duck*.45,-d)
  cam.fov=70+Math.max(0,v-8)*.85
  cam.updateProjectionMatrix()
  const ahead=6+v*.55
  const aim=.75*path(d+ahead)+.25*(x+Math.tan(ride.heading)*ahead)
  cam.lookAt(aim,ground(d+ahead)+.6+y*.48-duck*.28,-d-ahead)
  if(profile.lean) cam.rotateZ(-steering*.065)
  sound.update(ride,mode==='ride',input.brake||input.skid,input.pedal)
  lightScene(x,ground(d),-d)
  draw(world,cam,v,d,steering,y-compression+lift*1.6,dt)
})

