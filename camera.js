import {clamp} from './route.js'

// Sample the rider at the simulation rate. The eyes follow the track with
// slower pitch/roll response than the bars. Never feed this pose into physics.
const fields=['d','x','y','v','lean','steering','bar','lift','duck','compression','dive','slip','brake','skid','shake','roadFeel','effort','posture','impact','brace','speedView','eyeY','yaw','tilt','bank','fov']
const damp=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt)
export function headCamera(){
  let prev,now
  const out={front:{}}
  function capture(r,dt){
    const road=r.route.at(r.d,r.x)
    const speed=clamp((r.v-6)/10,0,1)
    const speedView=dt && now ? damp(now.speedView,speed,4,dt) : speed
    const posture=dt && now ? damp(now.posture,speedView*.68+r.effort*.32,5,dt) : 0
    const brace=dt && now ? damp(now.brace,r.brake,9,dt) : 0
    const impact=dt && now ? damp(now.impact,0,7,dt)+r.bump*.04+Math.min(.4,r.landing*.065) : 0
    const ahead=clamp(3+r.v*.37,4,9)
    const next=r.route.at(r.d+ahead)
    const yaw=r.heading*.74+road.yaw*.06+next.yaw*.20+r.slip*.16-r.drift*.32
    const slope=Math.atan((next.y-road.y)/ahead)
    const tilt=slope-.185-.078*brace+.27*r.pitch+.02*r.lift+.042*posture-.06*impact
    const eyeY=1.46-r.compression*.34-r.duck*.44-.14*posture-.078*brace-.105*impact
    const fov=75+speedView*11+posture*2-brace*3
    const bank=r.lean*.18
    const old=dt?now:null
    const pose=prev || {front:{}}
    prev=old
    Object.assign(pose,r,{front:{...r.front},dive:r.front.compression-r.rear.compression,posture,impact,brace,speedView,yaw,tilt,eyeY,fov,bank})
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
