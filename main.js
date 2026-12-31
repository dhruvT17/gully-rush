import {loadSurfaces} from './surfaces.js'
import {shopView,renderShop,models} from './workshop.js'
import {trace,resetTrace} from './telemetry.js'
import {feedback as rideFeedback} from './feedback.js'
import {buildTown,loadTown,animateTown} from './world.js'
import {readProfile,save,buy,equip} from './progress.js'
import * as sound from './audio.js'
import {step,newRide,respawn} from './physics.js'
import {routes,clamp} from './route.js'
import {cockpit} from './cockpit.js'
import {groundMarks,landscape,street,loadArt,prop,place} from './landscape.js'
import {createObstacle,animateDog} from './hazards.js'
import * as T from 'three'

import {mobile,setupTouch,showControls,landscapeMode} from './touch.js'
import {prepare} from './resources.js'
import {headCamera} from './camera.js'
import {shortcuts,moveObstacle,recordPose,createGhost,showGhost,grade} from './gameplay.js'
const head=headCamera()
const world=new T.Scene()
const updateFeedback=rideFeedback(world,mobile)
const ghost=createGhost()
world.add(ghost)
const cam=new T.PerspectiveCamera(74,1,.04,170)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.append(renderer.domElement)
let resolution=Math.min(mobile?1.35:2,devicePixelRatio)
let frameTime=0,frameCount=0
function resize(){
  const maxPixels=mobile?1800000:5400000
  const ratio=Math.min(resolution,Math.sqrt(maxPixels/(innerWidth*innerHeight)))
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth,innerHeight)
  cam.aspect=innerWidth/innerHeight
  cam.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
resize()
const sun=new T.DirectionalLight(0xffe2b6,3.15)
world.add(sun,new T.HemisphereLight(0xf8faff,0xe0bba2,1.56))
let lightScene
let draw
let blur=true
let splits=[]
let integrity,recording,lanes,peakCombo,wheelie,roughSteps
const scenes=new Map()
let route=routes[0], hazards=[], ready=false
const guide=document.getElementById('guide')
const trackName=document.getElementById('trackName')

function buildCourse(course){
  const group=new T.Group()
  const stream=buildTown(group,course,mobile)
  street(group,course,mobile)
  stream(0)
  const finish=place(createObstacle('finish'),course,course.length+1.2)
  const lunch=prop('tiffin')
  lunch.position.set(0,.66,.52)
  lunch.scale.setScalar(3)
  finish.add(lunch)
  group.add(finish)
  const hazards=course.hazards.map(([d,x,kind])=>{
    const model=kind==='crate' || kind==='barrel'?prop(kind):createObstacle(kind)
    place(model,course,d,x)
    if(kind==='laundry') model.scale.x=course.at(d).width/2.5
    else if(!['dog','rabbit'].includes(kind))model.rotation.x=-Math.atan(course.at(d).grade)
    group.add(model)
    return {d,x,kind,model,dog:kind==='dog'||kind==='rabbit',radius:{rabbit:.50,dog:.65,cart:.8,crate:.61,barrel:.51}[kind]}
  })
  return {group,stream,marks:groundMarks(group,course,hazards),hazards,lanes:shortcuts(group,course)}
}
function selectCourse(course){
  route=course
  if(!scenes.has(course)) scenes.set(course,buildCourse(course))
  for(const [key,scene] of scenes){
    if(key===course && !scene.group.parent)world.add(scene.group)
    if(key!==course && scene.group.parent)world.remove(scene.group)
  }
  hazards=scenes.get(course).hazards
  lanes=scenes.get(course).lanes
  progress.max=course.length
  trackName.textContent=course.name
  resetRide()
}
function resetRide(){
  resetTrace()
  splits=[]
  ride=newRide(route)
  integrity=100
  peakCombo=wheelie=roughSteps=0
  recording=[]
  recordPose(recording,ride,0)
  ghost.visible=false
  for(const lane of lanes) lane.clean=true
  head.capture(ride,0)
  elapsed=coins=combo=chainTime=hornTime=slideTime=slideLock=penalty=accumulator=0
  for(const h of hazards){
    h.cleared=false
    h.position=h.x
    h.passed=false
    h.model.visible=true
    place(h.model,route,h.d,h.x)
    moveObstacle(h,route,0,0)
  }
  guide.hidden=true
  crashedAt=-100
  impactHold=0
  bankDistance=0
  brokenTurn=null
}
let impactHold=0
let bankDistance=0
let crashedAt=-100,brokenTurn=null
const bestKey=(course=route)=>['best','templeBest','roofBest'][routes.indexOf(course)]
const available=i=>i===0 || !!profile[bestKey(routes[i-1])] || !!profile[bestKey(routes[i])]
const keys = new Set()
const profile = readProfile()
const levels = profile.levels
const menu = document.querySelector('#menu')
const panel = menu.querySelector('article')
const hud = document.querySelector('#hud')
const clock = document.querySelector('#clock')
const stats = document.querySelector('#stats')
const tiffin = document.querySelector('#tiffin')
const progress = document.querySelector('progress')
const chain=document.getElementById('chain')
const feedback = document.querySelector('#feedback')
const footer = document.querySelector('footer')
const tick = 1/120
let ride = newRide()
let mode, elapsed, coins, combo, chainTime, hornTime, slideTime, slideLock, penalty, accumulator
let feedbackUntil = 0, saved = true
const button = (action,label,style='') => '<button data-action="'+action+'" class="'+style+'">'+label+'</button>'
const bank = () => profile.bank+' coins　·　'+(profile[bestKey()] ? 'Best '+profile[bestKey()].toFixed(2)+' s' : 'First delivery')
const bestLabel = () => '<small>'+bank()+(saved?'':'　·　Session only')+'</small>'

function changeCamera(){
  profile.wide=!profile.wide
  saved=save(profile)
}
function toggleView(){
  profile.clean=!profile.clean
  document.body.classList.toggle('clean',profile.clean)
  saved=save(profile)
}

function show(next,html=''){
  if(next==='ride') previousTime=performance.now()
  mode = next
  document.body.classList.toggle('clean',profile.clean)
  menu.dataset.screen=next
  const playing = mode==='ride'
  document.body.dataset.helmet=playing?levels.kit:0
  if(playing) document.activeElement?.blur()
  else sound.update(ride,false,false,false)
  menu.hidden = playing
  document.getElementById('motion').hidden=!playing || !profile.graph
  hud.hidden=!playing
  footer.hidden=!playing || mobile
  showControls(playing)
  feedback.textContent=''
  guide.hidden=true
  panel.innerHTML=html
  menu.scrollTop=0
  keys.clear()
}

function title(){
  resetRide()
  const choices=routes.map((course,i)=>{
    const best=profile[bestKey(course)]
    const detail=available(i)?(best?'Best '+best.toFixed(2)+' s':course.length+' m · '+course.limit+' s'):'Finish '+routes[i-1].name
    return '<button data-route="'+i+'" aria-pressed="'+(course===route)+'" '+(available(i)?'':'disabled')+'><strong>'+course.name+'</strong><small>'+detail+'</small></button>'
  }).join('')
  show('title',bestLabel()+'<h1>Gully <em>Rush</em></h1><p>Get the tiffin home before it goes cold.</p><div id="routes">'+choices+'</div>'+
    button('start',mobile?'Ride':'Ride　↵')+button('shop','Shop','secondary')+
    (mobile?'<p><small>Steer on the left · Pedal, brake and hop on the right</small></p>':'<p><small>A/D steer　 W pedal　 S brake　 Space hop</small></p>'))
}
function shop(id,n){
  shopView(panel,profile,show,button,bestLabel,id,n)
}
function start(){
  if(mobile && !document.fullscreenElement)landscapeMode()
  resetRide()
  show('ride')
}
function pause(){
  show('paused','<h2>Paused</h2>'+(mobile?'':'<p>'+footer.innerHTML+'</p>')+'<p>'+Object.entries(models).map(([key,names])=>names[levels[key]]).join(' &middot; ')+'</p><p>'+(mobile?'Hold Lift for a wheelie. Duck under laundry. Use Horn to clear a dog.':'Q lifts the front wheel. Hold E to duck. Use H to clear a dog ahead.')+'</p>'+
    button('resume','Resume')+button('lean','Lean '+(profile.lean?'on':'off'),'secondary')+
    button('camera',profile.wide?'View · Helmet':'View · Cockpit','secondary')+button('assist','Steering assist '+(profile.assist?'strong':'light'),'secondary')+button('blur','Speed blur '+(blur?'on':'off'),'secondary')+button('shake','Stair feedback '+(profile.shake?'on':'off'),'secondary')+button('view',profile.clean?'Show HUD':'Hide HUD','secondary')+button('graph','Motion graph '+(profile.graph?'on':'off'),'secondary')+button('title','Exit ride','secondary'))
}
function finish(success){
  const duration = elapsed + penalty
  const stars = grade(route,duration,integrity)
  const record=profile[bestKey()]
  const nextCourse=routes[routes.indexOf(route)+1]
  if(success){
    coins+=50
    if(!record||duration<record){
      profile.splits[route.id]=splits.slice()
      profile.ghosts[route.id]=recording
    }
    profile[bestKey()]=Math.min(profile[bestKey()]||route.limit,duration)
    sound.cue('reward')
  }
  profile.bank+=coins
  saved=save(profile)
  const result = success ? '<h2>Delivered!</h2><div class="star">'+ '★'.repeat(stars)+'☆'.repeat(3-stars)+'</div>' : '<h2>Too cold!</h2>'
  const chase=success && record ? (duration<record?'Personal best · '+(record-duration).toFixed(2)+' s faster':(duration-record).toFixed(2)+' s from your best') : ''
  const nextButton=success && nextCourse ? button('nextCourse','Ride '+nextCourse.name,'secondary'):''
  show('results',bestLabel()+result+(chase?'<p>'+chase+'</p>':'')+'<p>Tiffin '+integrity+'% · Best combo ×'+peakCombo+'<br>'+duration.toFixed(2)+' s including '+penalty.toFixed(1)+' s in penalties<br>+'+coins+' coins'+(success?' including 50 for delivery':'')+'</p>'+
    button('start','Ride again　R')+nextButton+button('shop','Upgrade shop','secondary')+button('title','Home','secondary'))
}
const actions={start,shop,title,
  nextCourse:()=>{const i=routes.indexOf(route)+1;if(routes[i]&&available(i)){selectCourse(routes[i]);start()}},
  blur:()=>{blur=!blur;pause()},
  view:()=>{toggleView();pause()},
  camera:()=>{changeCamera();pause()},
  graph:()=>{profile.graph=!profile.graph;saved=save(profile);pause()},
  assist:()=>{profile.assist=!profile.assist;saved=save(profile);pause()},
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
  if(target.dataset.route!==undefined){const i=Number(target.dataset.route);if(routes[i]&&available(i)){selectCourse(routes[i]);title()}return}
  if(target.dataset.inspect){shop(target.dataset.inspect);return}
  if(target.dataset.tier!==undefined){shop(undefined,Number(target.dataset.tier));return}
  if(target.dataset.part && (target.dataset.equip!==undefined
    ? equip(profile,target.dataset.part,Number(target.dataset.equip))
    : buy(profile,target.dataset.part))){
    saved=save(profile)
    sound.cue('reward')
    shop(target.dataset.part,levels[target.dataset.part])
  }else actions[target.dataset.action]?.()
}
function say(message){
  feedback.textContent=message
  feedbackUntil=performance.now()+950
}
function score(amount,label){
  combo=Math.min(5,combo+1)
  peakCombo=Math.max(peakCombo,combo)
  chainTime=4
  coins+=amount*combo
  say(label+'  ×'+combo+'  +'+amount*combo)
  sound.cue('reward')
}
function hit(cost){
  const loss=cost*(1-levels.kit*.1)
  penalty+=loss
  integrity=Math.max(0,integrity-Math.round(loss*3))
  wheelie=0
  combo=slideTime=bankDistance=0
  slideLock=1
  brokenTurn=route.turns.find(t=>ride.d>=t.start && ride.d<=t.end)
  if(cost===8){
    respawn(ride)
    head.capture(ride,0)
    impactHold=profile.shake?.05:0
    crashedAt=elapsed
  }
  sound.cue('impact',cost===3?.45:1)
  say('−'+Number(loss.toFixed(1))+' s · Tiffin '+integrity+'%')
}
function horn(){
  if(hornTime>0) return
  hornTime=3-levels.horn*.45
  sound.cue('horn')
  for(const animal of hazards){
    const distance=animal.d-ride.d
    if(animal.dog && !animal.passed && distance>0 && distance<9+levels.horn*2) animal.cleared=true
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
    if(e.code==='KeyC')changeCamera()
    if(e.code==='KeyV')toggleView()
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
  for(const h of hazards) moveObstacle(h,route,elapsed,tick)
  if(ride.missedGap){
    hit(8)
    recordPose(recording,ride,elapsed+penalty)
    if(elapsed+penalty>=route.limit) finish(false)
    return
  }
  chainTime-=tick
  slideLock-=tick
  hornTime-=tick
  if(chainTime<=0) combo=0
  if(ride.takeoff) sound.cue('lift')
  if(route.gaps.some(([,end])=>previous<end && ride.d>=end) && !ride.grace){
    score(15,'Roof gap')
    sound.cue('gate')
  }
  if(ride.landing) sound.cue('land',Math.min(1,ride.landing/5))
  if(ride.bump){
    sound.cue('stair',ride.bump)
    if(ride.bump>.7 && ++roughSteps===8){
      integrity=Math.max(0,integrity-1)
      roughSteps=0
    }
  }
  if(ride.grounded && ride.lift>.7 && ride.v>5 && !ride.grace){
    if(wheelie>=0) wheelie+=tick
    if(wheelie>=1.2){
      score(8,'Wheelie')
      wheelie=-1
    }
  }else wheelie=0
  const road=route.at(ride.d)
  const edge=road.width/2-.32
  if(Math.abs(ride.x)>edge && ride.grace<=0) hit(8)
  for(const lane of lanes){
    if(ride.d<lane.start || previous>=lane.end) continue
    const inside=ride.x*lane.side
    if(lane.split && Math.abs(inside-.89)<.34 && !ride.grace && ride.y<.34){
      hit(8)
      lane.clean=false
    }
    if(inside<(lane.split?1.27:.63) || ride.grace>0 || !ride.grounded) lane.clean=false
    if(lane.clean && ride.d>=lane.end){
      ride.v=Math.min(16+levels.gears,ride.v+1.5)
      score(lane.split?25:12,lane.split?'Shortcut':'Inside line')
    }
  }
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
    if(previous>=bend.end || ride.d<bend.start)continue
    if(ride.grounded && !ride.grace && route.bank(ride.d,ride.x)>.085)
      bankDistance+=ride.d-previous
    if(ride.d>=bend.end){
      if(brokenTurn!==bend && !ride.grace){
        if(bankDistance>=4){
          score(18,'Bank ride')
          ride.v=Math.min(16+levels.gears,ride.v+.8)
        }else if(Math.abs(bend.angle)>1.2)score(10,'Sharp turn')
      }
      bankDistance=0
    }
  }
  for(const h of hazards){
    if(h.passed || !h.model.visible || previous>=h.d || ride.d<h.d) continue
    h.passed=true
    if(h.kind==='laundry'){
      if(ride.grace<=0){
        if(ride.duck>.55 && ride.grounded) score(10,'Duck')
        else hit(8)
      }
      continue
    }
    const gap=Math.abs(ride.x-h.position)-h.radius
    if(gap<0 && ride.grace<=0){
      if(h.dog && ride.y>(h.kind==='rabbit'?.43:.57)) score(15,h.kind==='rabbit'?'Rabbit jump':'Dog jump')
      else hit(h.dog?3:8)
    }else if(gap>=0 && gap<.27) score(5,'Near miss')
    if(h.dog) h.cleared=true
  }
  const sector=splits.length
  if(sector<3 && ride.d>=route.length*(sector+1)/4){
    const time=elapsed+penalty
    splits.push(time)
    const old=profile.splits[route.id]?.[sector]
    if(ride.grace<=0 && performance.now()>feedbackUntil){
      const label=old ? (time<old?'Ahead by ':'Behind by ')+Math.abs(time-old).toFixed(2)+' s' : time.toFixed(2)+' s'
      say((sector+1)*25+'% · '+label)
    }
  }
  recordPose(recording,ride,elapsed+penalty)
  if(elapsed+penalty>=route.limit) finish(false)
  else if(ride.d>=route.length) finish(true)
}
function instructions(){
  const bend=route.turns.find(t=>t.start<ride.d+25 && t.end>ride.d)
  const stairs=route.stairs.find(t=>t.start<ride.d+12 && t.end>ride.d)
  const hazard=hazards.find(h=>!h.cleared && h.d>ride.d && h.d<ride.d+13)
  const lane=lanes.find(l=>l.end>ride.d && l.start-ride.d<18)
  let message=''
  let urgent=false
  const gap=route.gaps?.find(([a])=>a>ride.d&&a-ride.d<17)
  if(hazard?.kind==='laundry'){
    message=mobile?'Hold Duck':'E　Hold to duck'
    urgent=hazard.d-ride.d<6
  }else if(gap && (!hazard || gap[0]<hazard.d)){
    message='↑ Ramp　·　Line up and pedal'
    urgent=ride.v<8
  }else if(stairs && (!bend || bend.start-ride.d>14) && (!hazard || hazard.d-ride.d>8)){
    message='↓ '+stairs.count+' steps　·　'+(mobile?'Lift':'Q lift')
  }else if(bend && Math.abs(bend.angle)>.55 && (!hazard || bend.start<ride.d+6)){
    const direction=bend.angle>0?'↱ Right':'↰ Left'
    urgent=ride.v>bend.speed
    message=direction+(urgent?' · Brake '+Math.round(bend.speed*3.6)+' km/h':lane?.split?' · Gold shortcut':lane?' · Inside line':' · Easy bend')
  }else if(hazard){
    message=hazard.dog?(mobile?'Horn or Hop':'H　Horn  /  Space　Hop'):hazard.position>0?'← Pass left':'Pass right →'
  }else if(stairs) message='Steps  ·  '+stairs.count+' treads'
  guide.hidden=!message
  if(guide.textContent!==message)guide.textContent=message
  guide.classList.toggle('urgent',urgent)
}
setupTouch(pause,()=>mode==='ride')
let previousTime=performance.now()
panel.textContent='Loading the hill…'
prepare(panel).then(async()=>{
  await loadSurfaces(mobile)
  lightScene=await landscape(world,renderer,sun,mobile)
  return Promise.all([loadArt(),cockpit(renderer,levels,sun,mobile),loadTown()])
}).then(([,renderRide])=>{ draw=renderRide
  selectCourse(route)
  ready=true
  title()
}).catch(error=>{
  panel.textContent='Could not load the course. Reload to try again.'
  console.error(error)
})
function updateLabel(node,value){if(node.textContent!==value)node.textContent=value}
let lastMenuFrame=-Infinity
renderer.setAnimationLoop(now=>{
  if(!ready)return
  if(mode==='shop'){
    renderShop(Math.min(.06,(now-previousTime)/1000))
    previousTime=now
    return
  }
  if(mode!=='ride' && now-lastMenuFrame<100)return
  lastMenuFrame=now
  const dt=Math.max(0,Math.min(.2,(now-previousTime)/1000))
  previousTime=now
  const input={assist:profile.assist,turn:held('D','Right')-held('A','Left'),brake:held('S','Down'),
    pedal:held('W','Up'),skid:keys.has('ShiftLeft')||keys.has('ShiftRight'),lift:keys.has('KeyQ'),duck:keys.has('KeyE'),levels}
  if(mode==='ride'){
    // Adjust only the render resolution. Physics keeps its fixed timestep.
    if(dt>0 && dt<.15){
      frameTime+=dt
      if(++frameCount===90){
        const average=frameTime/frameCount
        const previous=resolution
        if(average>.023)resolution=Math.max(mobile?.9:1,resolution*.94)
        else if(average<.018)resolution=Math.min(mobile?1.5:2,devicePixelRatio,resolution+.1)
        frameTime=frameCount=0
        if(previous!==resolution)resize()
      }
    }
    accumulator+=dt
    while(accumulator>=tick && mode==='ride'){
      accumulator-=tick
      if(impactHold>0){impactHold=Math.max(0,impactHold-tick);continue}
      advance(input)
      head.capture(ride,tick)
    }
    if(mode==='ride'){
      footer.hidden=mobile || elapsed>3
      instructions()
    }
    updateLabel(clock,Math.max(0,route.limit-elapsed-penalty).toFixed(1)+' s')
    updateLabel(stats,coins+' coins　×'+Math.max(1,combo))
    chain.hidden=combo===0
    chain.value=Math.max(0,chainTime)
    updateLabel(tiffin,'Tiffin '+integrity+'%')
    tiffin.classList.toggle('damaged',integrity<65)
    if(profile.graph && !profile.clean)trace(ride,now)
    progress.value=ride.d
    if(now>feedbackUntil) feedback.textContent=''
  }
  const pose=head.sample(clamp(accumulator/tick,0,1))
  const {d,x,y}=pose
  if(mode==='ride') showGhost(ghost,route,profile.ghosts[route.id],elapsed+penalty,d)
  const p=route.at(d,x)
  const roll=profile.lean?pose.bank:0
  const shock=profile.shake?(pose.roadFeel*.22+pose.rumble*.0024):0
  const crash=Math.max(0,1-(elapsed-crashedAt)*3)
  const altitude=p.y+Math.max(y,route.rampHeight(d,x))
  const preview=mode==='title'
  const sway=preview?0:pose.effort*.009*Math.sin(pose.crank)+pose.lean*.082
  const forward=preview?0:pose.brace*.114+pose.posture*.058
  cam.position.set(p.x+sway*Math.cos(p.yaw)+forward*Math.sin(p.yaw),altitude+pose.eyeY+shock-crash*.18+(preview?.65:0),p.z+sway*Math.sin(p.yaw)-forward*Math.cos(p.yaw))
  if(Math.abs(cam.fov-pose.fov)>.001){
    cam.fov=pose.fov
    cam.updateProjectionMatrix()
  }
  cam.rotation.set(pose.tilt+(preview?.035:0),-pose.yaw+(preview?.21:0),-roll+crash*.05,'YXZ')
  for(const h of hazards){
    if(h.dog && h.model.visible && Math.abs(d-h.d)<46) animateDog(h.model,elapsed,true)
  }
  sound.update(ride,mode==='ride',input.brake||ride.skid>.3,input.pedal)
  scenes.get(route).stream(d)
  scenes.get(route).marks()
  animateTown(now/1000)
  updateFeedback(ride,dt,mode==='ride')
  lightScene(p,route.id,d)
  draw(world,cam,profile.shake?pose:{...pose,shake:0,roadFeel:0,impact:0,rumble:0},dt,blur && mode==="ride",preview,profile.wide)
})

