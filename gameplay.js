import * as T from 'three'
import {place} from './landscape.js'

// The inside line is shorter in the bike's Frenet coordinates. A clean
// exit carries extra speed onto the next straight.
export function shortcuts(group,course){
  const lanes=course.turns.filter(turn=>Math.abs(turn.angle)>1.2).map(turn=>({
    start:turn.start+(turn.split?6:2),end:turn.end-(turn.split?6:2),side:Math.sign(turn.angle),split:turn.split
  }))
  const vertices=[]
  for(const lane of lanes){
    if(lane.split){
      const count=Math.round((lane.end-lane.start)*2)
      const island=new T.InstancedMesh(new T.BoxGeometry(.24,.34,.51),new T.MeshStandardMaterial(),count)
      const pose=new T.Object3D()
      for(let i=0;i<count;i++){
        const d=lane.start+i*.5+.25
        place(pose,course,d,lane.side*.89,.14)
        pose.rotation.order='YXZ'
        pose.rotation.x=-Math.atan(course.at(d).grade)
        pose.updateMatrix()
        island.setMatrixAt(i,pose.matrix)
        island.setColorAt(i,new T.Color(i%4<2?0xedb239:0x363831))
      }
      island.castShadow=island.receiveShadow=true
      group.add(island)
    }
    for(let d=lane.start;d<lane.end;d+=1){
      for(const [along,offset] of [[0,.63],[0,.92],[.74,.63],[.74,.63],[0,.92],[.74,.92]]){
        const point=course.at(d+along,(offset+(lane.split?.78:0))*lane.side)
        vertices.push(point.x,point.y+.035,point.z)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  group.add(new T.Mesh(geometry,new T.MeshBasicMaterial({color:0xffbc32,side:T.DoubleSide})))
  return lanes
}

export function moveObstacle(h,route,time,dt){
  if(h.cleared && h.dog){
    h.position+=dt*4.6
    h.model.visible=h.position<route.at(h.d).width/2+.2
  }else if(h.dog){
    h.position=h.x+.48*Math.sin(time*1.55+h.d)
  }else if(h.kind==='cart'){
    h.position=h.x-.36+.36*Math.cos(time*.89)
  }else return
  place(h.model,route,h.d,h.position)
  if(h.dog){
    const runningRight=h.cleared || Math.cos(time*1.55+h.d)>0
    h.model.rotation.y+=runningRight?-Math.PI/2:Math.PI/2
  }
}

export function grade(route,duration,integrity){
  if(duration>=route.limit) return 0
  if(duration<route.limit*.66 && integrity>=90) return 3
  if(duration<route.limit*.83 && integrity>=65) return 2
  return 1
}

// Record a compact sample every tenth of a second, on the delivery clock.
// Penalties make the ghost pause at the impact until its clock catches up.
export function recordPose(samples,ride,time){
  const frame=Math.floor(time*10+1e-7)
  if(samples.at(-1)?.[0]>=frame) return
  samples.push([frame,Math.round(ride.d*100),Math.round(ride.x*100),Math.round(ride.y*100)])
}

export function createGhost(){
  const bike=new T.Group()
  const material=new T.MeshBasicMaterial({color:0x66ffef,transparent:true,opacity:.52,depthWrite:false})
  for(const z of [-.6,.6]){
    const wheel=new T.Mesh(new T.TorusGeometry(.35,.037,6,24),material)
    wheel.rotation.y=Math.PI/2
    wheel.position.set(0,.35,z)
    bike.add(wheel)
  }
  const frame=new T.BufferGeometry().setFromPoints([
    [0,.35,.6],[0,.84,.25],[0,.35,0],[0,.35,-.6],[0,.84,-.38],[0,.84,.25],
    [0,.35,0],[0,.84,.25],[0,1.18,.25],[0,1.43,-.18],[0,1.76,-.29]
  ].map(p=>new T.Vector3(...p)))
  bike.add(new T.Line(frame,new T.LineBasicMaterial({color:0x96fff8})))
  const helmet=new T.Mesh(new T.SphereGeometry(.16,12,8),material)
  helmet.position.set(0,1.73,-.3)
  bike.add(helmet)
  bike.visible=false
  return bike
}

export function showGhost(ghost,route,samples,time,distance){
  ghost.visible=false
  if(!samples?.length) return
  const frame=time*10
  const index=samples.findIndex(p=>p[0]>frame)
  if(index<=0) return
  const a=samples[index-1],b=samples[index]
  const fraction=Math.min(1,frame-a[0])
  const value=i=>(a[i]+fraction*(b[i]-a[i]))/100
  const d=value(1)
  if(d-distance<2 || d-distance>45) return
  place(ghost,route,d,value(2),Math.max(value(3),route.rampHeight(d,value(2)))-route.bank(d,value(2)))
  ghost.rotation.x=-Math.atan(route.at(d).grade)
  ghost.visible=true
}
