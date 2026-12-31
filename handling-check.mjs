import assert from 'node:assert/strict'
import {newRide,step,respawn} from './physics.js'
import {routes} from './route.js'
export function simulate(route,style,fps=60,trace){
 if(!Number.isFinite(fps)||fps<=0) throw Error("Invalid replay rate")
 const r=newRide(route)
 let time=0,hits=0,boom=0,steps=0,jumps=0,misses=0,ducks=0,control={}
 const dt=1/120
 let count=0,accumulator=0
 while(r.d<route.length && time<80){
   accumulator+=1/fps
   while(accumulator>=dt && r.d<route.length){
    accumulator-=dt
    const prev=r.d
    const p=route.at(r.d)
    if(count++%12===0){
      trace?.push([r.d,r.x,r.heading,r.lean,r.v,r.y,r.pitch,r.grounded])
      const turn=route.turns.find(t=>t.start-r.d<16 && t.end>r.d)
      const target=turn? Math.min(11,turn.speed-.8):12
      const obstacle=route.hazards.find(([d])=>d>=r.d && d-r.d<9)
      const duck=obstacle?.[2]==='laundry'
      const desired=obstacle && !duck? -Math.sign(obstacle[1])*.52:0
      const predict=r.x+Math.sin(r.heading-p.yaw)*r.v*.31
      const delta=desired-predict
      control={duck:style==='player' && duck, turn:style==='player' && Math.abs(delta)>.18?Math.sign(delta):0,
        brake:style==='player' && r.v>target, pedal:style==='fast'}
    }
    step(r,control,dt)
    if(r.missedGap){misses++;respawn(r)}
    if(r.takeoff)jumps++
    if(r.bump)steps++
    if(Math.abs(r.x)>route.at(r.d).width/2-.32){
      hits++
      respawn(r)
    }
    for (const [d,x,kind] of route.hazards) {
      if(prev>=d || r.d<d) continue
      if(kind==='laundry'){
        if(r.duck>.55 && r.grounded) ducks++
        else boom++
      }else if(Math.abs(r.x-x)<({crate:.61,dog:.65,rabbit:.50,cart:.8,barrel:.51})[kind]) boom++
    }
    time+=dt
   }
 }
 return {time,hits,boom,steps,jumps,misses,ducks}
}

for(const course of routes){
  const baseline=[]
  const run=simulate(course,'player',60,baseline)
  for(const fps of [30,120]){
    const trace=[]
    assert.deepEqual(simulate(course,'player',fps,trace),run)
    assert.deepEqual(trace,baseline)
  }
  const reckless=simulate(course,'fast')
  assert.equal(run.hits+run.boom+run.misses,0,JSON.stringify(run))
  assert.equal(run.ducks,course.hazards.filter(h=>h[2]==='laundry').length)
  assert.ok(run.time < course.limit)
  assert.equal(run.steps,course.stairs.reduce((sum,s)=>sum+s.count,0))
  assert.equal(run.jumps,course.ramps.length)
  assert.ok(reckless.hits>0)
  console.log(course.name,run)
}

function sample(input){
  const r=newRide()
  r.v=12
  for(let i=0;i<48;i++)step(r,input,1/120)
  return r
}
const braking=sample({turn:0,brake:true})
const skid=sample({turn:1,skid:true})
const coast=sample({turn:0})
assert.ok(braking.v<coast.v && braking.compression>coast.compression)
assert.ok(skid.slip>.15 && skid.v<coast.v && skid.lean>0)
const jump=newRide()
jump.hop=.1
let high=0,airTicks=0
for(let i=0;i<180;i++){
  step(jump,{turn:0},1/120)
  if(!jump.grounded)airTicks++
  high=Math.max(high,jump.y)
}
assert.ok(high>.6 && high<.9 && jump.grounded)
assert.ok(airTicks/120>.56 && airTicks/120<.8)
assert.ok(braking.frontLoad>coast.frontLoad && coast.frontLoad>sample({lift:true}).frontLoad)
console.log('Brake dive, skid, hop and landing passed')

assert.ok(braking.front.compression > braking.rear.compression)
assert.ok(skid.rear.spin < skid.front.spin * 0.15)
assert.ok(skid.rear.rotation < skid.front.rotation)
const corner = sample({turn:1})
// Grip loss first carries the rear wide. After speed bleeds off the skid
// can pivot through a tighter angle than an unbraked turn.
assert.ok(skid.x < corner.x)
for (let i = 0; i < 24; i++) {
  step(skid, {turn:1, skid:true}, 1/120)
  step(corner, {turn:1}, 1/120)
}
assert.ok(skid.heading > corner.heading + 0.05)
for (let i = 0; i < 120; i++) step(skid, {turn:0}, 1/120)
assert.ok(Math.abs(skid.slip) < 0.02 && skid.skid < 0.01)

const course = routes[1]
const start = course.stairs[0].start
const descending = newRide(course, start - 1)
let firstFront, firstRear
for (let i = 0; i < 120; i++) {
  step(descending, {turn:0}, 1/120)
  if (descending.front.bump) firstFront ??= descending.d
  if (descending.rear.bump) firstRear ??= descending.d
}
assert.ok(firstRear - firstFront > 0.95 && firstRear - firstFront < 1.2)
respawn(descending)
assert.equal(descending.rear.compression, 0)
assert.equal(descending.front.compression, 0)
console.log('Axle timing, rear lock, skid recovery and suspension reset passed')

// Quick taps must be gentle and settle without steering back across the lane.
for(const speed of [6,10,15]){
  const shift=ticks=>{
    const r=newRide()
    r.v=speed
    for(let i=0;i<120;i++) step(r,{turn:i<ticks ? 1 : 0},1/120)
    assert.ok(Math.abs(r.heading)<.003)
    return r.x
  }
  const tap=shift(12),hold=shift(36)
  assert.ok(tap>.1 && tap<.21 && hold>.59 && hold<.88)
}
const rooftop=routes.find(route=>route.id==='rooftop')
for(const [lip,end] of rooftop.gaps){
  const r=newRide(rooftop,lip-.1)
  r.v=3.5
  for(let i=0;i<120 && !r.missedGap;i++) step(r,{},1/120)
  assert.ok(r.missedGap && r.d<end && !r.grounded)
  respawn(r)
  assert.ok(r.d>end && r.grounded && !r.missedGap && r.grace>0)
}
console.log('Stock replays match at 30/60/120 Hz. Hop:',(airTicks/120).toFixed(2),'s,',high.toFixed(2),'m. Steering and gap recovery passed.')

for(const route of routes)for(const deck of route.sideRamps){
  const r=newRide(route)
  r.d=deck.lip-.04
  const road=route.at(r.d)
  r.x=deck.side*(road.width/2-.09-deck.width/2)
  r.heading=road.yaw
  r.v=10
  assert.equal(route.rampHeight(r.d,0),0)
  assert.ok(route.rampHeight(r.d,r.x)>.52)
  assert.ok(Math.abs(route.rampHeight(deck.lip-deck.run,r.x))<1e-10)
  step(r,{},1/120)
  assert.equal(r.takeoff,'ramp')
  for(let i=0;i<120&&!r.grounded;i++){
    step(r,{},1/120)
    assert.ok(Math.abs(r.x)<route.at(r.d).width/2-.32,route.name+' '+deck.lip)
  }
  assert.ok(r.grounded&&!r.missedGap)
}
console.log('Optional ramp launches and landings passed')

const deckRide=newRide(routes[0],routes[0].sideRamps[0].lip-.01)
deckRide.x=.88*routes[0].sideRamps[0].side
step(deckRide,{},1/120)
assert.ok(deckRide.lipGrace>0)
const launchSpeed=deckRide.vy
deckRide.hop=.1
step(deckRide,{},1/120)
assert.ok(deckRide.vy>launchSpeed+3)
assert.equal(deckRide.lipGrace,0)

for(const route of routes)for(const turn of route.turns){
  const d=(turn.start+turn.end)/2
  const outside=-Math.sign(turn.angle)*(route.at(d).width/2-.36)
  assert.ok(route.bank(d,outside)>.23)
  assert.equal(route.bank(d,-outside),0)
  for(let t=turn.start;t<turn.end;t+=.1){
    assert.equal(route.sideDeck(t,outside),undefined)
    assert.ok(Math.abs(route.bank(t+.1,outside)-route.bank(t,outside))<.04)
  }
}
console.log('All corner banks rise outside and blend into the straights')
