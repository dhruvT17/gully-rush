import {sunlight} from './sunlight.js'
import {aggregate} from './aggregate.js'
import {surfaces} from './surfaces.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {tread,rise,rampRise,rampRun} from './route.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import daylight from './materials/daylight.hdr?url'
import mountains from './valley.png'
import crate from './Blender/Generated/crate.glb?url'
import barrel from './Blender/Generated/barrel.glb?url'
import chevron from './Blender/Generated/chevron.glb?url'
import rampSign from './Blender/Generated/ramp_sign.glb?url'
import tiffin from './Blender/Generated/tiffin.glb?url'

const loader=new GLTFLoader()
const models={}
export async function loadArt(){
  await Promise.all(Object.entries({crate,barrel,chevron,rampSign,tiffin}).map(async ([key,url])=>{
    const gltf=await loader.loadAsync(url)
    gltf.scene.traverse(m=>{if(m.isMesh) m.castShadow=m.receiveShadow=true})
    models[key]=gltf.scene
  }))
}
export function prop(name){return models[name].clone()}
export function place(group,route,d,x=0,height=0){
  const p=route.at(d,x)
  group.position.set(p.x,p.y+height+route.bank(d,x),p.z)
  group.rotation.y=-p.yaw
  return group
}

// Ground contact under moving obstacles and irregular worn patches at
// the edges of the running line share one transparent instance batch.
export function groundMarks(group,route,hazards){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d')
  const fade=ctx.createRadialGradient(48,48,2,48,48,47)
  fade.addColorStop(0,'#ffffffa0')
  fade.addColorStop(.58,'#ffffff56')
  fade.addColorStop(1,'#ffffff00')
  ctx.fillStyle=fade
  ctx.fillRect(0,0,96,96)
  const marks=[]
  for(let d=7;d<route.length;d+=7.7){
    const road=route.at(d)
    if(route.flight(d) || route.gap(d) || route.ramp(d))continue
    const edge=Math.sin(d*4)>.1?1:-1
    for(let i=0;i<3;i++)marks.push([d+i*.11,edge*(road.width*.5-.34-.08*Math.sin(d+i)),.18+.09*i,.55+.28*Math.sin(d*7+i)])
  }
  const moving=hazards.filter(h=>h.kind!=='laundry')
  const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),color:0x211c18,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,marks.length+moving.length)
  const pose=new T.Object3D()
  function stamp(i,d,x,w,h){
    const point=route.at(d,x)
    pose.position.set(point.x,point.y+route.bank(d,x)+.008,point.z)
    pose.rotation.set(-Math.PI/2-Math.atan(point.grade),-point.yaw,0,'YXZ')
    pose.scale.set(w,h,1)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
  }
  marks.forEach((data,i)=>stamp(i,...data))
  mesh.frustumCulled=false
  group.add(mesh)
  const previous=new Map()
  return ()=>{
    let changed=false
    moving.forEach((h,i)=>{
      const size=h.model.visible?h.radius*1.8:0
      const x=h.position??h.x
      const old=previous.get(h)
      if(old && old.x===x && old.size===size)return
      previous.set(h,{x,size})
      changed=true
      stamp(marks.length+i,h.d,x,size,size*.76)
    })
    if(changed)mesh.instanceMatrix.needsUpdate=true
  }
}

export function street(parent,route,mobile=false){
  const roof=route.id==='rooftop'
  const stone={pos:[],uv:[],indices:[],colors:[]}
  const cast={pos:[],uv:[],indices:[],colors:[]}
  const tint=new T.Color()
  // Each two cross sections share one strip and separate UVs. This allows
  // the centre paving, bevels and stair faces to use the same two draws.
  function connect(batch,base){
    const count=(batch.pos.length/3-base)/2
    for(let i=base;i<base+count-1;i++){
      batch.indices.push(i,i+1,i+count,i+count,i+1,i+count+1)
    }
  }
  function point(batch,road,x,y,u,v,shade){
    batch.pos.push(road.x+x*Math.cos(road.yaw),y,road.z+x*Math.sin(road.yaw))
    batch.uv.push(u,v)
    const fill=parent.userData.bounce(road.d)
    batch.colors.push(tint.r*shade*fill.r,tint.g*shade*fill.g,tint.b*shade*fill.b)
  }
  const blocks=[]
  const matrix=new T.Matrix4(),rot=new T.Quaternion()
  const vec=new T.Vector3(),size=new T.Vector3()
  function block(d,offset,dy,w,h,len,color,pitch=0){
    const p=route.at(d,offset)
    rot.setFromEuler(new T.Euler(pitch,-p.yaw,0,'YXZ'))
    matrix.compose(vec.set(p.x,p.y+dy+route.bank(d,offset),p.z),rot,size.set(w,h,len))
    blocks.push([matrix.clone(),color])
  }
  // Long settled sections of small pavers meet occasional resurfaced runs.
  const paved=route.id==='temple'
    ? d=>d<76 || (d>=126 && d<232) || (d>=310 && d<403)
    : d=>d>=32 && d<82 || d>=134 && d<204 || d>=268 && d<320 || d>=354
  function strip(batch,d,h,shade){
    const road=route.at(d)
    const scale=batch===stone?(roof?2.1:1.43):2.65
    for(const u of [-1,-.94,-.92,-.89,-.87,-.84,-.72,-.6,-.45,-.27,0,.27,.45,.6,.72,.84,.87,.89,.92,.94,1]){
      const x=u*road.width/2
      const f=Math.abs(u)
      // Dark debris beside the drains with a paler, traffic-worn centre.
      const wear=f===1?.16:f>.8?.60:f>.5?.85:1
      const variation=.95+.04*Math.sin(2.8*d+6*x)+.055*Math.sin(.77*d+2*x)
      const bank=route.bank(d,x)
      const stripe=(f===.89 || f===.92) && bank>.045
      point(batch,road,x,h+bank,.5+x/scale,d/scale,shade*wear*variation)
      if(stripe){
        const i=batch.colors.length-3
        batch.colors[i]=1.35
        batch.colors[i+1]=.72
        batch.colors[i+2]=.12
      }
    }
  }
  // A kerb follows the real cross section even through switchbacks. Include
  // a recessed gutter, chipped bevel and a narrow landing under the houses.
  const kerb=[[-.24,.003,.65],[-.14,.004,.36],[-.14,.123,.75],[-.117,.143,1],
    [.082,.143,.96],[.096,.125,.64],[.48,.116,.46]]
  // Ease the top of the coping over the nosings without raising the gutter.
  const copingLift=d=>(route.flight(d+.001) || route.flight(d-.001)) ? .06 : 0
  function edge(road,d,side,light,lift){
    for(let j=0;j<kerb.length;j++){
      const [dx,y,shade]=kerb[side===1?j:kerb.length-1-j]
      const x=side*(road.width/2+dx)
      point(cast,road,x,road.y+y+(y>.1?lift:0)+route.bank(d,side*road.width/2),(dx+y)*.88,d*.72,shade*light)
    }
  }
  for(let n=-25;n<(route.length+9)*5;n++){
    const a=n/5,b=(n+1)/5
    if(route.gap(a+.001)) continue
    const road=route.at(a)
    const s=route.flight(a+.001)
    const batch=roof || (!s && paved(a)) ? stone : cast
    const base=batch.pos.length/3
    if(s){
      // Follow the rolling envelope in physics but keep physical treads
      // level. Slightly round the front lip to catch the afternoon sun.
      const step=Math.floor((a-s.start+.001)/tread)
      const level=route.at(s.start).y-step*rise
      const end=Math.abs(b-s.start-(step+1)*tread)<.001
      tint.setHex(0xd7cbb7)
      const shade=.87+.07*Math.sin(step*7.1)
      strip(batch,a,level,end?shade:.55)
      strip(batch,end?b-.032:b,level,end?1.06:shade)
      connect(batch,base)
      if(end){
        const lip=batch.pos.length/3
        strip(batch,b-.032,level,1.06)
        strip(batch,b,level-.016,.69)
        connect(batch,lip)
        block(b-.012,0,(rise-.016)/2,route.at(b).width,rise-.015,.024,0x736d62)
      }
    }else{
      tint.setHex(roof?0xe19c78:batch===stone?0xceaf96:0xbab9b5)
      strip(batch,a,road.y,1)
      strip(batch,b,route.at(b).y,1)
      connect(batch,base)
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
    }else if(!roof){
      const next=route.at(b)
      const lift=copingLift(a),nextLift=copingLift(b)
      for(const side of [-1,1]){
        tint.setHex(0xc6bfaf)
        const start=cast.pos.length/3
        const light=.92+.085*Math.sin(Math.floor(n/4)*8.42+side)
        edge(road,a,side,light,lift)
        edge(next,b,side,light,nextLift)
        connect(cast,start)
        // Recessed joint between adjacent lengths of coping.
        if(n%4===0){
          const pitch=-Math.atan(road.grade)
          block(a,side*(road.width*.5-.017),.141+lift,.193,.009,.011,0x645e56,pitch)
        }
      }
      if(n%61===14 && !s && !route.ramp(a) && !route.flight(a-.3) && !route.flight(a+.3)){
        const side=n%2?1:-1
        const pitch=-Math.atan(road.grade)
        const x=side*(road.width/2-.274)
        block(a,x,.006,.238,.01,.45,0x48443f,pitch)
        for(let j=-4;j<=4;j++){
          block(a+j*.043,x,.012,.195,.004,.025,0x201e1c,pitch)
        }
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
  function buildSurface({pos,uv,indices,colors},material){
    sunlight(material,mobile)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    // Share attributes and normals across spatial ranges so clipping never
    // introduces seams. Index order follows the road in 20 cm strips.
    const vertex=new T.Vector3()
    const batchSize=6144
    for(let start=0;start<indices.length;start+=batchSize){
      const count=Math.min(batchSize,indices.length-start)
      const part=new T.BufferGeometry()
      for(const [key,attribute] of Object.entries(geo.attributes))part.setAttribute(key,attribute)
      part.setIndex(geo.index)
      part.setDrawRange(start,count)
      const box=new T.Box3()
      for(let i=start;i<start+count;i++)box.expandByPoint(vertex.fromBufferAttribute(geo.attributes.position,indices[i]))
      part.boundingSphere=box.getBoundingSphere(new T.Sphere())
      const mesh=new T.Mesh(part,material)
      mesh.receiveShadow=true
      mesh.renderOrder=-20
      mesh.matrixAutoUpdate=false
      parent.add(mesh)
    }
  }
  const cobbles=new T.MeshStandardMaterial({...surfaces.street,roughness:.94,vertexColors:true})
  cobbles.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      // Sample a rotated, larger patch to break up repeated paving runs.
      vec3 mineral=texture2D(map,vec2(-vMapUv.y,vMapUv.x)*.173).rgb;
      float damp=1.-smoothstep(.18,.53,mineral.g);
      diffuseColor.rgb*=mix(vec3(1.04),vec3(.67,.72,.72),damp);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=max(.41,roughnessFactor-.16*damp);`)
  }
  buildSurface(stone,cobbles)
  if(cast.pos.length)buildSurface(cast,aggregate())
  for(const {lip,side,width:w,rise,run} of route.sideRamps){
    for(let i=0;i<16;i++){
      const d=lip-run+(i+.5)*run/16
      const {width,grade,curve}=route.at(d)
      const x=side*(width/2-.09-w/2)
      const h=route.rampHeight(d,x)
      const arc=1-x*curve
      const pitch=-Math.atan((grade-rise/run)/arc)
      const len=run/16*arc/Math.cos(pitch)+.006
      block(d,x,h/2-.026,w,h+.012,len,0x513522,pitch)
      block(d,x,h-.011,w,.022,len,i%3?0x79553c:0x66432f,pitch)
      for(const edge of [-1,1])
        block(d,x+edge*(w/2-.05),h+.002,.056,.006,len,0xf3b343,pitch)
      if(i>10 && i<15)for(const e of [-1,1])
        block(d,x+e*(14-i)*.064,h+.003,.102,.008,len,0xffedbc,pitch)
    }
  }
  for(const lip of route.ramps){
    for(let i=0;i<16;i++){
      const d=lip-rampRun+(i+.5)*rampRun/16
      const {width,grade}=route.at(d)
      const h=route.rampHeight(d)
      const slope=grade-rampRise/rampRun
      const pitch=-Math.atan(slope)
      const length=rampRun/16*Math.hypot(1,slope)
      const w=width-.24
      block(d,0,h/2-.019,w-.055,h+.018,length,0x43352c,pitch)
      block(d,0,h-.014,w,.028,length-.004,i%3?0x966847:0xa67c55,pitch)
      for(const side of [-1,1]){
        block(d,side*(w/2-.07),h+.002,.069,.008,length,0xc8aa65,pitch)
        block(d,side*(w/2-.143),h+.003,.024,.007,.024,0x383532,pitch)
      }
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

// Linear HDR panorama with a warm valley horizon and a narrow solar lobe.
function valleyLight(renderer){
  const width=256,height=128
  const pixels=new Float32Array(width*height*4)
  const direction=new T.Vector3()
  const sun=new T.Vector3(-13,33,-19).normalize()
  for(let y=0;y<height;y++){
    const elevation=(y/height-.5)*Math.PI
    const sky=Math.max(0,Math.sin(elevation))
    for(let x=0;x<width;x++){
      const azimuth=(x/width-.5)*Math.PI*2
      direction.set(Math.cos(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.sin(azimuth)*Math.cos(elevation))
      const light=18*Math.pow(Math.max(0,direction.dot(sun)),380)
      const horizon=Math.exp(-Math.abs(direction.y)*5)
      pixels.set([.16+.38*sky+.65*horizon+light,.14+.55*sky+.61*horizon+light*.91,
        .11+.86*sky+.56*horizon+light*.74,1],4*(y*width+x))
    }
  }
  const map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.needsUpdate=true
  const generator=new T.PMREMGenerator(renderer)
  const result=generator.fromEquirectangular(map)
  map.dispose()
  generator.dispose()
  return result.texture
}
// Poly Haven, Kloofendal 48d Partly Cloudy (Pure Sky), CC0.
async function daylightProbe(renderer){
  const map=await new HDRLoader().setDataType(T.FloatType).loadAsync(daylight)
  // Keep cloud contrast, but remove the solar hotspot already represented
  // by the shadow-casting directional light. Preserve its chromaticity.
  const pixels=map.image.data
  for(let i=0;i<pixels.length;i+=4){
    const scale=5/Math.max(5,pixels[i],pixels[i+1],pixels[i+2])
    for(let k=0;k<3;k++)pixels[i+k]*=scale
  }
  const filter=new T.PMREMGenerator(renderer)
  try{return filter.fromEquirectangular(map).texture}
  finally{map.dispose();filter.dispose()}
}
export async function landscape(world,renderer,sun,mobile=false){
  world.environment=await daylightProbe(renderer).catch(()=>valleyLight(renderer))
  world.environmentIntensity=.68
  sun.shadow.radius=2.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(mobile?1536:3072)
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,far:90})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.009
  sun.shadow.bias=-.00012
  world.add(sun.target)
  world.background=new T.Color(0x9dc8e1)
  world.fog=new T.FogExp2(0xffeed5,.023)
  const skylight=world.children.find(light=>light.isHemisphereLight)
  // Soft light bouncing from the valley reaches shaded timber and stone.
  const bounce=new T.DirectionalLight(0xc6d9b4,.15)
  bounce.position.set(9,10,7)
  world.add(bounce)
  const texture=new T.TextureLoader().load(mountains)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=T.MirroredRepeatWrapping
  texture.repeat.x=3
  const sky=new T.Mesh(new T.CylinderGeometry(94,94,211,96,1,true),
    new T.MeshBasicMaterial({map:texture,side:T.BackSide,fog:false,depthWrite:false}))
  sky.renderOrder=1000
  const backdrop=new T.Group()
  backdrop.renderOrder=1000
  backdrop.add(sky)
  world.add(backdrop)
  // A static sun follows the rider in short strides. Reuse the depth map
  // between strides, especially while paused and shopping.
  renderer.shadowMap.autoUpdate=false
  let lastShadow=-100, lastTrack
  return (p,track,d)=>{
    sky.position.set(p.x,p.y-34,p.z)
    if(lastTrack===track && Math.abs(lastShadow-d)<(mobile?3:1.25)) return
    const temple=track==='temple',roof=track==='rooftop'
    if (lastTrack!==track) {
      sun.color.setHex(roof?0xffcd8c:temple ? 0xffe5bf : 0xffebcd)
      sun.intensity=temple?4.05:3.94
      if (skylight) {
        skylight.color.setHex(temple ? 0xc6dbff : 0xd2eaff)
        skylight.groundColor.setHex(temple ? 0xad9a8f : 0xbdab98)
        skylight.intensity=temple?.68:.76
      }
      world.fog.color.setHex(roof?0xf3c8a6:temple ? 0xf5d9c5 : 0xebebde)
      world.fog.density=roof?.0145:temple?.016:.014
    }
    lastTrack=track
    lastShadow=d
    renderer.shadowMap.needsUpdate=true
    const x=p.x+Math.sin(p.yaw)*9,z=p.z-Math.cos(p.yaw)*9
    sun.target.position.set(x,p.y-2,z)
    // A fixed world-space light direction keeps shadows stable on switchbacks.
    sun.position.set(x-(temple?16:13),p.y+(roof?18:temple?32:34),z-(temple?15:19))
  }
}
