import assert from 'node:assert/strict'
import {headCamera} from './camera.js'
import {newRide,step} from './physics.js'
import {routes} from './route.js'

const tick=1/120
function exercise(route,start,speed,input,ticks){
  const rider=newRide(route,start)
  rider.v=speed
  const camera=headCamera()
  camera.capture(rider,0)
  let roll=0,travel=0,air=false,impact=0
  for(let i=0;i<ticks;i++){
    step(rider,input,tick)
    camera.capture(rider,tick)
    const pose=camera.sample(.5)
    assert.equal(pose.route,route)
    for(const field of ['heading','gaze','eyeY','descent','rumble','tilt','brace','yaw','fov']){
      assert.ok(Number.isFinite(pose[field]),field)
    }
    assert.ok(pose.fov>=74 && pose.fov<=86)
    assert.ok(Math.abs(pose.bank)<.2)
    roll=Math.max(roll,Math.abs(pose.bank))
    travel=Math.max(travel,pose.front.compression)
    impact=Math.max(impact,pose.impact)
    air ||= !pose.grounded
  }
  const final={...camera.sample(1)}
  const reset=newRide(routes[0])
  camera.capture(reset,0)
  const fresh=camera.sample(.5)
  assert.equal(fresh.d,0)
  assert.equal(fresh.impact+fresh.bank+fresh.brace+fresh.rumble,0)
  return {final,roll,travel,air,impact}
}
const [bazaar,temple,roof]=routes
const fast=exercise(bazaar,0,13,{pedal:true},75)
const braking=exercise(bazaar,0,13,{brake:true},75)
assert.ok(fast.final.fov>braking.final.fov+2)
assert.ok(braking.final.brace>.95 && braking.travel>fast.travel)
const stairs=exercise(temple,6,10,{},80)
assert.ok(stairs.travel>.01 && stairs.impact>0 && stairs.final.descent>.9)
const turn=exercise(temple,31,9,{turn:-.3},80)
assert.ok(turn.roll>.035 && turn.final.gaze<0)
const gap=exercise(roof,37,12,{pedal:true},120)
assert.ok(gap.air && gap.final.grounded && gap.impact>0)
console.log('Camera interpolation, braking, stairs, cornering, rooftop landing and restart passed')
