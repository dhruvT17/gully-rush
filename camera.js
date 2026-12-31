import {clamp} from './route.js'

// Sample the rider at the simulation rate. The eyes follow the track with
// slower pitch/roll response than the bars. Never feed this pose into physics.
const fields=['d','x','y','v','lean','steering','bar','lift','duck','compression','dive','slip','brake','skid','shake','roadFeel','effort','eyeY','yaw','tilt','bank','fov']
const damp=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt)
export function headCamera(){
  let prev,now
  const out={front:{}}
  function capture(r,dt){
    const road=r.route.at(r.d,r.x)
    const ahead=clamp(3+r.v*.32,4,8)
    const next=r.route.at(r.d+ahead)
    const yaw=r.heading*.72+road.yaw*.06+next.yaw*.22+r.slip*.16
    const tilt=Math.atan((next.y-road.y)/ahead)-.185-.009*r.brake+.16*r.pitch+.02*r.lift
    const eyeY=1.46-r.compression*.34-r.duck*.44
    const fov=78+Math.max(0,r.v-7)*.55
    const bank=r.lean*.159
    const old=dt?now:null
    const pose=prev || {front:{}}
    prev=old
    Object.assign(pose,r,{front:{...r.front},dive:r.front.compression-r.rear.compression,yaw,tilt,eyeY,fov,bank})
    if(old){
      for(const [key,rate] of Object.entries({yaw:24,tilt:10,eyeY:16,fov:5,bank:10}))
        pose[key]=damp(old[key],pose[key],rate,dt)
    }
    now=pose
  }
  function sample(t){
    if(!prev)return now
    for(const field of fields)out[field]=prev[field]+(now[field]-prev[field])*t
    const cycle=now.crank-prev.crank
    out.crank=prev.crank+Math.atan2(Math.sin(cycle),Math.cos(cycle))*t
    out.pedal=now.pedal
    out.grounded=now.grounded
    out.front.compression=prev.front.compression+(now.front.compression-prev.front.compression)*t
    const delta=now.front.rotation-prev.front.rotation
    out.front.rotation=prev.front.rotation+Math.atan2(Math.sin(delta),Math.cos(delta))*t
    return out
  }
  return {capture,sample}
}
