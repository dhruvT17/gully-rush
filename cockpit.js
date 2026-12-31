import {surfaces} from './surfaces.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {product,finishes,registerEquipment} from './workshop.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import equipment from './Blender/Generated/Equipment.glb?url'
import enduro from './Blender/Generated/Enduro.glb?url'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const halfPi = Math.PI / 2
const enamel = 0x00a7aa, orange = 0xff6c16
const charcoal = 0x25252b, rubber = 0x17171c, guard = 0x39373e, black = 0x0c0b0f
const steel = 0xa8a5a4, copper = 0xd87730, blue = 0x1e82ee
const vector = xyz => new T.Vector3(...xyz)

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
  function tube(color, radius, points, segments=16, sides=10) {
    const path = new T.CatmullRomCurve3(points.map(vector))
    add(new T.TubeGeometry(path,segments,radius,sides),color)
  }
  function block(color, center, dimensions, r=.004, rotation) {
    const geo = r ? new RoundedBoxGeometry(...dimensions,1,r) : new T.BoxGeometry(...dimensions)
    add(geo,color,center,rotation)
  }
  function puck(color, center, radius, length, axis='z', sides=20) {
    const angle = axis==='x' ? [0,0,halfPi] : axis==='z' ? [halfPi,0,0] : null
    add(new T.CylinderGeometry(radius,radius,length,sides),color,center,angle)
  }
  function oval(color, center, dimensions, rotation) {
    add(new T.SphereGeometry(1,16,10).scale(...dimensions),color,center,rotation)
  }
  function bolt(x,y,z,r) {
    puck(black,[x,y,z],r*1.25,.005)
    puck(steel,[x,y,z+.003],r,.005)
    puck(black,[x,y,z+.006],r*.63,.002,'z',6)
  }
  function finish() {
    const geometry = mergeGeometries(pieces)
    parent.add(new T.Mesh(geometry,material))
    pieces.length = 0
  }
  return {add,block,tube,puck,oval,bolt,finish}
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
  const assembly=batch(bar,anodized)
  const bike=batch(frame,anodized)
  const hands=[]
  // The Blender asset is metric. The overlay uses two units per metre.
  function mount(name,parent,material){
    const part=rig.getObjectByName(name)
    if(!part?.geometry?.attributes.color) throw Error('Missing Enduro part or paint: '+name)
    if(material===glove || material===sleeveFabric){
      const frequency=material===glove?8:44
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
    const palm=mount('Palm'+suffix,bar,glove)
    const finger=mount('Index'+suffix,bar,glove)
    const grip=['Middle','RingDigit','Little'].map(name=>mount(name+suffix,bar,glove))
    const levers=Array.from({length:4},(_,level)=>{
      const lever=mount('Lever'+suffix+level,bar,anodized)
      lever.position.set(side*.419,-.012,-.042)
      return lever
    })
    const wrist=group(bar,side*.688,.025,.078)
    const sleeve=mount('Sleeve'+suffix,wrist,sleeveFabric)
    sleeve.position.set(0,0,0)
    mount('Cable'+suffix,bar,anodized)
    hands.push({side,wrist,grip,finger,restZ:finger.position.z,levers,palm})
    bike.tube(0x163d4a,.011,[[side*.065,-.265,.095],[side*.03,-.24,.117],[0,-.22,.116]],6)
  }
  assembly.puck(black,[0,-.08,.068],.047,.02)
  assembly.puck(orange,[0,-.08,.08],.039,.011)
  assembly.bolt(0,-.08,.09,.018)
  bike.tube(enamel,.079,[[0,-.72,.36],[0,-.29,.094],[0,-.184,.016],[0,-.092,-.024]])
  bike.puck(black,[0,-.12,0],.076,.052,'y')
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
    horn.scale.multiplyScalar(level<2?.048:.076)
    horn.position.set(-.313,.072,.012)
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
  assembly.finish()
  bike.finish()
  // Map the independently projected bike back into the road's sun camera.
  // Sharing one shadow map lets real awnings, branches and balconies shade
  // individual gloves and cables without a second pass over the town.
  const shadeMap={value:null}, toShadow={value:new T.Matrix4()}
  const bikeToWorld=new T.Matrix4(), orientation=new T.Euler()
  for(const material of [glove,anodized,sleeveFabric,fabric]){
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
  const uniforms={road:{value:target.texture},amount:{value:0},bend:{value:0}}
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
    uniform sampler2D road;
    uniform float amount,bend;
    void main(){
      // Modest barrel distortion. Keep all four corners inside the source.
      vec2 p=st-.5;
      float radius=dot(p*p,vec2(2.8,1.2));
      vec2 uv=.5+p*(.904+.096*radius);
      vec2 r=uv-vec2(.5-bend,.65);
      float shutter=smoothstep(.12,.46,uv.y)*smoothstep(.13,.56,length(r))*amount;
      vec3 c=texture2D(road,uv).rgb;
      if(shutter>.0001){
        vec2 delta=r*shutter;
        c*=.4;
        for(int i=1;i<=4;i++)c+=texture2D(road,uv-delta*(float(i)*.25)).rgb*.15;
      }
      float luminance=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(luminance),c,.90);
      c*=mix(vec3(.93,.98,1.07),vec3(1.045,1.02,.99),smoothstep(.02,.58,luminance));
      gl_FragColor=vec4(c*(1.055-.205*radius*radius),1.);
      #include <colorspace_fragment>
    }`
  })))

  renderer.autoClear=false
  return (world,view,ride,dt,blur,preview=false) => {
    if(preview){
      renderer.clear()
      renderer.render(world,view)
      return
    }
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
      wheel.scale.x=1+.024*levels.tyres
      for(const [obj,key] of accents){
        obj.material.color.setHex(trim[levels[key]])
        obj.visible=levels[key]>0
        if(key==='brakes')obj.scale.x=1+.12*levels[key]
      }
    }
    const {v,d,steering,lean,slip,brake,lift,duck,compression,skid,shake}=ride
    // Helmet mount in the bike's coordinate system. The camera sits above
    // and behind the stem. Look down the real fork, including its full rake.
    const {brace,speedView,posture,impact,dive}=ride
    const airborne=ride.grounded?0:Math.min(1,ride.y*1.35)
    const cadence=Math.sin(ride.crank)*ride.effort
    const push=Math.sin(2*ride.crank-.45)*ride.effort
    const bank=Math.abs(lean)
    const chatter=ride.roadFeel*.78+shake*.43+ride.rumble*.004
    const width=T.MathUtils.clamp(view.aspect,1.64,2.15)
    const fov=T.MathUtils.radToDeg(2*Math.atan((1.126+.037*speedView)/width))
    if(camera.aspect!==view.aspect || Math.abs(camera.fov-fov)>.001){
      camera.aspect=view.aspect
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    const h=1.245-.104*posture-.14*duck-.091*brace-.12*impact
    const reach=.483-.077*posture+.052*brace+.15*airborne+.046*bank+.01*push
    // The hands drop to the edge on straights, then come back into
    // view as the rider looks down into a flight or pulls up at a lip.
    const base=Math.atan2(h,reach)-Math.atan(.878*Math.tan(camera.fov*Math.PI/360))
    camera.position.set(.31*lean-.11*slip-.018*cadence,h,reach)
    camera.rotation.set(-base-.147*bank-.058*brace-.175*airborne-.062*duck
      -.17*lift-.15*impact-.095*ride.descent+.025*speedView,
      -ride.gaze,.055*lean,'YXZ')
    frame.position.set(0,chatter-.26*compression+.009*push,0)
    frame.rotation.set(.085*lift-.65*dive+.047*airborne,-slip*.34,-.31*lean+.019*cadence+.095*airborne*steering,'YXZ')
    // The headset axis runs up and back through the two fork crowns.
    const lock=.375*Math.tanh((-ride.bar-.009*cadence-.012*steering+.16*slip)/.363)
    bar.rotation.set(chatter*.52,lock,lock*.47+chatter*.23,'YXZ')
    const travel=ride.front.compression*1.7-chatter*.62
    fork.position.set(0,travel,travel*.49)
    wheel.rotation.x=-ride.front.rotation
    for (const {side,levers,wrist,grip,finger,restZ,palm} of hands) {
      const squeeze=Math.max(brake,side>0 ? skid : 0)
      levers[levels.brakes].rotation.y=-side*.205*squeeze
      const weight=side*lean*.42+brace*.52+impact*.46
      palm.rotation.x=-.056*weight
      palm.rotation.z=side*.034*weight
      // As the knuckle curls, keep the fingertip hooked around the blade.
      finger.position.z=restZ+.018*squeeze
      finger.rotation.x=-.127*squeeze
      finger.rotation.y=-side*.108*squeeze
      // Three fingers brace around the grip while the index draws the lever.
      const load=side*lean*.5+side*cadence*.32+compression*2
      grip.forEach((joint,i)=>{
        joint.rotation.x=-(.065*squeeze+.034*load+.026*airborne)*(1-i*.18)
        joint.rotation.z=side*(i-1)*.018*squeeze
      })
      wrist.rotation.set(.33*compression+.09*duck+.055*squeeze,side*.025*lift+.26*steering-.11*slip,
                         side*.08*airborne+.09*lean+cadence*.025+side*.08*brace)
    }
    showSpeed(v,levels.gears)
    // Resolve both layers through one lens. Phones can bypass the full
    // screen target to keep memory and bandwidth down with blur disabled.
    const lens=!mobile || blur
    if(lens){
      target.setSize(renderer.domElement.width,renderer.domElement.height)
      renderer.setRenderTarget(target)
    }
    renderer.clear()
    renderer.render(world,view)
    lightBike(ride)
    renderer.clearDepth()
    renderer.render(scene,camera)
    if(lens){
      uniforms.amount.value=blur ? T.MathUtils.smoothstep(v,6,16)*.023 : 0
      uniforms.bend.value=lean*.17
      renderer.setRenderTarget(null)
      renderer.render(screen,ortho)
    }
  }
}
