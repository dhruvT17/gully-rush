import * as T from 'three'
import {enableHaptics, surface} from './audio.js'
import {rise, tread} from './route.js'

export function feedback(world,mobile){
  enableHaptics(mobile)
  const capacity=mobile?36:80
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const motion=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const birth=new T.BufferAttribute(new Float32Array(capacity).fill(-1),1)
  const clock={value:0}
  geometry.setAttribute('motion',motion)
  geometry.setAttribute('birth',birth)
  geometry.setAttribute('position',positions)

  const material=new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 motion; attribute float birth; uniform float time;
      varying float opacity;
      void main(){
        float age=time-birth;
        if(age>.45){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;opacity=0.;return;}
        float size=.09+age*.95;
        vec4 view=modelViewMatrix*vec4(position+motion*age+vec3(0.,.8*age*age,0.),1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(size*310./max(.1,-view.z),1.,105.);
        opacity=max(0.,1.-size*1.9);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        vec2 delta=gl_PointCoord-.5;
        float fade=1.-smoothstep(.0,.25,dot(delta,delta));
        gl_FragColor=vec4(.85,.73,.57,fade*opacity*.32);
      }`
  })
  const dust=new T.Points(geometry,material)
  dust.frustumCulled=false
  world.add(dust)
  let cursor=0, last=-1
  let previous,carry=0

  function emit(ride,count){
    const {route,d,x,skid}=ride
    const road=route.at(d,x)
    const stairs=route.flight(d)
    const height=stairs?route.at(stairs.start).y-Math.floor((d-stairs.start)/tread)*rise:road.y+route.rampHeight(d,x)
    const sin=Math.sin(road.yaw),cos=Math.cos(road.yaw)
    for(let i=0;i<count;i++){
      const side=(Math.random()-.5)*(.44+skid*.7)
      const forward=.95+Math.random()*.68
      const spray=side*3-ride.slip*3
      positions.setXYZ(cursor,road.x+cos*side+sin*forward, height+.13-forward*road.grade,road.z+sin*side-cos*forward)
      motion.setXYZ(cursor,cos*spray+sin*2,.7+Math.random()*1.3,sin*spray-cos*2)
      birth.setX(cursor,clock.value)
      cursor=(cursor+1)%capacity
      last=clock.value
    }
    positions.needsUpdate=motion.needsUpdate=birth.needsUpdate=true
  }
  return function update(ride,dt,playing){
    clock.value+=dt
    if(!playing || previous?.ride!==ride || ride.grace>previous.grace){
      if(previous)clock.value+=1
      previous=undefined
      carry=0
    }
    if(playing && ride.grounded){
      const ground=surface(ride.route,ride.d,ride.x)
      const loose=ground==='steps'||ground==='stone'
      const scrape=ride.skid+ride.brake*.28
      const rate=(loose?4:1)+scrape*48
      carry+=rate*dt*Math.min(1,ride.v/9)
      const landed=previous && !previous.grounded
      const count=Math.floor(carry)+(landed?10:0)
      if(count) emit(ride,count)
      carry%=1
    }
    previous=playing?{ride,grace:ride.grace,grounded:ride.grounded}:undefined
    dust.visible=playing && clock.value-last<.45
  }
}
