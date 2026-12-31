import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {tread,rise} from './route.js'
import stoneURL from './Blender/Generated/Setts.jpg?url'
import reliefURL from './Blender/Generated/SettsHeight.jpg?url'
import mountains from './valley.png'
import crate from './Blender/Generated/crate.glb?url'
import barrel from './Blender/Generated/barrel.glb?url'
import chevron from './Blender/Generated/chevron.glb?url'
import rampSign from './Blender/Generated/ramp_sign.glb?url'
import tiffin from './Blender/Generated/tiffin.glb?url'

const loader=new GLTFLoader()
const models={}
let stone,relief
export async function loadArt(){
  const textures=new T.TextureLoader()
  ;[stone,relief]=await Promise.all([textures.loadAsync(stoneURL),textures.loadAsync(reliefURL)])
  for(const map of [stone,relief]){
    map.wrapT=map.wrapS=T.RepeatWrapping
    map.anisotropy=8
  }
  stone.colorSpace=T.SRGBColorSpace
  await Promise.all(Object.entries({crate,barrel,chevron,rampSign,tiffin}).map(async ([key,url])=>{
    const gltf=await loader.loadAsync(url)
    gltf.scene.traverse(m=>{if(m.isMesh) m.castShadow=m.receiveShadow=true})
    models[key]=gltf.scene
  }))
}
export function prop(name){return models[name].clone()}
export function place(group,route,d,x=0,height=0){
  const p=route.at(d,x)
  group.position.set(p.x,p.y+height,p.z)
  group.rotation.y=-p.yaw
  return group
}

export function street(parent,route){
  const roof=route.id==='rooftop'
  const pavingTint=roof?0xe19c78:route.id==='temple'?0xd0cec9:0xe1d3bd
  const pos=[],uv=[],indices=[],colors=[]
  const blocks=[]
  const matrix=new T.Matrix4(),rot=new T.Quaternion()
  const vec=new T.Vector3(),size=new T.Vector3()
  function block(d,offset,dy,w,h,len,color,pitch=0){
    const p=route.at(d,offset)
    rot.setFromEuler(new T.Euler(pitch,-p.yaw,0,'YXZ'))
    matrix.compose(vec.set(p.x,p.y+dy,p.z),rot,size.set(w,h,len))
    blocks.push([matrix.clone(),color])
  }
  // Separate visual treads from the rolling envelope used by the suspension.
  function strip(d,h){
    const {width}=route.at(d)
    for(const u of [-1,-.82,.82,1]){
      const p=route.at(d,width*u/2)
      pos.push(p.x,h,p.z)
      uv.push(.5+u*width/5.8,d/2.9)
      const shade=(Math.abs(u)===1?.34:Math.abs(u)>.8?.72:1)*(.94+.045*Math.sin(d*1.2+u)+.025*Math.sin(d*.47))
      colors.push(shade,shade,shade)
    }
  }
  for(let n=-25;n<(route.length+9)*5;n++){
    const a=n/5,b=(n+1)/5
    if(route.gap(a+.001)) continue
    const s=route.flight(a+.001)
    const base=pos.length/3
    const level=s ? route.at(s.start).y-Math.floor((a-s.start+.001)/tread)*rise : 0
    strip(a,s?level:route.at(a).y)
    strip(b,s?level:route.at(b).y)
    for(let i=base;i<base+3;i++) indices.push(i,i+1,i+4,i+4,i+1,i+5)
    const road=route.at(a)
    if(s && Math.round((b-s.start)*5)%2===0){
      block(b,0,rise/2-.018,road.width,rise+.01,.048,0x76695d)
      block(b-.027,0,rise-.021,road.width,.028,.057,0xc9ad85)
    }
    if(roof && n%3===0){
      // Continuous ridge strip, gutters and low pitched tiles on each side.
      for(const side of [-1,1]){
        const edge=side*road.width*.5
        const pitch=-Math.atan(road.grade)
        const l=.63*(1-road.curve*edge)*Math.hypot(1,road.grade)
        block(a,edge,-.025,.145,.17,l,0xf0c385,pitch)
        block(a,edge+side*.094,-.135,.13,.22,l,0x384750,pitch)
      }
    }else if(!roof && n%3===0){
      for(const side of [-1,1]){
        const offset=side*(road.width/2+.016)
        const l=.615*(1-road.curve*offset)*Math.hypot(1,road.grade)
        block(a,offset,-.18,.29,.68,l,Math.floor(n/6)%2?0xa04b35:0xe6d4ac,-Math.atan(road.grade))
        block(a,offset+side*.27,-.34,.42,.72,l+.04,0x957856,-Math.atan(road.grade))
      }
    }
  }
  for(const [start,end] of route.gaps){
    const width=route.at(end).width
    block(end+.066,0,-3.3,width,6.6,.14,0xc46d4e)
    block(end+.086,0,-.13,width+.18,.25,.18,0xf4c779)
    for(let i=-3;i<=3;i++){
      block(end-.003,i*width/7,-.13,width/14,.2,.02,0x343038)
    }
    for(const side of [-1,1]){
      block(end+.22,side*(width*.5+.05),.24,.072,.74,.072,0x476055)
      block(end+.22,side*(width*.5+.05),.54,.088,.19,.088,0xfbd779)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const road=new T.Mesh(geo,new T.MeshStandardMaterial({color:pavingTint,map:stone,bumpMap:relief,bumpScale:.033,roughness:.86,vertexColors:true}))
  road.receiveShadow=true
  parent.add(road)
  for(const lip of route.ramps){
    for(let i=0;i<16;i++){
      const d=lip-3.2+(i+.5)*.2
      const {width,grade}=route.at(d)
      const h=route.rampHeight(d)
      block(d,0,h/2-.015,width-.19,h+.03,.199,i%2?0x94552b:0xae7042,-Math.atan(grade-.172))
    }
    const sign=place(prop('rampSign'),route,lip-8,-route.at(lip-8).width/2-.08,.12)
    parent.add(sign)
  }
  for(const turn of route.turns){
    const side=-Math.sign(turn.angle)
    for(const d of [turn.start-10,turn.start+2,turn.start+8]){
      const sign=place(prop('chevron'),route,d,side*(route.at(d).width/2+.14),.13)
      sign.scale.x=-side
      sign.rotation.y-=side*.35
      parent.add(sign)
    }
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),blocks.length)
  const color=new T.Color()
  blocks.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,color.setHex(c))})
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
}

export function landscape(world,renderer,sun,mobile=false){
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(mobile?1024:2048)
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,far:90})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.013
  sun.shadow.bias=-.00012
  world.add(sun.target)
  world.background=new T.Color(0x9dc8e1)
  world.fog=new T.FogExp2(0xffeed5,.023)
  const skylight=world.children.find(light=>light.isHemisphereLight)
  // Soft light bouncing from the valley reaches shaded timber and stone.
  const bounce=new T.DirectionalLight(0xb9dafa,.59)
  bounce.position.set(9,10,7)
  world.add(bounce)
  const texture=new T.TextureLoader().load(mountains)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=T.MirroredRepeatWrapping
  texture.repeat.x=3
  const sky=new T.Mesh(new T.CylinderGeometry(94,94,211,96,1,true),
    new T.MeshBasicMaterial({map:texture,side:T.BackSide,fog:false,depthWrite:false}))
  sky.renderOrder=-10
  world.add(sky)
  // A static sun follows the rider in short strides. Reuse the depth map
  // between strides, especially while paused and shopping.
  renderer.shadowMap.autoUpdate=false
  let lastShadow=-100, lastTrack
  return (p,track,d)=>{
    sky.position.set(p.x,p.y-34,p.z)
    if(lastTrack===track && Math.abs(lastShadow-d)<(mobile?3:1.25)) return
    const temple=track==='temple',roof=track==='rooftop'
    if (lastTrack!==track) {
      sun.color.setHex(roof?0xffcd8c:temple ? 0xffce92 : 0xffe1b9)
      sun.intensity=temple?3.72:3.46
      if (skylight) {
        skylight.color.setHex(temple ? 0xd8e4ff : 0xe1f1ff)
        skylight.groundColor.setHex(temple ? 0xe2b59a : 0xe6bc96)
        skylight.intensity=temple?1.37:1.46
      }
      world.fog.color.setHex(roof?0xf3c8a6:temple ? 0xf5d9c5 : 0xebebde)
      world.fog.density=roof?.0145:temple?.0205:.0178
    }
    lastTrack=track
    lastShadow=d
    renderer.shadowMap.needsUpdate=true
    const x=p.x+Math.sin(p.yaw)*9,z=p.z-Math.cos(p.yaw)*9
    sun.target.position.set(x,p.y-2,z)
    // A fixed world-space light direction keeps shadows stable on switchbacks.
    sun.position.set(x-(temple?20:13),p.y+(roof?18:temple?26:31),z-(temple?15:19))
  }
}
