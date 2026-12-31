import {clamp} from './route.js'

// Sample the rider at the simulation rate. The eyes follow the track with
// slower pitch/roll response than the bars. Never feed this pose into physics.
const fields=['d','x','y','v','heading','lean','steering','bar','lift','duck','compression','dive','slip','brake','skid','shake','roadFeel','effort','posture','impact','brace','speedView','eyeY','yaw','tilt','bank','fov','descent','gaze','rumble','airborne']
const damp=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt)
export function headCamera(){
  let prev,now
  const out={front:{}}
  function capture(r,dt){
    const road=r.route.at(r.d,r.x)
    const speed=clamp((r.v-6)/10,0,1)
    const speedView=dt && now ? damp(now.speedView,speed,4,dt) : speed
    const posture=dt && now ? damp(now.posture,speedView*.68+r.effort*.32,5,dt) : speedView*.68
    const airborne=dt && now ? damp(now.airborne,r.grounded?0:clamp(r.y*1.35,0,1),12,dt) : 0
    const brace=dt && now ? damp(now.brace,r.brake,9,dt) : 0
    const impact=dt && now ? Math.min(.68,damp(now.impact,0,7,dt)+r.bump*.04+Math.min(.4,r.landing*.065)) : 0
    const ahead=clamp(3+r.v*.37,4,9)
    const next=r.route.at(r.d+ahead)
    const lead=clamp((next.yaw-r.heading)*.36+.064*r.lean,-.26,.26)
    const yaw=r.heading+lead+r.slip*.16-r.drift*.32
    const slope=Math.atan((next.y-road.y)/ahead)
    const descent=clamp((road.grade-.30)/.16,0,1)
    // Sample the same uneven patches independent of refresh rate. Keeping
    // the high frequencies at the fork avoids a bouncing horizon.
    const texture=(Math.sin(2.42*r.d)+.48*Math.sin(5.28*r.d+.24)+.24*Math.sin(9.6*r.d))
    const rumble=dt && now ? damp(now.rumble,r.grounded ? texture*Math.min(1,r.v/9) : 0,26,dt) : 0
    const tilt=slope-.282-.074*brace+.24*r.pitch+.045*r.lift+.051*posture-.072*impact
    const eyeY=1.56-r.compression*.34-r.duck*.44-.14*posture-.078*brace-.105*impact
    const fov=77+speedView*6+posture*2-brace*2+airborne*1.6
    const bank=r.lean*.255+Math.sign(road.curve)*r.route.bank(r.d,r.x)*.12
    const old=dt?now:null
    const pose=prev || {front:{}}
    prev=old
    Object.assign(pose,r,{front:{...r.front},dive:r.front.compression-r.rear.compression,posture,impact,brace,speedView,yaw,tilt,eyeY,fov,bank,descent,rumble,airborne,gaze:lead*.71})
    if(old){
      for(const [key,rate] of Object.entries({yaw:19,tilt:9,eyeY:16,fov:5,bank:11,descent:7,gaze:9}))
        pose[key]=damp(old[key],pose[key],rate,dt)
    }
    now=pose
  }
  function sample(t){
    if(!prev)return now
    for(const field of fields)out[field]=prev[field]+(now[field]-prev[field])*t
    const cycle=now.crank-prev.crank
    out.crank=prev.crank+Math.atan2(Math.sin(cycle),Math.cos(cycle))*t
    out.route=now.route
    out.pedal=now.pedal
    out.grounded=now.grounded
    out.front.compression=prev.front.compression+(now.front.compression-prev.front.compression)*t
    const delta=now.front.rotation-prev.front.rotation
    out.front.rotation=prev.front.rotation+Math.atan2(Math.sin(delta),Math.cos(delta))*t
    return out
  }
  return {capture,sample}
}
