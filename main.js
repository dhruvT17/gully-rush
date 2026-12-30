import {buildTown,loadTown} from './world.js'
import {parts,prices,readProfile,save,buy} from './progress.js'
import * as sound from './audio.js'
import {step,newRide,respawn} from './physics.js'
import {routes,clamp} from './route.js'
import {cockpit} from './cockpit.js'
import {landscape,street,loadArt,prop,place} from './landscape.js'
import {createObstacle,animateDog} from './hazards.js'
import * as T from 'three'

const world=new T.Scene()
const cam=new T.PerspectiveCamera(74,1,.04,170)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.append(renderer.domElement)
function resize(){
  renderer.setSize(innerWidth,innerHeight)
  cam.aspect=innerWidth/innerHeight
  cam.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
resize()
const sun=new T.DirectionalLight(0xffe2b6,3.15)
world.add(sun,new T.HemisphereLight(0xf8faff,0xe0bba2,1.56))
const lightScene=landscape(world,renderer,sun)
let draw
let blur=true
const scenes=new Map()
let route=routes[0], hazards=[], ready=false
const guide=document.getElementById('guide')
const trackName=document.getElementById('trackName')

function buildCourse(course){
  const group=new T.Group()
  street(group,course)
  buildTown(group,course)
  const finish=place(createObstacle('finish'),course,course.length+1.2)
  const lunch=prop('tiffin')
  lunch.position.set(0,.66,.52)
  lunch.scale.setScalar(3)
  finish.add(lunch)
  group.add(finish)
  const hazards=course.hazards.map(([d,x,kind])=>{
    const model=kind==='crate' || kind==='barrel'?prop(kind):createObstacle(kind)
    place(model,course,d,x)
    if(kind!=='dog')model.rotation.x=-Math.atan(course.at(d).grade)
    group.add(model)
    return {d,x,kind,model,dog:kind==='dog',radius:{dog:.65,cart:.8,crate:.61,barrel:.51}[kind]}
  })
  world.add(group)
  return {group,hazards}
}
function selectCourse(course){
  route=course
  if(!scenes.has(course)) scenes.set(course,buildCourse(course))
  scenes.forEach((scene,key)=>scene.group.visible=key===course)
  hazards=scenes.get(course).hazards
  progress.max=course.length
  trackName.textContent=course.name
  resetRide()
}
function resetRide(){
  ride=newRide(route)
  elapsed=coins=combo=chainTime=hornTime=slideTime=slideLock=penalty=accumulator=0
  for(const h of hazards){
    h.cleared=false
    h.run=0
    h.model.visible=true
    place(h.model,route,h.d,h.x)
  }
  guide.hidden=true
  crashedAt=-100
  brokenTurn=null
}
let crashedAt=-100,brokenTurn=null
const bestKey=()=>route.id==='temple'?'templeBest':'best'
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
let feedbackUntil = 0, saved = true
const button = (action,label,style='') => '<button data-action="'+action+'" class="'+style+'">'+label+'</button>'
const bank = () => profile.bank+' coins　·　'+(profile[bestKey()] ? 'Best '+profile[bestKey()].toFixed(2)+' s' : 'First delivery')
const bestLabel = () => '<small>'+bank()+(saved?'':'　·　Session only')+'</small>'

function show(next,html=''){
  if(next==='ride') previousTime=performance.now()
  mode = next
  const playing = mode==='ride'
  menu.hidden = playing
  hud.hidden = footer.hidden = !playing
  feedback.textContent=''
  guide.hidden=true
  panel.innerHTML=html
  keys.clear()
}

function title(){
  resetRide()
  const other=route===routes[0]?routes[1]:routes[0]
  show('title',bestLabel()+'<h1>Gully<br>Rush</h1><h2>'+route.name+'</h2>'+
    '<small>'+route.length+' m　 /　 '+Math.round(-route.at(route.length).y)+' m drop　 /　 '+route.stairs.length+' stair flights</small>'+
    '<p>Deliver the tiffin in '+route.limit+' seconds. Brake before the arrows and lean into the turn.</p>'+
    button('start','Ride　↵')+button('switchRoute',other.name,'secondary')+button('shop','Shop','secondary')+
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
  resetRide()
  show('ride')
}
function pause(){
  show('paused','<h2>Paused</h2><p>Q lifts the front wheel. Hold E to duck. Use H to clear a dog ahead.</p>'+
    button('resume','Resume')+button('lean','Lean '+(profile.lean?'on':'off'),'secondary')+
    button('blur','Speed blur '+(blur?'on':'off'),'secondary')+button('shake','Stair shake '+(profile.shake?'on':'off'),'secondary')+button('title','Exit ride','secondary'))
}
function finish(success){
  const duration = elapsed + penalty
  const stars = duration<route.limit*.66 ? 3 : duration<route.limit*.83 ? 2 : 1
  if(success){
    coins+=50
    profile[bestKey()]=Math.min(profile[bestKey()]||route.limit,duration)
    sound.cue('reward')
  }
  profile.bank+=coins
  saved=save(profile)
  const result = success ? '<h2>Delivered!</h2><div class="star">'+ '★'.repeat(stars)+'☆'.repeat(3-stars)+'</div>' : '<h2>Too cold!</h2>'
  show('results',bestLabel()+result+'<p>'+duration.toFixed(2)+' s including '+penalty.toFixed(1)+' s in penalties<br>+'+coins+' coins'+(success?' including 50 for delivery':'')+'</p>'+
    button('start','Ride again　R')+button('shop','Upgrade shop','secondary')+button('title','Home','secondary'))
}
const actions={start,shop,title,
  switchRoute:()=>{selectCourse(route===routes[0]?routes[1]:routes[0]);title()},
  blur:()=>{blur=!blur;pause()},
  shake:()=>{profile.shake=!profile.shake;saved=save(profile);pause()},
  resume:()=>show('ride'),lean:()=>{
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
  brokenTurn=route.turns.find(t=>ride.d>=t.start && ride.d<=t.end)
  if(cost===8){
    respawn(ride)
    crashedAt=elapsed
  }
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
  if(e.repeat || !ready) return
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
  if(ride.bump) sound.cue('stair',ride.bump)
  const road=route.at(ride.d)
  const edge=road.width/2-.32
  if(Math.abs(ride.x)>edge && ride.grace<=0) hit(8)
  if(ride.skid>.45 && ride.grounded && slideLock<=0 && Math.abs(road.curve)>.015){
    slideTime+=tick
  } else if(slideTime>0 && ride.skid<.3){
    if(slideTime>.24 && Math.abs(ride.x)<edge*.92){
      score(10,'Clean slide')
      slideLock=3
    }
    slideTime=0
  }
  for(const bend of route.turns){
    if(previous<bend.end && ride.d>=bend.end && brokenTurn!==bend && Math.abs(bend.angle)>1.2) score(10,'Sharp turn')
  }
  for(const h of hazards){
    if(h.cleared){
      if(!h.model.visible) continue
      h.run+=tick*4.6
      place(h.model,route,h.d,h.x+h.run)
      if(h.x+h.run>route.at(h.d).width/2+.2) h.model.visible=false
      continue
    }
    if(previous>=h.d || ride.d<h.d) continue
    const gap=Math.abs(ride.x-h.x)-h.radius
    if(gap<0 && ride.grace<=0){
      if(h.dog && ride.y>.57) score(15,'Dog jump')
      else hit(h.dog?3:8)
    }else if(gap>=0 && gap<.27) score(5,'Near miss')
    if(h.dog) h.cleared=true
  }
  if(elapsed+penalty>=route.limit) finish(false)
  else if(ride.d>=route.length) finish(true)
}
function instructions(){
  const bend=route.turns.find(t=>t.start<ride.d+25 && t.end>ride.d)
  const stairs=route.stairs.find(t=>t.start<ride.d+12 && t.end>ride.d)
  const hazard=hazards.find(h=>!h.cleared && h.d>ride.d && h.d<ride.d+13)
  let message=''
  let urgent=false
  if(stairs && (!bend || bend.start-ride.d>14) && (!hazard || hazard.d-ride.d>8)){
    message='↓ '+stairs.count+' steps　·　Q lift'
  }else if(bend && Math.abs(bend.angle)>.55 && (!hazard || bend.start<ride.d+6)){
    const direction=bend.angle>0?'↱ Right':'↰ Left'
    urgent=ride.v>bend.speed
    message=direction+'　'+(urgent?'Brake · ':'')+Math.round(bend.speed*3.6)+' km/h'
  }else if(hazard){
    message=hazard.dog?'H　Horn  /  Space　Hop':hazard.x>0?'← Pass left':'Pass right →'
  }else if(stairs) message='Steps  ·  '+stairs.count+' treads'
  guide.hidden=!message
  guide.textContent=message
  guide.classList.toggle('urgent',urgent)
}
let previousTime=performance.now()
panel.textContent='Loading the hill…'
Promise.all([loadArt(),cockpit(renderer),loadTown()]).then(([,renderRide])=>{ draw=renderRide
  selectCourse(route)
  ready=true
  title()
}).catch(error=>{
  panel.textContent='Could not load the course. Reload to try again.'
  console.error(error)
})
let lastMenuFrame=-Infinity
renderer.setAnimationLoop(now=>{
  if(!ready || (mode!=='ride' && now-lastMenuFrame<100)) return
  lastMenuFrame=now
  const dt=Math.max(0,Math.min(.2,(now-previousTime)/1000))
  previousTime=now
  const input={turn:held('D','Right')-held('A','Left'),brake:held('S','Down'),
    pedal:held('W','Up'),skid:keys.has('ShiftLeft')||keys.has('ShiftRight'),lift:keys.has('KeyQ'),duck:keys.has('KeyE'),levels}
  if(mode==='ride'){
    accumulator+=dt
    while(accumulator>=tick && mode==='ride'){
      accumulator-=tick
      advance(input)
    }
    if(mode==='ride') instructions()
    clock.textContent=Math.max(0,route.limit-elapsed-penalty).toFixed(1)+' s'
    stats.textContent=coins+' coins　×'+Math.max(1,combo)
    progress.value=ride.d
    if(now>feedbackUntil) feedback.textContent=''
  }
  const {d,x,y,v,lean,compression}=ride
  const p=route.at(d,x)
  const ahead=clamp(3+v*.32,4,8)
  const next=route.at(d+ahead)
  const roll=profile.lean?lean*.18:0
  const shock=profile.shake?ride.shake:0
  const crash=Math.max(0,1-(elapsed-crashedAt)*3)
  const altitude=p.y+Math.max(y,route.rampHeight(d))
  cam.position.set(p.x,altitude+1.46-compression*.63-ride.duck*.44+shock-crash*.25,p.z)
  cam.fov=73+Math.max(0,v-7)*.82
  cam.updateProjectionMatrix()
  const yaw=ride.heading*.55+p.yaw*.08+next.yaw*.37+ride.slip*.24
  const pitch=Math.atan((next.y-p.y)/ahead)-.178-.014*ride.brake+.32*ride.pitch+.035*ride.lift
  cam.rotation.set(pitch,-yaw,-roll+crash*.085,'YXZ')
  for(const h of hazards){
    if(h.dog && h.model.visible && Math.abs(d-h.d)<46) animateDog(h.model,elapsed,h.cleared)
  }
  sound.update(ride,mode==='ride',input.brake||ride.skid>.3,input.pedal)
  lightScene(p,route.id,d)
  draw(world,cam,profile.shake?ride:{...ride,shake:0},dt,blur && mode==="ride")
})

