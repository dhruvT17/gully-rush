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

function glove(bar, side, fabric) {
  const hand = group(bar,side*.68,.035,.045)
  hand.scale.set(.96,.93,.96)
  const mitt = batch(hand,fabric)
  const wrist = group(hand,side*.028,-.011,.065)
  const sleeve = batch(wrist,fabric)
  const finger = group(hand,-side*.075,.052,.004)
  const index = batch(finger,fabric)
  // Palm, thumb web and padded back. The index stays over the brake.
  mitt.oval(rubber,[0,.013,.017],[.118,.102,.089],[0,0,-side*.26])
  mitt.oval(charcoal,[side*.008,.033,.047],[.106,.077,.072],[0,0,-side*.28])
  mitt.oval(rubber,[-side*.071,-.043,.009],[.053,.051,.083],[.48,0,-side*.44])
  mitt.tube(charcoal,.027,[[-side*.056,-.024,.052],[-side*.089,-.05,.013],[-side*.1,-.054,-.04],[-side*.08,-.031,-.071]])
  for (let i=0;i<4;i++) {
    const digit = i ? mitt : index
    const x = i ? side*(-.076+i*.045) : 0
    const h = i ? .092-.009*Math.abs(i-1) : .034
    const z = i ? 0 : -.004
    const end = i ? -.058 : -.141
    digit.tube(rubber,.023,[[x,h-.053,.065],[x,h,.019],[x,h-.018,z-.064],
                             [x,h-.062,z-.104],[x,end,z-.082],[x,end-.004,z-.05]],15)
    for(const t of [-1,1]) digit.block(guard,[x,h-.01+t*.004,-.045+t*.01],[.042,.008,.005],0,[.24,0,0])
    digit.block(guard,[x,h-.005,.026],[.039,.029,.058],.011,[-.36,0,-side*.05])
    digit.block(charcoal,[x,h+.007,.031],[.032,.009,.044],.004,[-.36,0,-side*.05])
  }
  mitt.tube(guard,.003,[[-side*.079,.071,.074],[-side*.036,.082,.092],[side*.042,.057,.103],[side*.076,.034,.099]])
  mitt.block(black,[side*.002,.029,.115],[.108,.042,.013],.006,[0,0,-side*.35])
  mitt.block(orange,[side*.002,.029,.123],[.089,.027,.006],.002,[0,0,-side*.35])
  for (let i=-2;i<=2;i++) {
    mitt.block(copper,[side*.015*i,.029-.0055*i,.127],[.002,.018,.002],0,[0,0,-side*.35])
  }
  sleeve.add(sleeveMesh(side,[[0,.081],[.039,.088],[.05,.09],[.057,.084],[.088,.091]]),rubber)
  sleeve.add(sleeveMesh(side,[[.04,.087],[.05,.092],[.06,.092],[.066,.087]]),guard)
  sleeve.add(sleeveMesh(side,[[.059,.075],[.12,.087],[.16,.098]]),0x955035)
  sleeve.add(sleeveMesh(side,[[.126,.089],[.141,.113],[.154,.118],[.16,.105],
    [.176,.127],[.194,.126],[.216,.11],[.24,.14],[.279,.144],
    [.30,.132],[.325,.15],[.41,.153],[.52,.18],[.79,.19]]),jersey)
  sleeve.add(sleeveMesh(side,[[.134,.109],[.141,.118],[.146,.118],[.15,.113]]),orange)
  mitt.finish()
  sleeve.finish()
  index.finish()
  return {wrist, finger, side}
}

function controls(bar, assembly, side, anodized) {
  const x = value => side*value
  assembly.tube(charcoal,.028,[[0,0,0],[x(.147),0,0],[x(.275),.035,0],[x(.50),.035,.009],[x(.78),.035,.026]],30,20)
  assembly.tube(charcoal,.037,[[0,0,0],[x(.092),0,0],[x(.147),.005,0],[x(.204),.018,0]],12,20)
  for (const [offset,radius,length,color] of [
    [.632,.044,.245,rubber],[.522,.048,.028,black],[.519,.0485,.018,orange],
    [.499,.042,.007,copper],[.456,.043,.019,guard],[.439,.041,.012,black],
    [.408,.04,.022,guard],[.388,.036,.008,black],[.772,.047,.022,orange]
  ]) {
    assembly.puck(color,[x(offset),.035,.013],radius,length,'x')
  }
  for (let i=0;i<9;i++) {
    assembly.puck(charcoal,[x(.539+i*.005),.035,.013],.045,.002,'x',16)
  }
  assembly.block(rubber,[x(.433),-.009,-.011],[.139,.047,.072],.011)
  assembly.block(guard,[x(.422),.079,-.013],[.087,.026,.069],.007,[0,0,side*.1])
  assembly.bolt(x(.41),.076,.023,.008)
  assembly.bolt(x(.408),.006,.052,.009)
  assembly.bolt(x(.453),.004,.051,.008)
  assembly.bolt(x(.519),.013,.058,.005)
  assembly.puck(black,[x(.364),-.011,-.013],.017,.052,'x',8)
  assembly.puck(steel,[x(.351),-.011,-.013],.014,.01,'x',8)
  assembly.tube(rubber,.005,[[x(.339),-.009,-.013],[x(.245),.076,-.084],
    [x(.145),.135,-.14],[-x(.031),.147,-.19],[-x(.104),.023,-.22],[-x(.121),-.38,-.21]],32)
  assembly.tube(black,.004,[[x(.396),.087,-.032],[x(.215),.164,-.088],
    [x(.069),.146,-.155],[-x(.13),-.016,-.22],[-x(.18),-.31,-.24]],30)
  const pivot = group(bar,x(.419),-.012,-.042)
  const lever = batch(pivot,anodized)
  lever.tube(guard,.012,[[0,0,0],[x(.04),-.035,.003],[x(.117),-.049,.012],
    [x(.155),-.047,.014],[x(.18),-.031,.01]])
  lever.oval(rubber,[x(.181),-.03,.01],[.016,.014,.014])
  lever.finish()
  return pivot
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

function frontWheel(fork, material) {
  const wheel = group(fork,0,-.406,-.69)
  wheel.scale.set(1.17,1,1)
  const parts=batch(wheel,material)
  parts.add(new T.TorusGeometry(.625,.049,12,64),rubber,null,[0,halfPi,0])
  parts.add(new T.TorusGeometry(.57,.015,8,48),guard,null,[0,halfPi,0])
  for(const side of [-1,1]){
    parts.add(new T.TorusGeometry(.616,.004,5,64),copper,[side*.048,0,0],[0,halfPi,0])
  }
  for (let i=0;i<64;i++) {
    const angle = i*tau/64
    const y=Math.cos(angle), z=Math.sin(angle)
    parts.block(charcoal,[i%2?.009:-.009,.675*y,.675*z],[.046,.014,.033],0,[angle,0,0])
    for (const side of [-1,1]) {
      parts.block(guard,[side*.038,.66*y,.66*z],[.018,.012,.031],0,[angle,0,0])
    }
  }
  for (let i=0;i<24;i++) {
    const angle=i*tau/24
    parts.block(guard,[0,.28*Math.cos(angle),.28*Math.sin(angle)],[.003,.56,.003],0,[angle,0,0])
  }
  parts.finish()
  return wheel
}

export function cockpit(renderer) {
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
  const wheel=frontWheel(fork,fabric)
  for (const s of [-1,1]) {
    const lever=controls(bar,assembly,s,anodized)
    hands.push({...glove(bar,s,fabric),lever})
    const x=s*.148
    assembly.puck(copper,[x,-.354,-.14],.035,.32,'y')
    assembly.puck(black,[x,-.205,-.142],.054,.078,'y')
    assembly.oval(guard,[x,-.18,-.119],[.052,.036,.042])
    assembly.oval(black,[x,-.17,-.105],[.042,.029,.03])
    assembly.oval(blue,[x,-.167,-.097],[.034,.024,.03])
    assembly.bolt(x,-.165,-.066,.009)
    assembly.bolt(s*.049,-.01,.061,.009)
    assembly.bolt(s*.049,-.052,.066,.007)
    bike.tube(0x163d4a,.011,[[s*.065,-.265,.095],[s*.03,-.24,.117],[0,-.22,.116]],6)
  }
  assembly.block(rubber,[0,-.186,-.137],[.31,.06,.077],.019)
  assembly.block(charcoal,[0,-.038,.015],[.13,.14,.089],.019)
  assembly.puck(black,[0,-.08,.068],.047,.02)
  assembly.puck(orange,[0,-.08,.08],.039,.011)
  assembly.bolt(0,-.08,.09,.018)
  bike.tube(enamel,.079,[[0,-.72,.36],[0,-.29,.094],[0,-.184,.016],[0,-.092,-.024]])
  bike.puck(black,[0,-.12,0],.076,.052,'y')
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
  let effort=0
  renderer.autoClear=false
  return (world,view,ride,dt,blur) => {
    const {v,d,steering,lean,slip,brake,lift,duck,compression,skid,shake,pedal}=ride
    if (camera.aspect!==view.aspect || camera.fov===40) {
      camera.aspect=view.aspect
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(1/(1.86*Math.min(1.95,view.aspect))))
      camera.updateProjectionMatrix()
    }
    const width=Math.min(1.95,view.aspect)
    const airborne=ride.grounded ? 0 : Math.min(1,ride.y)
    effort=T.MathUtils.damp(effort,pedal,8,dt)
    const cadence=Math.sin(d*1.24)*effort
    const bob=.007*cadence+shake-.37*compression
    const slide=Math.sin(d*8)*skid*.005
    frame.position.set(.037*slip+slide,(-.615+.17*lift+.07*duck)/width+bob+.025*airborne,duck*.072)
    frame.rotation.set(.09*lift-.03*brake,-slip*.32,-.10*lean+.012*cadence)
    bar.rotation.set(.025*airborne,-.69*ride.bar-.065*steering+.22*slip,-.025*steering+slide)
    fork.position.y=compression*.58+lift*.052
    wheel.rotation.x=-d/.37
    for (const {side,lever,wrist,finger} of hands) {
      const squeeze=Math.max(brake,side>0 ? skid : 0)
      lever.rotation.z=side*.197*squeeze
      finger.rotation.x=-.24*squeeze
      wrist.rotation.set(.21*compression+.1*duck,side*.025*lift+.24*steering-.16*slip,
                         side*.08*airborne+.05*lean+cadence*.025)
    }
    showSpeed(v)
    const strength=blur ? T.MathUtils.smoothstep(v,9,16)*.019 : 0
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
