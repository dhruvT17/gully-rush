import {surfaces} from './surfaces.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {product,finishes,registerEquipment} from './workshop.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import equipment from './Blender/Generated/Equipment.glb?url'
import enduro from './Blender/Generated/Enduro.glb?url'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const orange = 0xff6c16
const guard = 0x39373e, black = 0x0c0b0f, steel = 0xa8a5a4

function group(parent, x=0, y=0, z=0) {
  const pivot = new T.Group()
  pivot.position.set(x,y,z)
  parent.add(pivot)
  return pivot
}

// All rigid details attached to one moving part share a single draw call.
function batch(parent, material) {
  const pieces = []
  function add(source, color, position, rotation) {
    const geo = source.index ? source.toNonIndexed() : source
    if (rotation) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)))
    if (position) geo.translate(...position)
    const data = new Float32Array(geo.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i=0; i<data.length; i+=3) tint.toArray(data,i)
    geo.setAttribute('color',new T.BufferAttribute(data,3))
    pieces.push(geo)
  }
  function block(color, center, dimensions, r=.004, rotation) {
    const geo = r ? new RoundedBoxGeometry(...dimensions,1,r) : new T.BoxGeometry(...dimensions)
    add(geo,color,center,rotation)
  }
  function finish() {
    const geometry = mergeGeometries(pieces)
    parent.add(new T.Mesh(geometry,material))
    pieces.length = 0
  }
  return {block,finish}
}

function computer(bar, assembly) {
  assembly.block(black,[0,.081,.023],[.123,.141,.068],.018)
  assembly.block(guard,[0,.082,.056],[.118,.134,.014],.007)
  assembly.block(black,[0,.082,.063],[.112,.129,.011],.005)
  for(const side of [-1,1]){
    assembly.block(steel,[side*.061,.08,.043],[.008,.045,.021],.003)
    assembly.block(black,[side*.064,.08,.049],[.007,.033,.017],.002)
  }
  assembly.block(orange,[0,.014,.061],[.031,.005,.011],.002)
  const canvas = document.createElement('canvas')
  canvas.width=384
  canvas.height=432
  const ctx = canvas.getContext('2d')
  ctx.scale(2,2)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const lcd = new T.Mesh(new T.PlaneGeometry(.099,.111),new T.MeshBasicMaterial({map}))
  lcd.position.set(0,.082,.07)
  bar.add(lcd)
  let last = -1
  return (speed,gears) => {
    const reading=Math.round(speed*3.6)
    if (reading+100*gears===last) return
    last=reading+100*gears
    const glass=ctx.createLinearGradient(0,0,192,216)
    glass.addColorStop(0,'#27455c')
    glass.addColorStop(.6,'#0b1828')
    glass.addColorStop(1,'#0d1623')
    ctx.fillStyle=glass
    ctx.fillRect(0,0,192,216)
    ctx.fillStyle='#edf9ff'
    ctx.font='italic 900 117px Arial'
    ctx.textAlign='center'
    ctx.fillText(reading,96,133)
    ctx.fillStyle='#49768a'
    ctx.fillRect(18,143,156,2)
    ctx.fillStyle='#82eee0'
    ctx.font='bold 25px Arial'
    ctx.fillText('KM/H',96,172)
    ctx.fillStyle='#ffa736'
    ctx.fillText((9+gears)+' SPEED',96,201)
    for (let n=0;n<12;n++) {
      ctx.fillStyle = n < reading/5 ? (n>8 ? '#ff8e32' : '#52f4da') : '#375367'
      ctx.fillRect(13+n*14,21,10,9)
    }
    const glare=ctx.createLinearGradient(0,0,192,216)
    glare.addColorStop(0,'#ffffff24')
    glare.addColorStop(.48,'#ffffff00')
    ctx.fillStyle=glare
    ctx.fillRect(0,0,192,216)
    map.needsUpdate=true
  }
}

export async function cockpit(renderer,levels,sun,mobile) {
  const loader=new GLTFLoader()
  const [{scene:rig},{scene:library}]=await Promise.all([loader.loadAsync(enduro),loader.loadAsync(equipment)])
  const scene = new T.Scene()
  const studio=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromScene(studio,.04).texture
  scene.environmentIntensity=.46
  studio.dispose()
  pmrem.dispose()
  const camera = new T.PerspectiveCamera(40,1,.05,5)
  const light = new T.DirectionalLight(0xfff2dd,3.4)
  light.position.set(-3,5,2)
  const rim = new T.DirectionalLight(0xcde2ff,.64)
  rim.position.set(3,2,-2)
  scene.add(light,rim,new T.HemisphereLight(0xe9f5ff,0xc4a596,1.12))
  const anodized = new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.39})
  const highlight=new T.DirectionalLight(0xc7dafa,.48)
  highlight.position.set(-.5,2,-3)
  scene.add(highlight)
  const fabric = new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
  // The gloves share a mipmapped twill weave anchored in local mesh space.
  const weave=new Uint8Array(128*128*4)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const thread=Math.sin((x+y)*Math.PI/4)*Math.cos((x-y)*Math.PI/8)
    const value=215+Math.round(34*thread+6*Math.sin(x*y*.9))
    weave.set([value,value,value,255],(y*128+x)*4)
  }
  const textile=new T.DataTexture(weave,128,128)
  textile.wrapS=textile.wrapT=T.RepeatWrapping
  textile.generateMipmaps=true
  textile.anisotropy=4
  textile.minFilter=T.LinearMipMapLinearFilter
  textile.magFilter=T.LinearFilter
  textile.needsUpdate=true
  const sleeveFabric=new T.MeshStandardMaterial({vertexColors:true,map:textile,bumpMap:textile,bumpScale:.0022,roughness:.7})
  const frame=group(scene)
  const glove=new T.MeshStandardMaterial({vertexColors:true,...surfaces.glove,roughness:.87})
  const bar=group(frame)
  const fork=group(bar)
  // Keep trail spray fixed to the enamel as the bike pitches and banks.
  const enamel=anodized.clone()
  const tube=mount('TopTube',frame,enamel)
  const paint=document.createElement('canvas')
  paint.width=paint.height=512
  const ctx=paint.getContext('2d')
  ctx.fillStyle='#d8e4dd'
  ctx.fillRect(0,0,512,512)
  let seed=237
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<110;i++){
    const x=rand()*512,y=rand()*512
    for(let j=0;j<8;j++){
      ctx.fillStyle=rand()<.7?'#362f28cc':'#8b72589c'
      const radius=.6+rand()**5*4
      ctx.beginPath()
      ctx.ellipse(x+rand()*26,y+rand()*42,radius,radius*1.45,.3,0,Math.PI*2)
      ctx.fill()
    }
  }
  enamel.map=new T.CanvasTexture(paint)
  enamel.map.colorSpace=T.SRGBColorSpace
  enamel.map.wrapS=enamel.map.wrapT=T.RepeatWrapping
  enamel.roughness=.39
  const tubePos=tube.geometry.attributes.position
  const tubeUV=new Float32Array(tubePos.count*2)
  for(let i=0;i<tubePos.count;i++){
    tubeUV[2*i]=.5+4*tubePos.getX(i)
    tubeUV[2*i+1]=4*tubePos.getZ(i)
  }
  tube.geometry.setAttribute('uv',new T.BufferAttribute(tubeUV,2))
  const hands=[]
  // The Blender asset is metric. The overlay uses two units per metre.
  function mount(name,parent,material){
    const part=rig.getObjectByName(name)
    if(!part?.geometry?.attributes.color) throw Error('Missing Enduro part or paint: '+name)
    if(material===sleeveFabric){
      const frequency=26
      const pos=part.geometry.attributes.position
      const uv=new Float32Array(pos.count*2)
      for(let i=0;i<pos.count;i++){
        uv[i*2]=pos.getX(i)*frequency
        uv[i*2+1]=(pos.getZ(i)+pos.getY(i)*.53)*frequency
      }
      part.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    }
    part.material=material
    part.scale.multiplyScalar(2)
    part.position.multiplyScalar(2)
    parent.add(part)
    return part
  }
  const risers=Array.from({length:4},(_,level)=>{
    const root=group(bar)
    const model=mount(level?'Riser'+level:'Riser',root,anodized)
    const band=mount('Band'+level,root,anodized)
    model.position.set(0,0,0)
    band.position.set(0,0,0)
    return root
  })
  mount('Crown',bar,anodized)
  const wheel=group(fork)
  const stock=mount('StockTread',wheel,fabric)
  for(const part of [stock,mount('Wheel',wheel,anodized),mount('Casing',wheel,fabric)])part.position.set(0,0,0)
  const trim=finishes
  const profiles=[stock]
  for(let level=1;level<=3;level++){
    const tread=mount('Tread'+level,wheel,fabric)
    tread.position.set(0,0,0)
    profiles.push(tread)
  }
  registerEquipment(wheel,profiles,rig.getObjectByName("EnduroHelmet"),library,risers)
  // Three unevenly spaced witness marks make rotation legible when the knobs alias.
  const marks=batch(wheel,fabric)
  for(const a of [0,.105,2.55,4.15])for(const s of [-1,1]){
    marks.block(a===0?orange:0xc5ae82,[.052*s,.685*Math.cos(a),.685*Math.sin(a)],[.013,.012,.046],0,[a,0,0])
  }
  marks.finish()
  // The hub sits on the actual Blender dropout. Two scene units per metre.
  wheel.position.set(0,-1.34,-.69)
  mount('Lowers',fork,anodized)
  for (const side of [-1,1]) {
    const suffix=side<0?'L':'R'
    const skeleton=rig.getObjectByName('HandRig'+suffix)
    const skin=skeleton.getObjectByName('Glove'+suffix)
    if(!skin?.isSkinnedMesh)throw Error('Missing rigged glove '+suffix)
    const pos=skin.geometry.attributes.position
    const uv=new Float32Array(pos.count*2)
    for(let i=0;i<pos.count;i++){
      uv[i*2]=pos.getX(i)*8
      uv[i*2+1]=(pos.getZ(i)+pos.getY(i)*.5)*8
    }
    skin.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    skin.material=glove
    skeleton.updateWorldMatrix(true,true)
    const joints={}
    for(const bone of skin.skeleton.bones){
      const inverse=bone.getWorldQuaternion(new T.Quaternion()).invert()
      const axis=new T.Vector3(1,0,0).applyQuaternion(inverse)
      const rest=bone.quaternion.clone()
      joints[bone.name.slice(0,-1)]=angle=>bone.quaternion.copy(rest).multiply(delta.setFromAxisAngle(axis,angle))
    }
    const delta=new T.Quaternion()
    skeleton.scale.setScalar(2)
    bar.add(skeleton)
    const levers=Array.from({length:4},(_,level)=>{
      const lever=mount('Lever'+suffix+level,bar,anodized)
      lever.position.set(side*.419,-.012,-.042)
      return lever
    })
    const wrist=group(bar,side*.703,.014,.115)
    const sleeve=mount('Sleeve'+suffix,wrist,sleeveFabric)
    sleeve.position.set(0,0,0)
    mount('Cable'+suffix,bar,anodized)
    hands.push({side,wrist,joints,levers,
      restAxis:new T.Vector3(side,-.135,.54).normalize()})
  }
  // Solve the elbow in bar space with a fixed grip and a moving shoulder.
  const shoulder=new T.Vector3(), pole=new T.Vector3(), axis=new T.Vector3()
  function aimSleeve(hand,reach,drop,flare){
    const {wrist,side,restAxis}=hand
    shoulder.set(camera.position.x+side*.52,camera.position.y-.46-drop,camera.position.z+reach)
    bar.worldToLocal(shoulder)
    axis.subVectors(shoulder,wrist.position)
    const distance=T.MathUtils.clamp(axis.length(),.32,1.51)
    axis.normalize()
    pole.set(side,-.48,-.37+flare)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const forearm=.71, upper=.8
    const along=(distance*distance+forearm*forearm-upper*upper)/(2*distance)
    axis.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,forearm*forearm-along*along))).normalize()
    axis.lerp(restAxis,.34).normalize()
    wrist.quaternion.setFromUnitVectors(restAxis,axis)
  }
  const accents=[]
  function detail(parent,levelKey,geo,x,y,z,rx=0,rz=0){
    const item=new T.Mesh(geo,new T.MeshStandardMaterial({metalness:.38,roughness:.37}))
    item.position.set(x,y,z);item.rotation.set(rx,0,rz)
    parent.add(item);accents.push([item,levelKey])
  }
  for(const side of [-1,1]){
    detail(bar,'brakes',new T.CylinderGeometry(.058,.058,.013,20),side*.143,-.154,-.095,-.42)
    detail(bar,'kit',new T.TorusGeometry(.072,.008,8,22),side*.692,.015,.114,.32,side*.34)
  }
  const hardware=group(bar)
  const controls=Array.from({length:4},(_,level)=>{
    const cap=mount('BrakeCap'+level,bar,anodized)
    const shifter=mount('Shifter'+level,bar,anodized)
    cap.position.set(0,0,0)
    shifter.position.set(0,0,0)
    return {cap,shifter}
  })
  function fitHorn(level){
    for(const old of [...hardware.children]){
      old.traverse(o=>{if(o.isMesh){o.material.dispose();o.geometry.dispose()}})
      hardware.remove(old)
    }
    const horn=product('horn',level)
    horn.scale.multiplyScalar(level<2?.036:.062)
    horn.position.set(-.321,.004,.034)
    if(level>=2)horn.rotation.set(-.16,Math.PI,0)
    hardware.add(horn)
  }
  let equipped=''
  const display=group(bar,0,-.006,.083)
  display.scale.setScalar(.65)
  display.rotation.x=-.86
  const displayParts=batch(display,anodized)
  const showSpeed=computer(display,displayParts)
  displayParts.finish()
  // Map the independently projected bike back into the road's sun camera.
  // Sharing one shadow map lets real awnings, branches and balconies shade
  // individual gloves and cables without a second pass over the town.
  const shadeMap={value:null}, toShadow={value:new T.Matrix4()}
  const bikeToWorld=new T.Matrix4(), orientation=new T.Euler()
  for(const material of [glove,enamel,anodized,sleeveFabric,fabric]){
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{shadeMap,toShadow})
      shader.vertexShader='uniform mat4 toShadow; varying vec4 projected;\n'+shader.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
        projected=toShadow * modelMatrix * vec4(transformed,1.);`)
      shader.fragmentShader='uniform highp sampler2DShadow shadeMap; varying vec4 projected;\n'+shader.fragmentShader.replace(
        '#include <lights_fragment_end>', `#include <lights_fragment_end>
        float sunlight=texture(shadeMap,projected.xyz/projected.w-vec3(0.,0.,.00017));
        reflectedLight.directDiffuse*=mix(.09,1.,sunlight);
        reflectedLight.directSpecular*=mix(.18,1.,sunlight);`)
    }
  }
  function lightBike(ride){
    const p=ride.route.at(ride.d,ride.x)
    orientation.set(-Math.atan(p.grade),-ride.heading,0,'YXZ')
    bikeToWorld.makeRotationFromEuler(orientation)
    light.position.subVectors(sun.position,sun.target.position).transformDirection(bikeToWorld.transpose())
    bikeToWorld.transpose().scale(halfScale).setPosition(p.x,p.y+1.015+ride.y-ride.compression,p.z)
    light.color.copy(sun.color)
    light.intensity=sun.intensity
    toShadow.value.multiplyMatrices(sun.shadow.matrix,bikeToWorld)
    shadeMap.value=sun.shadow.map.depthTexture
  }
  const halfScale=new T.Vector3(.5,.5,.5)
  const target=new T.WebGLRenderTarget(1,1,{samples:mobile?0:2,colorSpace:T.SRGBColorSpace})
  const screen=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
  // Only the menu samples depth. Skip the multisample depth resolve on rides.
  const menuTarget=mobile?null:new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace,samples:2
  })
  target.resolveDepthBuffer=false
  const uniforms={depthMap:{value:menuTarget?.depthTexture??null},planes:{value:new T.Vector2()},showcase:{value:0},road:{value:target.texture},amount:{value:0},bend:{value:0}}
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    defines:mobile?{LIGHT_LENS:1}:{},uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
    uniform sampler2D road,depthMap;
    uniform vec2 planes;
    uniform float amount,bend,showcase;
    void main(){
      // Modest barrel distortion. Keep all four corners inside the source.
      vec2 p=st-.5;
      float radius=dot(p*p,vec2(2.8,1.2));
      vec2 uv=mix(st,.5+p*(.904+.096*radius),showcase);
      vec2 r=uv-vec2(.5-bend,.65);
      float shutter=smoothstep(.23,.58,length(r))*amount;
      vec3 c=texture2D(road,uv).rgb;
      if(shutter>.0001){
        vec2 delta=normalize(r)*shutter/vec2(textureSize(road,0));
        c*=.4;
        for(int i=1;i<=4;i++)c+=texture2D(road,uv-delta*(float(i)*.25)).rgb*.15;
      }
      // Desktop highlight diffusion. Only soften the outer field in menus.
      #ifndef LIGHT_LENS
        if(showcase>.5){
        float z=texture2D(depthMap,uv).r;
        float distanceM=planes.x*planes.y/mix(planes.y,planes.x,z);
        float defocus=smoothstep(.12,.85,abs(1.-8./distanceM));
        vec2 stride=vec2(1.+3.5*defocus)/vec2(textureSize(road,0));
        vec3 halo=vec3(0.);
        vec3 soft=vec3(0.);
        for(int i=0;i<6;i++){
          float angle=float(i)*1.04719755;
          vec3 tap=texture2D(road,uv+stride*vec2(cos(angle),sin(angle))).rgb;
          soft+=tap;
          halo+=max(tap-.73,vec3(0.));
        }
        c=mix(c,soft/6.,defocus*.78)+halo*.055;
        }
      #endif
      float luminance=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(luminance),c,1.04);
      c*=mix(vec3(.96,.99,1.05),vec3(1.035,1.015,.985),smoothstep(.02,.58,luminance));
      c*=1.025-.145*radius*radius;
      c+=.004*(1.-smoothstep(.0,.16,luminance));
      // Compress bright reflections while preserving the middle tones.
      vec3 peak=max(c-.72,vec3(0.));
      c=min(c,vec3(.72))+peak/(1.+peak*2.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })))

  renderer.autoClear=false
  function drawScenery(world,view,blur,preview,v,lean){
    const lens=blur || (preview && !mobile)
    if(lens){
      const buffer=preview?menuTarget:target
      buffer.setSize(renderer.domElement.width,renderer.domElement.height)
      uniforms.road.value=buffer.texture
      renderer.setRenderTarget(buffer)
    }
    renderer.clear()
    renderer.render(world,view)
    if(lens){
      uniforms.planes.value.set(view.near,view.far)
      uniforms.showcase.value=preview?1:0
      uniforms.amount.value=blur ? T.MathUtils.smoothstep(v,5,16)*(mobile?3.5:5.) : 0
      uniforms.bend.value=lean*.17
      renderer.setRenderTarget(null)
      renderer.render(screen,ortho)
    }
  }
  return (world,view,ride,dt,blur,preview=false,wide=false) => {
    if(preview)return drawScenery(world,view,false,true,0,0)
    const signature=Object.values(levels).join('')
    if(signature!==equipped){
      equipped=signature
      fitHorn(levels.horn)
      risers.forEach((obj,i)=>obj.visible=i===levels.bars)
      controls.forEach(({cap,shifter},i)=>{
        cap.visible=i===levels.brakes
        shifter.visible=i===levels.gears
        for(const hand of hands)hand.levers[i].visible=cap.visible
      })
      profiles.forEach((obj,i)=>obj.visible=i===levels.tyres)
      wheel.scale.set(.82*(1+.024*levels.tyres),.89,.89)
      for(const [obj,key] of accents){
        obj.material.color.setHex(trim[levels[key]])
        obj.visible=levels[key]>0
        if(key==='brakes')obj.scale.x=1+.12*levels[key]
      }
    }
    const {v,steering,lean,slip,brake,lift,duck,compression,skid,shake}=ride
    // Both mounts sit above and behind the stem in the bike's coordinate system.
    const {brace,speedView,posture,impact,dive}=ride
    const airborne=ride.airborne
    const cadence=Math.sin(ride.crank)*ride.effort
    const push=Math.sin(2*ride.crank-.45)*ride.effort
    const bank=Math.abs(lean)
    const chatter=ride.roadFeel*.78+shake*.43+ride.rumble*.004
    const width=T.MathUtils.clamp(view.aspect,1.64,2.15)
    const span=wide?1.126+.037*speedView:.865+.095*bank+.05*speedView+.018*airborne-.022*brace
    const fov=T.MathUtils.radToDeg(2*Math.atan(span/width))
    if(camera.aspect!==view.aspect || Math.abs(camera.fov-fov)>.001){
      camera.aspect=view.aspect
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    const h=(wide?1.19:1.023)-.104*posture-.14*duck-.091*brace-.12*impact
    const reach=(wide?.483:.79)-.077*posture+.052*brace+.15*airborne+.046*bank+.01*push
    // The hands drop to the edge on straights, then come back into
    // view as the rider looks down into a flight or pulls up at a lip.
    const base=Math.atan2(h,reach)-Math.atan((wide?.71:.267)*Math.tan(camera.fov*Math.PI/360))
    const lookDown=.107*bank+.052*brace+.175*airborne+.062*duck+.17*lift+.15*impact+.095*ride.descent
    camera.position.set((wide?.28:.165)*lean-.11*slip-.018*cadence,h,reach)
    camera.rotation.set(-base-lookDown*(wide?1:.52)+.025*speedView,-ride.gaze,.055*lean,'YXZ')
    display.visible=wide
    frame.position.set(0,chatter-.26*compression+.009*push-2.6*(ride.throwOff||0),0)
    frame.rotation.set(.085*lift-.65*dive+.047*airborne,-slip*.34,-.255*lean+.019*cadence+.095*airborne*steering,'YXZ')
    // The headset axis runs up and back through the two fork crowns.
    const lock=.375*Math.tanh((-ride.bar-.009*cadence-.012*steering+.16*slip)/.363)
    bar.rotation.set(chatter*.52,lock,lock*.47+chatter*.23,'YXZ')
    const travel=ride.front.compression*1.7-chatter*.62
    fork.position.set(0,travel,travel*.49)
    wheel.rotation.x=-ride.front.rotation
    for (const hand of hands) {
      const {side,levers,joints}=hand
      const squeeze=Math.max(brake,side>0 ? skid : 0)
      levers[levels.brakes].rotation.y=-side*.205*squeeze
      const load=.018*side*lean+.012*cadence+.18*compression
      joints.Wrist(load+.043*brace+.038*side*lock)
      joints.Palm(-.85*load-.039*brace-.035*side*lock)
      joints.Index0(-.048*squeeze)
      joints.Index1(-.134*squeeze)
      joints.Index2(-.095*squeeze)
      joints.Thumb1(.046*squeeze)
      for(const digit of ['Middle','RingDigit','Little']){
        joints[digit+'0'](-load)
        joints[digit+'1'](-.041*squeeze+.016*airborne)
        joints[digit+'2'](-.028*squeeze)
      }
      aimSleeve(hand,.12+.06*airborne,.07*duck+.06*brace,.1*side*lean+.045*side*cadence)
    }
    if(wide)showSpeed(v,levels.gears)
    // Resolve scenery first. The cockpit never enters the blur buffer.
    drawScenery(world,view,blur,false,v,lean)
    lightBike(ride)
    renderer.clearDepth()
    renderer.render(scene,camera)
  }
}
