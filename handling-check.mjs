import assert from 'node:assert/strict'
import {newRide,step,respawn} from './physics.js'
import {routes} from './route.js'
export function simulate(route,style){
 const r=newRide(route)
 let time=0,hits=0,boom=0,steps=0,jumps=0,control={}
 const dt=1/120
 let count=0
 while(r.d<route.length && time<80){
    const prev=r.d
    const p=route.at(r.d)
    if(count++%12===0){
      const turn=route.turns.find(t=>t.start-r.d<16 && t.end>r.d)
      const target=turn? Math.min(11,turn.speed-.8):12
      const obstacle=route.hazards.find(([d])=>d>=r.d && d-r.d<9)
      const desired=obstacle? -Math.sign(obstacle[1])*.52:0
      const predict=r.x+Math.sin(r.heading-p.yaw)*r.v*.31
      const delta=desired-predict
      control={turn:style==='player' && Math.abs(delta)>.18?Math.sign(delta):0,
        brake:style==='player' && r.v>target, pedal:style==='fast'}
    }
    step(r,control,dt)
    if(r.takeoff)jumps++
    if(r.bump)steps++
    if(Math.abs(r.x)>p.width/2-.32){
      hits++
      respawn(r)
    }
    for (const [d,x,kind] of route.hazards) if(prev<d && r.d>=d && Math.abs(r.x-x)<({crate:.61,dog:.65,cart:.8,barrel:.51})[kind]) boom++
    time+=dt
 }
 return {time,hits,boom,steps,jumps}
}

for(const course of routes){
  const run=simulate(course,'player')
  const reckless=simulate(course,'fast')
  assert.equal(run.hits+run.boom,0)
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
let high=0
for(let i=0;i<180;i++){
  step(jump,{turn:0},1/120)
  high=Math.max(high,jump.y)
}
assert.ok(high>.6 && jump.grounded)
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
