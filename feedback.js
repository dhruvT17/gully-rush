import * as T from 'three'
import {enableHaptics, surface} from './audio.js'
import {rise, tread} from './route.js'

export function feedback(world,mobile){
  enableHaptics(mobile)
  const capacity=mobile?36:80
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const sizes=new T.BufferAttribute(new Float32Array(capacity),1)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('size',sizes)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float size;
      varying float opacity;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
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
  const particles=[]
  let previous,carry=0

  function emit(ride,count){
    const {route,d,x,skid}=ride
    const road=route.at(d,x)
    const stairs=route.flight(d)
    const height=stairs?route.at(stairs.start).y-Math.floor((d-stairs.start)/tread)*rise:road.y+route.rampHeight(d)
    const sin=Math.sin(road.yaw),cos=Math.cos(road.yaw)
    for(let i=0;i<count && particles.length<capacity;i++){
      const side=(Math.random()-.5)*(.44+skid*.7)
      const forward=.95+Math.random()*.68
      const spray=side*3-ride.slip*3
      particles.push({
        x:road.x+cos*side+sin*forward,y:height+.13-forward*road.grade,z:road.z+sin*side-cos*forward,
        vx:cos*spray+sin*2,vy:.7+Math.random()*1.3,vz:sin*spray-cos*2,age:0
      })
    }
  }
  return function update(ride,dt,playing){
    if(!playing || previous?.ride!==ride || ride.grace>previous.grace){
      particles.length=0
      previous=undefined
      carry=0
    }
    if(playing && ride.grounded){
      const ground=surface(ride.route,ride.d)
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
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i]
      p.age+=dt
      if(p.age>=.45){
        particles.splice(i,1)
        continue
      }
      p.x+=p.vx*dt
      p.z+=p.vz*dt
      p.y+=p.vy*dt
      positions.setXYZ(i,p.x,p.y,p.z)
      sizes.setX(i,.09+p.age*.95)
    }
    geometry.setDrawRange(0,particles.length)
    dust.visible=particles.length>0
    if(dust.visible) positions.needsUpdate=sizes.needsUpdate=true
  }
}
