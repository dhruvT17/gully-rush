import {routes,clamp,tread,rampRise,rampRun} from './route.js'

const gravity=9.81
const wheelbase=1.20
const damp=(val,target,rate,dt)=>val+(target-val)*(1-Math.exp(-rate*dt))
export function newRide(route=routes[0],d=0) {
  return {
    route,d,x:0,v:7.5,inputTurn:0,heading:route.at(d).yaw,steering:0,bar:0,lean:0,
    slip:0,skid:0,brake:0,lift:0,duck:0,pedal:0,shake:0,bump:0,
    y:0,vy:0,hop:0,grounded:true,takeoff:'',landing:0,
    compression:0,compressionVelocity:0,grace:0
  }
}
export function respawn(r){
  Object.assign(r,newRide(r.route,r.d),{v:4.3,grace:.65})
}

function turnBike(r,input,road,dt){
  r.inputTurn=damp(r.inputTurn??0,input.turn,input.turn===0?23:17,dt)
  const steer=r.inputTurn
  const levels=input.levels || {}
  // Keyboard assist follows the bend tangent, never the lane centre.
  // At speed the rider has to brake or supply extra steering before the apex.
  const look=r.route.at(r.d+r.v*.16)
  const desiredYaw=look.yaw+steer*clamp(3.7/r.v,.18,.46)
  const follow=road.curve*r.v*.84
  const requested=follow+clamp((desiredYaw-r.heading)*6,-2.5,2.5)
  const targetBar=clamp(Math.atan(requested*wheelbase/r.v),-.49,.49)
  r.bar=damp(r.bar,targetBar,12+(levels.bars||0)*2,dt)
  // Curvature = tan(front wheel angle) / wheelbase. Share grip between
  // longitudinal braking and lateral loading. Skids rotate the frame first.
  const friction=(11.4+(levels.tyres||0)*.6)*(r.route.flight(r.d)?.91:1)
  const available=friction*Math.sqrt(1-(.58*r.brake)**2)*(1-.16*r.lift)
  const rate=clamp(r.v*Math.tan(r.bar)/wheelbase,-available/r.v,available/r.v)
  r.heading+=rate*dt
  r.slip=damp(r.slip,r.skid*steer*.31,r.skid>.2?7:5,dt)
  r.lean=damp(r.lean,clamp(Math.atan(rate*r.v/gravity),-.72,.72),7,dt)
  r.steering=damp(r.steering,clamp(r.bar*2.1+r.lean*.43-r.slip*.55,-1,1),13,dt)
}

export function step(r,input,dt){
  const {route,d}=r
  const road=route.at(d)
  const levels=input.levels || {}
  r.grace=Math.max(0,r.grace-dt)
  r.landing=r.bump=0
  r.takeoff=''
  r.pedal=Number(Boolean(input.pedal && !input.brake))
  r.brake=damp(r.brake,Number(Boolean(input.brake)),15,dt)
  r.duck=damp(r.duck,input.duck?1:0,10,dt)
  r.lift=damp(r.lift,input.lift && r.grounded && !input.brake && !input.duck?1:0,7,dt)
  const drifting=input.skid && input.turn && r.grounded && r.v>4.5
  r.skid=damp(r.skid,drifting?1:0,drifting?9:6,dt)
  const flight=route.flight(d)
  const pitch=Math.atan(road.grade-(route.ramp(d)?rampRise/rampRun:0))
  if(r.grounded){
    turnBike(r,input,road,dt)
    const drive=gravity*Math.sin(pitch)+r.pedal*2.0
    const resistance=.28+.011*r.v*r.v+(flight?.72:0)+r.skid*4.3
    const brake=(9.4+(levels.brakes||0)*1.15)*r.brake
    r.v=clamp(r.v+(drive-resistance-brake)*dt,1.4,16+(levels.gears||0))
  }
  // Frenet coordinates preserve the different inside/outside turn radii.
  const relative=r.heading-road.yaw
  const velocity=r.grounded ? r.v*Math.cos(pitch) : r.airSpeed
  const forward=velocity*Math.cos(relative)/Math.max(.65,1-r.x*road.curve)
  r.d+=Math.max(.15,forward)*dt
  r.x+=velocity*Math.sin(relative)*dt
  const next=route.at(r.d)
  if(r.grounded){
    const lip=route.ramps.find(l=>d<l && r.d>=l)
    if(r.hop>0 || lip!==undefined){
      r.takeoff=r.hop>0?'hop':'ramp'
      r.airSpeed=velocity
      r.vy=-r.v*Math.sin(pitch)+(r.hop>0?4.55:1.15)
      r.y=route.rampHeight(d)
      r.hop=0
      r.grounded=false
    }
  }
  r.hop=Math.max(0,r.hop-dt)
  if(!r.grounded){
    r.y+=road.y-next.y+r.vy*dt-gravity*dt*dt/2
    r.vy-=gravity*dt
    if(r.y<=route.rampHeight(r.d)){
      r.landing=Math.max(0,-r.vy-next.grade*forward)
      r.compressionVelocity=Math.min(4.5,r.landing*.76)
      r.grounded=true
      r.y=r.vy=0
    }
  }
  if(flight && r.grounded && Math.floor((r.d-flight.start)/tread)>Math.floor((d-flight.start)/tread)){
    r.bump=clamp(r.v/12,.25,1)*(1-.5*r.lift)
    r.compressionVelocity+=.54*r.bump
  }
  const target=.042*r.brake
  r.compressionVelocity+=(350*(target-r.compression)-30*r.compressionVelocity)*dt
  r.compression=clamp(r.compression+r.compressionVelocity*dt,0,.14)
  r.shake=flight && r.grounded ? Math.sin((r.d-flight.start)*Math.PI*2/tread)*.011*(1-.5*r.lift) : 0
}
