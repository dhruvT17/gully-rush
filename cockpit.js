import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import enduro from './Blender/Generated/Enduro.glb?url'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const halfPi = Math.PI / 2
const tau = 2 * Math.PI
const enamel = 0x00a7aa, orange = 0xff6c16, jersey = 0xe75416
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

// A forearm is a series of offset, slightly oval cross sections. Varying
// their radius gives the sleeve folds that catch light as the rider turns.
function sleeveMesh(side, rings) {
  const count = 24
  const positions=[], uv=[], triangles=[]
  for (let row=0;row<rings.length;row++) {
    const [t,radius] = rings[row]
    for (let i=0;i<=count;i++) {
      const a = tau*i/count
      const wrinkle = 1+.043*Math.sin(a*5+t*12)+.025*Math.sin(a*8-t*21)
      positions.push(
        side*t*.65+radius*wrinkle*Math.cos(a),
        -t*.62+radius*wrinkle*Math.sin(a)*.9,
        t+.18*radius*Math.sin(a*2+t*23)
      )
      uv.push(i/count,t*2)
      if (row && i) {
        const k=row*(count+1)+i
        triangles.push(k-count-2,k-count-1,k,k-count-2,k,k-1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  return geo
}

function sleeveRig(bar,side,fabric){
  const hand=group(bar,side*.68,.035,.045)
  const wrist=group(hand,side*.028,-.011,.065)
  const sleeve=batch(wrist,fabric)
  sleeve.add(sleeveMesh(side,[[0,.081],[.039,.088],[.05,.09],[.057,.084],[.088,.091]]),rubber)
  sleeve.add(sleeveMesh(side,[[.04,.087],[.05,.092],[.06,.092],[.066,.087]]),guard)
  sleeve.add(sleeveMesh(side,[[.059,.075],[.12,.087],[.16,.098]]),0x955035)
  sleeve.add(sleeveMesh(side,[[.126,.089],[.141,.113],[.154,.118],[.16,.105],
    [.176,.127],[.194,.126],[.216,.11],[.24,.14],[.279,.144],
    [.30,.132],[.325,.15],[.41,.153],[.52,.18],[.79,.19]]),jersey)
  sleeve.add(sleeveMesh(side,[[.134,.109],[.141,.118],[.146,.118],[.15,.113]]),orange)
  sleeve.finish()
  return wrist
}

function hoses(assembly, side) {
  const x = value => side*value
  assembly.tube(rubber,.005,[[x(.339),-.009,-.013],[x(.245),.076,-.084],
    [x(.145),.135,-.14],[-x(.031),.147,-.19],[-x(.104),.023,-.22],[-x(.121),-.38,-.21]],32)
  assembly.tube(black,.004,[[x(.396),.087,-.032],[x(.215),.164,-.088],
    [x(.069),.146,-.155],[-x(.13),-.016,-.22],[-x(.18),-.31,-.24]],30)
}

function computer(bar, assembly) {
  assembly.block(black,[0,.081,.023],[.123,.141,.068],.018)
  assembly.block(guard,[0,.082,.056],[.118,.134,.014],.007)
  assembly.block(black,[0,.082,.063],[.112,.129,.011],.005)
  const canvas = document.createElement('canvas')
  canvas.width=192
  canvas.height=216
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const lcd = new T.Mesh(new T.PlaneGeometry(.099,.111),new T.MeshBasicMaterial({map}))
  lcd.position.set(0,.082,.07)
  bar.add(lcd)
  let last = -1
  return speed => {
    const reading=Math.round(speed*3.6)
    if (reading===last) return
    last=reading
    const glass=ctx.createLinearGradient(0,0,192,216)
    glass.addColorStop(0,'#27455c')
    glass.addColorStop(.6,'#0b1828')
    glass.addColorStop(1,'#0d1623')
    ctx.fillStyle=glass
    ctx.fillRect(0,0,192,216)
    ctx.fillStyle='#edf9ff'
    ctx.font='italic 900 117px Arial'
    ctx.textAlign='center'
    ctx.fillText(reading,91,135)
    ctx.fillStyle='#82eee0'
    ctx.font='bold 25px Arial'
    ctx.fillText('KM/H',96,175)
    for (let n=0;n<12;n++) {
      ctx.fillStyle = n < reading/5 ? (n>8 ? '#ff8e32' : '#52f4da') : '#375367'
      ctx.fillRect(13+n*14,21,10,9)
    }
    map.needsUpdate=true
  }
}

export async function cockpit(renderer,levels) {
  const {scene:rig}=await new GLTFLoader().loadAsync(enduro)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40,1,.05,5)
  camera.position.z=1.86
  const light = new T.DirectionalLight(0xffe2bf,3)
  light.position.set(-3,5,2)
  const rim = new T.DirectionalLight(0xffebcf,3)
  rim.position.set(3,2,-2)
  scene.add(light,rim,new T.HemisphereLight(0xe9f5ff,0xc4a596,1.6))
  const anodized = new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.33})
  const fabric = new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
  const frame=group(scene)
  const bar=group(frame)
  const fork=group(bar)
  const assembly=batch(bar,anodized)
  const bike=batch(frame,anodized)
  const hands=[]
  // The Blender asset is metric. The overlay uses two units per metre.
  function mount(name,parent,material){
    const part=rig.getObjectByName(name)
    if(!part?.geometry?.attributes.color) throw Error('Missing Enduro part or paint: '+name)
    part.material=material
    part.scale.multiplyScalar(2)
    part.position.multiplyScalar(2)
    parent.add(part)
    return part
  }
  mount('Riser',bar,anodized)
  mount('Crown',bar,anodized)
  const wheel=group(fork)
  const stock=mount('StockTread',wheel,fabric)
  for(const part of [stock,mount('Wheel',wheel,anodized),mount('Casing',wheel,fabric)])part.position.set(0,0,0)
  const trim=[0xd8b074,0x43dab8,0xff9930,0xef5246]
  const profiles=[stock]
  for(let level=1;level<=3;level++){
    const root=group(wheel)
    const blocks=batch(root,fabric)
    const count=[36,34,40,28][level]
    for(let i=0;i<count;i++)for(const s of [-1,1]){
      const a=i*tau/count+s*.016,b=a+.074
      const tint=i%9===0?0x545759:0x343b40
      blocks.block(tint,[s*.018,.698*Math.cos(a),.698*Math.sin(a)],[.033,.014+.005*level,.053],0,[a,s*.15*level,0])
      blocks.block(i%8===0?trim[level]:0x242831,[s*.046,.68*Math.cos(b),.68*Math.sin(b)],[.022+.003*level,.023,.052],0,[b,-s*.14,0])
    }
    blocks.finish()
    profiles.push(root)
  }
  // Three unevenly spaced witness marks make rotation legible when the knobs alias.
  const marks=batch(wheel,fabric)
  for(const a of [0,.105,2.55,4.15])for(const s of [-1,1]){
    marks.block(a===0?orange:0xc5ae82,[.052*s,.685*Math.cos(a),.685*Math.sin(a)],[.013,.012,.046],0,[a,0,0])
  }
  marks.finish()
  // Shorten the projected vertical distance from the grips to the axle
  // for the independent rider camera, while keeping a round wheel.
  wheel.scale.set(.754,.83,.83)
  wheel.position.set(0,-.398,-.775)
  const lowers=mount('Lowers',fork,anodized)
  lowers.scale.y*=.302
  lowers.scale.z*=1.1
  for (const side of [-1,1]) {
    const suffix=side<0?'L':'R'
    mount('Palm'+suffix,bar,fabric)
    const finger=mount('Index'+suffix,bar,fabric)
    const grip=['Middle','RingDigit','Little'].map(name=>mount(name+suffix,bar,fabric))
    const lever=mount('Lever'+suffix,bar,anodized)
    const wrist=sleeveRig(bar,side,fabric)
    hands.push({side,wrist,grip,finger,lever})
    hoses(assembly,side)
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
    detail(bar,'bars',new T.CylinderGeometry(.048,.048,.014,20),side*.482,.035,.013,0,Math.PI/2)
    detail(bar,'brakes',new T.CylinderGeometry(.058,.058,.013,20),side*.143,-.154,-.095,-.42)
    detail(bar,'kit',new T.TorusGeometry(.088,.008,8,22),side*.717,.017,.139,.32,side*.34)
  }
  detail(bar,'horn',new T.SphereGeometry(.039,20,12),-.326,.075,.012)
  assembly.puck(black,[-.326,.044,.012],.043,.015,'y')
  assembly.puck(steel,[-.326,.113,.012],.007,.006,'y')
  detail(bar,'gears',new T.CylinderGeometry(.049,.049,.013,24),0,-.08,.071,Math.PI/2)
  let equipped=''
  const showSpeed=computer(bar,assembly)
  assembly.finish()
  bike.finish()
  const target=new T.WebGLRenderTarget(1,1,{samples:2})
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
      vec2 r=st-vec2(.5,.58);
      vec2 delta=(r+vec2(bend,0.))*smoothstep(.18,.61,length(r))*amount;
      vec3 c=texture2D(road,st).rgb*.4;
      for(int i=1;i<=4;i++) c+=texture2D(road,st-delta*(float(i)*.25)).rgb*.15;
      gl_FragColor=vec4(c,1.);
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
      profiles.forEach((obj,i)=>obj.visible=i===levels.tyres)
      wheel.scale.x=.754+.017*levels.tyres
      for(const [obj,key] of accents){
        obj.material.color.setHex(trim[levels[key]])
        obj.visible=key==='horn'||levels[key]>0
      }
    }
    const {v,d,steering,lean,slip,brake,lift,duck,compression,skid,shake,pedal}=ride
    if (camera.aspect!==view.aspect || camera.fov===40) {
      camera.aspect=view.aspect
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(1/(1.86*Math.min(1.95,view.aspect))))
      camera.updateProjectionMatrix()
    }
    const width=Math.min(1.95,view.aspect)
    const airborne=ride.grounded ? 0 : Math.min(1,ride.y)
    const cadence=Math.sin(ride.crank)*ride.effort
    const bob=.005*Math.sin(2*ride.crank)*ride.effort+.32*shake+.48*ride.roadFeel-.24*compression
    const slide=Math.sin(d*1.8)*skid*.002
    const dive=ride.dive
    const push=Math.sin(2*ride.crank-.45)*ride.effort
    frame.position.set(-.041*lean+.035*slip+slide+.012*cadence,(-.645+.14*lift+.05*duck)/width+bob+.025*airborne,duck*.072+.012*push+.026*brake)
    frame.rotation.set(.09*lift-.042*brake-.29*dive,-slip*.32+.009*cadence,-.134*lean+.016*cadence)
    bar.rotation.set(.025*airborne,-.72*ride.bar-.014*cadence-.042*steering+.22*slip,-.025*steering+slide)
    fork.position.y=ride.front.compression*.91+lift*.052+ride.roadFeel*.82
    wheel.rotation.x=-ride.front.rotation
    for (const {side,lever,wrist,grip,finger} of hands) {
      const squeeze=Math.max(brake,side>0 ? skid : 0)
      lever.rotation.z=side*.197*squeeze
      finger.rotation.x=-.165*squeeze
      // Three fingers brace around the grip while the index draws the lever.
      const load=side*lean*.5+side*cadence*.32+compression*2
      grip.forEach((joint,i)=>{
        joint.rotation.x=-(.065*squeeze+.034*load+.026*airborne)*(1-i*.18)
        joint.rotation.z=side*(i-1)*.018*squeeze
      })
      wrist.rotation.set(.33*compression+.09*duck+.055*squeeze,side*.025*lift+.19*steering-.11*slip,
                         side*.08*airborne+.05*lean+cadence*.025)
    }
    showSpeed(v)
    const strength=blur ? T.MathUtils.smoothstep(v,10,16)*.011 : 0
    if(strength){
      target.setSize(renderer.domElement.width,renderer.domElement.height)
      renderer.setRenderTarget(target)
    }
    renderer.clear()
    renderer.render(world,view)
    if(strength){
      uniforms.amount.value=strength
      uniforms.bend.value=lean*.27
      renderer.setRenderTarget(null)
      renderer.render(screen,ortho)
    }
    renderer.clearDepth()
    renderer.render(scene,camera)
  }
}
