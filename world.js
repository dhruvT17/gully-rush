import {bakeLane} from './radiosity.js'
import {sunlight} from './sunlight.js'
import {surfaces} from './surfaces.js'
import {rise} from './route.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import kitURL from './Blender/Generated/Hillside.glb?url'
import plasterURL from './Blender/Generated/Limewash.png?url'
import sprayURL from './Blender/Generated/Spray.png?url'
import * as T from 'three'

// Shared Blender meshes and images stay resident across both route scenes.
const kit={}
const breeze={value:0}
export function animateTown(time){breeze.value=time}
function wind(material){
  material.onBeforeCompile=shader=>{
    if(material===kit.leaf){
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=diffuseColor.rgb*vec3(1.1,1.,.4)*(.18+rim*.38+float(!gl_FrontFacing)*.26);
        #include <opaque_fragment>`)
    }
    shader.uniforms.breeze=breeze
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vec3 anchor=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(breeze*1.7+anchor.x*.46+anchor.z*.74);
      transformed.x+=.024*gust*uv.y;
      transformed.z+=.016*sin(breeze*2.8+anchor.y+gust)*uv.y;`)
  }
}
export async function loadTown(){
  const textures=new T.TextureLoader()
  const [asset,wall,spray]=await Promise.all([new GLTFLoader().loadAsync(kitURL),
    textures.loadAsync(plasterURL),textures.loadAsync(sprayURL)])
  for(const name of ['TrailingIvy','Masonry0','Masonry1','Masonry2','Channel','Awning','ProduceTray','Fruit','Coping','Drain','Door0','Door1','StreetLamp','Pennant','House','Bay0','Bay1','OakBark','CedarBark','OakLeaves','CedarLeaves']){
    const geo=asset.scene.getObjectByName(name)?.geometry
    if(!geo?.attributes.uv || !geo.attributes.color)throw Error('Missing hillside mesh: '+name)
    kit[name]=geo
  }
  for(const map of [wall,spray]){
    map.flipY=false
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
  }
  kit.wall=new T.MeshStandardMaterial({...surfaces.stucco,roughness:.95})
  // Offset each facade's scanned plaster and stain the sill and eaves.
  kit.wall.onBeforeCompile=shader=>{
    shader.vertexShader='varying float wallLight;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec2 offset=fract(instanceMatrix[3].xz*.137);
      vec2 tile=uv*vec2(1.25,1.6)+offset;
      vMapUv=vNormalMapUv=vRoughnessMapUv=vAoMapUv=tile;
      wallLight=.58+.42*smoothstep(0.,.15,min(uv.y,1.-uv.y));`)
    shader.fragmentShader='varying float wallLight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 patina=texture2D(map,vMapUv*.31+vec2(.2,.7)).rgb;
      float grime=1.-smoothstep(.0,.37,wallLight-.58);
      diffuseColor.rgb*=wallLight*mix(vec3(1.),patina*vec3(.91,.84,.71),.24+.64*grime);`)
  }
  kit.ivy=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  kit.joinery=new T.MeshStandardMaterial({vertexColors:true,roughness:.64})
  kit.masonry=new T.MeshStandardMaterial({map:wall,bumpMap:wall,bumpScale:.012,vertexColors:true,roughness:.93,side:T.DoubleSide})
  kit.door=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,...surfaces.wood})
  kit.cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide})
  kit.leaf=new T.MeshLambertMaterial({map:spray,alphaTest:.38,side:T.DoubleSide,alphaToCoverage:true})
  wind(kit.leaf)
  wind(kit.cloth)
}

// Textures live on the reusable primitives. Trim, framing and fruit share a
// single material and get their colour from the instance buffer.
function finishes(random) {
  const matte = new T.MeshStandardMaterial({roughness: .88, flatShading: true})
  if (typeof document === 'undefined') return {matte, lime: matte, timber: matte, stone: matte}
  function limewash() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 384
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#faf7f1'
    ctx.fillRect(0, 0, 384, 384)
    for (let i=0; i<9000; i++) {
      ctx.fillStyle = random() > .52 ? '#32150210' : '#fffdf322'
      ctx.fillRect(random()*384, random()*384, 1+random()*4, 1+random()*4)
    }
    for (let i=0; i<100; i++) {
      const n = random() ** 4
      ctx.fillStyle = '#62361f0b'
      ctx.fillRect(random()*384, 370 - 340*n, 5 + random()*28, 14 + random()*52)
    }
    const wash=ctx.createLinearGradient(0,0,0,384)
    wash.addColorStop(0,'#4b352630')
    wash.addColorStop(.18,'#fffadd00')
    wash.addColorStop(.72,'#fffadd00')
    wash.addColorStop(1,'#563b2766')
    ctx.fillStyle=wash
    ctx.fillRect(0,0,384,384)
    for(let i=0;i<31;i++){
      const x=(i*121)%384
      const run=18+24*(1+Math.sin(i*17))
      const streak=ctx.createLinearGradient(0,0,0,run)
      streak.addColorStop(0,'#73553f28')
      streak.addColorStop(1,'#73553f00')
      ctx.fillStyle=streak
      ctx.fillRect(x,0,1+i%5,run)
    }
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.008,roughness:.94})
  }
  return {matte, lime: limewash(), timber:new T.MeshStandardMaterial({...surfaces.wood}), stone:new T.MeshStandardMaterial({...surfaces.stone})}
}

export function buildTown(world, route,mobile=false) {
  let seed = 9309
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const {matte,lime,timber,stone} = finishes(random)
  const box = new T.BoxGeometry()
  const crown = new T.IcosahedronGeometry(.5,1)

  const vessel = new T.CylinderGeometry(.5,.34,1,18)
  const batches = new Map()
  const up = new T.Vector3(0,1,0)
  const transform = new T.Object3D()
  const axis = new T.Quaternion()
  const direction = new T.Vector3()
  const color = new T.Color()
  const cream = 0xffedcd, walnut = 0x693522, oak = 0xa8562e, brass = 0xf5ac35
  const glass = 0x1c363c, red = 0xc64224, lapis = 0x1c6971
  const cloth = [0x286395, 0xf4c33e, 0xcf3923, 0x268356, 0xffedd0]
  const temple = route.id==='temple'
  const walls = temple
    ? [0xffe8c0,0xf2cc91,0xc97d55,0xfff1da,0xe79b55,0xffe5ba]
    : [0xffebc7,0xf4b54b,0x9cccb9,0xe98562,0xf9d99b,0xffefdd,0x80bcc5]
  const glazing=new T.MeshStandardMaterial({roughness:.19,metalness:.16,envMapIntensity:1.55})
  const roof = [0x9b4832,0x456472,0x854032,0x796d62]
  const parcel = 6.4
  const parcels=[]
  let receiver=null
  let section = 0

  function store(shape, paint, finish) {
    const key = section + '/' + shape.id + '/' + finish.id
    if (!batches.has(key)) batches.set(key,{shape,finish,section,instances:[]})
    transform.updateMatrix()
    batches.get(key).instances.push([transform.matrix.clone(),paint,receiver])
  }
  function form(shape, pos, w, h, length, paint, finish=matte, rx=0, rz=0) {
    transform.position.copy(pos)
    transform.scale.set(w,h,length)
    transform.rotation.set(rx,0,rz)
    transform.quaternion.premultiply(axis.setFromAxisAngle(up,-pos.yaw))
    store(shape,paint,paint===glass && finish===matte ? glazing : finish)
  }
  function beam(from,to,diameter,paint) {
    direction.subVectors(to,from)
    transform.position.lerpVectors(from,to,.5)
    transform.scale.set(diameter,direction.length(),diameter)
    transform.quaternion.setFromUnitVectors(up,direction.normalize())
    store(box,paint,matte)
  }
  function coordinate(origin,side,out,height,along) {
    const {x,y,z,yaw} = origin
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    return {x:x+cos*side*out+sin*along, y:y+height, z:z+sin*side*out-cos*along, yaw}
  }
  function planter(pos,hue) {
    const point=(x,y,z)=>coordinate(pos,1,x,y,z)
    form(vessel,point(0,.17,0),.36,.34,.36,0xb85931)
    form(vessel,point(0,.32,0),.42,.08,.42,0xe7975c)
    form(kit.OakLeaves,point(0,.21,0),.152,.101,.152,0xe4ffb9,kit.leaf)
    for (let k=0;k<6;k++) {
      const x=Math.cos(k*2.4)*.14, z=Math.sin(k*2.4)*.14

      form(crown,point(x,.54+random()*.18,z),.088,.081,.088,hue)
    }
  }
  function building(d,side,id) {
    const road = route.at(d)
    const face = road.width/2 + 1.23
    const origin = route.at(d,side*face)
    // The uphill shop threshold sits over its stepped retaining wall.
    origin.y = route.at(d-1.55).y+.16
    const inset = Math.max(0,...[-2,0,2].map(dx=>side*route.at(d+dx).curve))
    const span = 5.97*(1-inset*(face+1.55))
    const half = span*.5
    const depth = 3.85
    const shop = span>4.7 && (route.id==='temple' ? id%5===0 : id%3!==1)
    const upper = id%6!==4 && id%9!==2
    const tall = upper && id%5===0
    const height = (upper ? 5.84 : 3.23) + .17*(id%3) + (tall ? 2.35 : 0)
    const trim = temple ? [0x942f1d,walnut,0x673029][id%3] : [lapis,walnut,0x256b63,0x743426][id%4]
    const plaster = walls[id%walls.length]
    parcels.at(-1).push({height,paint:plaster,opacity:1})
    const paint = roof[(id+1)%roof.length]
    const pt = (out,y,z)=>coordinate(origin,side,out,y,z)
    const part = (out,y,z,w,h,l,c,finish=matte,angle=0)=>
      form(box,pt(out,y,z),w,h,l,c,finish,0,side*angle)
    part(1.66,-2.75,0,4.76,5.5,span+.025,0xc2a37d,stone)
    part(1.65,-.10,0,4.91,.21,span+.08,0xe6c298,lime)
    form(kit.House,pt(depth/2,height/2,0),depth,height,span,plaster,kit.wall)
    // Deep cornice, exposed rafter ends and metal flashing.
    part(-.24,height-.09,0,.58,.115,span+.26,walnut,timber)
    part(-.48,height-.04,0,.13,.065,span+.34,0x596264)
    for(let along=-half+.23;along<half;along+=.52)
      part(-.23,height-.22,along,.54,.15,.095,oak,timber)
    if(id%3===1){
      part(-.13,2.78,0,.32,.095,span+.08,walnut,timber)
      for(let j=0;j<3;j++)ivy(pt(-.29,2.78,half-.66-j*.61),side,.72,.47+.22*j)
    }
    // Drainpipe, brackets and a rain shoe beside the corner post.
    if(span>3.8){
      const z=half-.24
      const pipe=0x625e53
      form(vessel,pt(-.174,height*.5,z),.111,height-.22,.111,pipe)
      for(let y=.48;y<height;y+=1.52)part(-.128,y,z,.23,.054,.154,0x403c35)
      beam(pt(-.174,.19,z),pt(-.38,.045,z),.095,pipe)
    }
    part(depth/2,.24,0,depth+.02,.48,span+.04,red,lime)
    const band = temple ? 0x9d3522 : trim
    part(depth/2,.51,0,depth+.035,.052,span+.058,cream)
    part(depth/2,height-.32,0,depth+.032,.28,span+.06,band)
    part(depth/2,height-.18,0,depth+.065,.054,span+.094,brass)
    if (tall) {
      part(depth/2,5.78,0,depth+.16,.19,span+.17,walnut,timber)
      for (const z of [-span*.24,span*.24]) window(6.91,z,1.18)
      for (const end of [-1,1]) part(1.9,6.91,end*(half+.02),1.15,1.32,.08,trim,timber)
    }
    for (const end of [-1,1]) {
      part(-.04,height/2,end*(half-.08),.16,height,.15,walnut,timber)
      // Side-wall window faces the arriving rider at the end of a row.
      const level = upper ? 4.24 : 1.63
      part(1.93,level,end*(half+.03),1.27,1.5,.1,trim,timber)
      part(1.93,level,end*(half+.10),1.04,1.23,.08,glass)
      part(1.93,level,end*(half+.15),.07,1.23,.04,oak)
      part(1.93,level+.25,end*(half+.15),1.15,.085,.04,oak)
      part(1.93,level-.79,end*(half+.12),1.48,.115,.26,walnut)
      if (upper) {
        // Deep reveal and paired shutters on exposed end walls.
        part(1.93,1.64,end*(half+.03),1.23,1.41,.095,trim,timber)
        part(1.93,1.64,end*(half+.10),1.01,1.21,.08,glass)
        part(1.93,1.64,end*(half+.15),.065,1.22,.04,oak)
        part(1.93,1.87,end*(half+.15),1.08,.06,.04,oak)
        part(1.93,.88,end*(half+.1),1.42,.1,.32,oak)
        for(const x of [1.12,2.74]) part(x,1.64,end*(half+.08),.35,1.33,.10,trim,timber)
      }
    }
    function window(level,z,size) {
      const pos=pt(-.045,level,z)
      pos.yaw+=side*Math.PI/2
      const scale=Math.min(size,span*.18)
      form(kit['Bay'+(id%2)],pos,scale,1,1,id%4===0?0xffe9c7:0xffffff,kit.joinery)
      if(level>3 && id%3===0){
        part(-.31,level-.64,z,.24,.21,size*.76,red)
        form(kit.OakLeaves,pt(-.32,level-.79,z),.18,.094,.18,0xf4f8c4,kit.leaf)
      }
    }
    if (upper) {
      const windows=id%3===0?2:3
      for (let k=0;k<windows;k++) window(4.32,span*((k+.5)/windows-.5),Math.min(1.27,span*.235))
    }
    if (upper && id%4!==2) {
      part(-.39,2.94,0,.94,.19,span+.06,walnut,timber)
      part(-.82,3.83,0,.13,.12,span,oak)
      part(-.82,3.16,0,.09,.09,span,oak)
      for (const end of [-1,1]){
        part(-.81,4.29,end*(half-.11),.12,2.66,.14,walnut,timber)
        part(-.43,3.83,end*(half-.11),.81,.11,.15,oak)
        beam(pt(-.79,5.1,end*(half-.11)),pt(-.79,5.63,end*(half-.64)),.115,oak)
        beam(pt(-.75,2.86,end*(half-.25)),pt(-.06,2.27,end*(half-.25)),.105,walnut)
      }
      const panels=Math.round(span/.79)
      for(let i=0;i<panels;i++) {
        const a=-half+.13+i*(span-.26)/panels,b=a+(span-.26)/panels
        part(-.82,3.5,a,.08,.67,.07,walnut)
        beam(pt(-.82,3.16,a),pt(-.82,3.82,b),.046,oak)
        beam(pt(-.82,3.82,a),pt(-.82,3.16,b),.046,oak)
        form(crown,pt(-.875,3.48,(a+b)/2),.08,.155,.16,brass)
      }
      planter(pt(-.58,3.04,half-.53),0xe3205c)
      if (id%3===1) {
        part(-.925,3.41,-.38,.04,.96,.83,red)
        for (const y of [3.11,3.19,3.66])part(-.95,y,-.38,.028,.04,.84,cream)
      }
    } else if (upper) {
      part(-.25,3.3,0,.51,.19,span+.05,oak,timber)
      for(const z of [-span*.26,span*.26]) planter(pt(-.26,3.4,z),0xf53e73)
    }
    if (shop) {
      part(-.08,1.35,0,.19,2.53,span-.48,0x241e1b,timber)
      for(const z of [-half+.31,0,half-.31])part(-.22,1.42,z,.18,2.72,.13,walnut,timber)
      for(const z of [-span*.23,span*.23]){
        part(-.35,2.46,z,.026,.42,.026,0x28251d)
        form(vessel,pt(-.35,2.23,z),.24,.16,.24,0x875439)
        form(vessel,pt(-.35,2.11,z),.14,.13,.14,0xffda93)
      }
      part(-.24,1.74,0,.43,.095,span-.64,oak)
      part(-.34,.45,0,.68,.91,span-.53,trim,timber)
      part(-.36,.92,0,.79,.09,span-.38,0xd6925d)
      for(let k=-2;k<=2;k++){
        const z=k*(span-.96)/5
        part(-.69,.44,z,.063,.83,.084,walnut)
        if(id%7===2) {
          // Folded textile stacks and a woven hanging behind the counter.
          const dye=cloth[(k+2+id)%cloth.length]
          part(-.23,1.93,z,.1,.85,.78,dye)
          for(const h of [1.62,1.68,2.24]) part(-.295,h,z,.04,.026,.76,cream)
          for(let n=0;n<4;n++) part(-.39,1+n*.105,z,.44,.094,.76,cloth[(k+2+n)%cloth.length])
        } else if(id%3) {
          const tray=pt(-.36,.965,z)
          tray.yaw+=side*Math.PI/2
          form(kit.ProduceTray,tray,1,1,1,0xffffff,kit.joinery)
          form(kit.Fruit,tray,1,1,1,[0xda4a23,0xffab20,0x92a447][(k+2)%3],kit.joinery)
          // Keep the seeded building layout stable across asset revisions.
          for(let n=0;n<6;n++)random()
        } else {
          form(vessel,pt(-.39,1.16,z),.36,.39,.36,k%2?brass:0xae7450)
          form(vessel,pt(-.39,1.38,z),.38,.075,.38,walnut)
        }
        if(id%7!==2){
          const label=k%2===0?0x7e3424:0x214b52
          form(vessel,pt(-.25,1.94,z),.23,.33,.23,0xb79266,lime)
          form(vessel,pt(-.25,1.94,z),.234,.14,.234,label)
          form(vessel,pt(-.25,2.11,z),.25,.037,.25,walnut)
        }
      }
      const bands = 13
      for(let k=0;k<bands;k++){
        const z=(k-6)*span/bands
        const fabric = k%2 ? cream : [0xe99c16,red,lapis,0xb52c3e][id%4]
        const shade=pt(0,2.76,z)
        shade.yaw+=side*Math.PI/2
        form(kit.Awning,shade,span/bands+.003,1,1,fabric,kit.cloth)
      }
    } else {
      const door=pt(0,0,0)
      door.yaw+=side*Math.PI/2
      form(kit['Door'+id%2],door,1,1,1,0xffffff,kit.door)
      if (temple || id%3===1) {
        part(-.25,2.44,0,.57,.14,1.81,trim,timber)
        for(let j=-7;j<=7;j++) {
          const level=2.17+.19*(j/7)**2
          form(crown,pt(-.36,level,j*.099),.127,.133,.138,j%3?0xf3980b:0xffce23)
        }
        for(const z of [-.84,.84]) {
          part(-.19,2,z,.076,.44,.035,walnut)
          form(vessel,pt(-.19,1.74,z),.137,.16,.137,brass)
        }
      }
      for(const end of [-1,1]){
        window(1.61,end*span*.328,Math.min(.98,span*.224))
      }
      // Painted flower rosette in the lintel.
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4
        form(crown,pt(-.065,2.624+.113*Math.cos(a),.135*Math.sin(a)),.05,.14,.14,k%2?red:lapis)
      }
      form(crown,pt(-.105,2.624,0),.052,.126,.126,brass)
    }
    planter(pt(-.58,0,-half+.36),id%2?0xe23663:0xf3a214)
    // Terrace houses, twin sloping eaves and single-pitch tin roofs.
    if(id%5===2) {
      part(1.6,height+.02,0,4.95,.23,span+.35,0xd9be91)
      part(-.63,height+.38,0,.17,.59,span+.18,plaster,lime)
      part(-.63,height+.72,0,.22,.09,span+.23,trim)
      for(const end of [-1,1]) {
        part(1.65,height+.38,end*half,4.47,.59,.18,plaster,lime)
        part(1.65,height+.72,end*half,4.58,.09,.23,trim)
      }
    } else if (id%3===0 || temple) {
      for (const sign of [-1,1]) {
        const center=1.45+sign*1.23
        part(center,height+.36,0,2.69,.15,span+.47,paint,matte,-sign*.336)
        for(let k=-4;k<=4;k++) part(center,height+.445,k*span/8,2.7,.027,.055,0xc28d6b,matte,-sign*.336)
      }
      for(const end of [-1,1]) {
        for(let k=0;k<5;k++)part(1.45,height+.07+k*.14,end*half,4-.78*k,.15,.085,walnut)
      }
      part(1.45,height+.84,0,.2,.17,span+.58,paint)
      part(-1.02,height-.085,0,.12,.18,span+.49,walnut)
    } else {
      const pitch=.145
      part(1.5,height+.13,0,5.08,.16,span+.44,paint,matte,pitch)
      part(-1,height-.22,0,.11,.18,span+.52,walnut)
      for(let k=-5;k<=5;k++)part(1.5,height+.23,k*(span+.35)/10,5.07,.045,.042,0x9d816a,matte,pitch)
    }
    if(id%5===2){
      part(1.91,height+.45,0,1.56,.42,1.55,0x9b8474)
      form(vessel,pt(1.9,height+1.15,0),1.24,1.01,1.24,0x2d3438)
      form(vessel,pt(1.9,height+1.67,0),1.26,.09,1.26,0x172024)
    }
  }
  // One continuous UV field per course. The top follows the grade but
  // stone courses stay level, including through changes of slope.
  const wallPoints=[],wallUV=[],wallTint=[],wallFaces=[]
  const wallSurface=new T.MeshStandardMaterial({...surfaces.stone,side:T.DoubleSide,
    vertexColors:true,roughness:.91})
  function parapet(start,end,side,height,offset){
    const sectionPoints=[[0,-.55,.43],[0,.19,.63],[0,.36,.86],
      [0,height-.087,.92],[-.035,height-.076,.59],[-.035,height-.014,.96],
      [-.019,height,1.15],[.355,height,1.09],[.38,height-.019,.77],[.38,-.55,.54]]
    const count=Math.ceil((end-start)/.4)
    const stride=sectionPoints.length
    for(let i=0;i<=count;i++){
      const d=start+(end-start)*i/count
      const path=route.at(d)
      const origin=route.at(d,side*(path.width/2+offset))
      const base=wallPoints.length/3
      for(const [j,[out,y,shade]] of sectionPoints.entries()){
        const p=coordinate(origin,side,out,y,0)
        wallPoints.push(p.x,p.y,p.z)
        wallUV.push(d/2.85,(p.y+out)/2.48)
        const tint=shade*(.96+.061*Math.cos(.75*d)+.064*Math.sin(3*d))
        wallTint.push(tint,tint*.98,tint*.91)
        if(i && j){
          const k=base+j
          wallFaces.push(k-1-stride,k-1,k,k,k-stride,k-1-stride)
        }
      }
      if(i===0 || i===count){
        const cap=coordinate(origin,side,.177,height/2-.22,0)
        form(box,cap,.41,height+.44,.066,0xbab2a3,lime)
      }
    }
  }
  function ivy(origin,side,scale,drop){
    origin.yaw+=side*Math.PI/2
    form(kit.TrailingIvy,origin,scale,drop,1,0xffffff,kit.ivy)
  }
  function garden(d,side,id) {
    parcels.at(-1).push({height:6.4,paint:0x668342,opacity:.55})
    const road=route.at(d)
    const origin=route.at(d,side*(road.width/2+3.34))
    const pt=(x,y,z)=>coordinate(origin,side,x,y,z)
    form(box,pt(0,-3,0),5.38,5.86,5.52,0xae976d,stone)
    form(box,pt(0,-.09,0),5.44,.18,5.59,0x737b49,stone)
    function fence(a,y,x=.31){
      const p=route.at(d+a,side*(route.at(d+a).width/2+x))
      p.y+=y
      return p
    }
    const high=id%4===0
    const height=high?1.32:.57
    parapet(d-3.2,d+3.2,side,height,.151)
    if(!high){
      for(let j=0;j<=16;j++){
        const a=j*.4-3.2
        const post=j%4===0
        beam(fence(a,.56),fence(a,1.115),post?.057:.023,0x343b35)
        if(post)form(box,fence(a,1.129),.082,.054,.082,0x585342)
        if(j===16)break
        for(const y of [.67,1.087])beam(fence(a,y),fence(a+.4,y),y>1?.048:.025,0x3b4039)
      }
    }
    for(const a of [-2.25,.56,1.45])ivy(fence(a,height,.132),side,1.14+.32*Math.sin(id+a),high?1:.53)
    const species=id%2?'Cedar':'Oak'
    const pos=pt(-.49,0,0)
    pos.yaw+=id*2.4
    const h=1.06+.075*(id%5)
    form(kit[species+'Bark'],pos,1.44,h,1.44,0xffffff,kit.joinery)
    form(kit[species+'Leaves'],pos,1.44,h,1.44,id%2?0x779c83:0xe0d996,kit.leaf)
    for(let n=-1;n<=1;n++){
      const brush=pt(-2.06,-.21,n*1.53)
      brush.yaw+=n*1.8
      form(kit.OakLeaves,brush,.53,.32,.48,0xe8efa5,kit.leaf)
    }
  }
  function rooftopDistrict(){
    // Keep the track clear. Distant roof masses sit on stepped parcels,
    // while the ridge below the bike ends exactly at each launch.
    for(let d=-3;d<route.length+7;d+=.4){
      section=Math.floor(d/32)
      if(route.gap(d+.001))continue
      const road=route.at(d)
      const pt=(x,y)=>coordinate(road,1,x,y,0)
      form(box,pt(0,-4.1),road.width,8,.47,0xbd9067)
      for(const side of [-1,1]){
        const x=side*(road.width/2+.85)
        const length=.45*(1-road.curve*x)
        const pitch=-Math.atan(road.grade)
        form(box,pt(x,-.49),1.94,.125,length,roof[Math.floor((d+10)/17)%4],lime,pitch,-side*.408)
        form(box,pt(x,-.41),1.94,.039,.054,0xbd7250,matte,pitch,-side*.408)
        form(box,pt(side*(road.width/2+1.7),-.82),.107,.145,length,0x46433c,matte,pitch)
      }
    }
    for(let i=-1;i<route.length/6+1;i++){
      const d=i*6
      if(i>=0)parcels.push([-1,1].map(()=>({height:.35,paint:0x95604a,opacity:.25})))
      section=Math.floor(d/32)
      const path=route.at(d)
      for(const side of [-1,1]){
        receiver={d,face:side<0?1:2}
        const row=side===1?0:1
        const id=i+row+2+row*4
        for(let layer=0;layer<2;layer++){
          const offset=side*(6.5+6*layer+random())
          // Avoid crowding inside tight curves.
          if(path.curve*offset>.52)continue
          const pos=route.at(d,offset)
          const top=-(layer?6:2.4)+random()*(layer?6:3.4)
          const span=Math.max(3,5.76*(1-path.curve*offset))
          const pt=(x,y,z)=>coordinate(pos,side,x,top+y,z)
          const paint=walls[(id+layer)%walls.length]
          if(i>=0 && !layer)parcels[i][side<0?0:1]={height:Math.max(.35,top+1),paint,opacity:.58}
          form(kit.House,pt(0,-5,0),5.1,10,span,paint,kit.wall)
          form(box,pt(0,0,0),5.35,.23,span+.25,cream,kit.wall)
          for(const along of [-1,1]){
            form(box,pt(0,.22,along*.48*span),5.21,.45,.12,paint)
            form(box,pt(0,.47,along*.48*span),5.29,.063,.16,red)
            form(box,pt(0,-1.42,along*(span*.5+.05)),1.42,1.6,.11,walnut)
            form(box,pt(0,-1.42,along*(span*.5+.12)),1.22,1.42,.05,glass)
            form(box,pt(0,-1.42,along*(span*.5+.17)),.053,1.42,.05,oak)
          }
          if(!layer){
            // Inward-facing balcony and a shaded pair of shuttered windows.
            const trim=[lapis,walnut,red,0x345676][id%4]
            const run=span*.77
            form(box,pt(-2.79,-2.47,0),.82,.13,run,cream)
            for(const z of [-1,1]){
              const center=z*run*.235
              form(box,pt(-2.57,-1.39,center),.14,1.76,run*.4,trim)
              form(box,pt(-2.65,-1.39,center),.04,1.52,run*.32,glass)
              form(box,pt(-2.69,-1.39,center),.055,1.54,.057,cream)
              form(box,pt(-2.69,-1.07,center),.055,.052,run*.33,cream)
            }
            form(box,pt(-3.14,-1.61,0),.07,.07,run,trim)
            for(let k=0;k<=8;k++)form(box,pt(-3.14,-2,(k/8-.5)*run),.04,.78,.04,trim)
            form(box,pt(-2.83,-.36,0),.86,.07,run+.17,trim,matte,0,side*.23)
            // Stagger occupied terraces, water tanks and utility sheds.
            form(box,pt(-2.46,.25,0),.14,.38,span,paint)
            form(box,pt(-2.46,.46,0),.19,.065,span,cream)
            if(id%3===1){
              form(box,pt(.45,1.26,0),2.82,2.34,2.36,paint,kit.wall)
              form(box,pt(-.99,1.16,0),.12,2.08,1.12,trim)
              form(box,pt(.45,1.44,-1.21),1.48,1.12,.1,trim)
              form(box,pt(.45,1.44,-1.28),1.27,.92,.06,glass)
              form(box,pt(.45,1.44,-1.33),.065,.95,.05,cream)
              form(box,pt(.45,.87,-1.32),1.64,.09,.33,cream)
              form(box,pt(-1.08,1.1,.36),.09,.27,.056,cream)
              for(let k=0;k<5;k++)form(box,pt(-1.07,1.68+k*.09,0),.06,.04,.91,oak)
              form(box,pt(.45,2.52,0),3.48,.14,2.86,roof[id%4],matte,0,-side*.105)
              for(let k=-6;k<=6;k++)form(box,pt(.45,2.6,k*.22),3.48,.05,.048,cream,matte,0,-side*.105)
            }else if(id%3===2){
              for(const z of [-1,1])beam(pt(-1.65,.09,z*1.25),pt(-1.65,2.02,z*1.25),.046,walnut)
              beam(pt(-1.65,2,1.25),pt(-1.65,2,-1.25),.023,walnut)
              for(let k=0;k<4;k++){
                const h=.68+.17*((k+id)%3)
                form(box,pt(-1.65,2-h/2,k*.57-.86),.046,h,.51,[red,cream,lapis,0xffaf31][(id+k)%4],matte,0,.09)
              }
            }
            if(id%2)planter(pt(-2.04,.11,.32*span),0x699f35)
          }
          if(id%3===0){
            form(vessel,pt(0,.85,0),1.39,1.56,1.39,0x36454e)
            for(const y of [.43,1.05,1.64])form(vessel,pt(0,y,0),1.46,.072,1.46,0x253139)
          }else if(!layer){
            const mast=pt(.1,3.3,0)
            beam(pt(.1,0,0),mast,.058,0x3e4c52)
            for(let j=0;j<3;j++)beam(pt(.1,3.24-j*.27,-.72+j*.09),pt(.1,3.24-j*.27,.72-j*.09),.038,0x23333a)
          }
        }
      }
    }
    receiver=null
    for(const [lip,end] of route.gaps){
      section=Math.floor(lip/32)
      const mid=route.at((lip+end)/2)
      form(box,coordinate(mid,1,0,-8.15,0),16,.21,end-lip+.7,0x796754,stone)
      for(const s of [-1,1]){
        const post=coordinate(mid,s,2.3,-3.15,0)
        beam(coordinate(mid,s,2.3,-8.1,0),post,.089,walnut)
        beam(post,coordinate(mid,s,0,-3.57,0),.018,0x312920)
      }
    }
  }
  if(route.id==='rooftop') rooftopDistrict()
  else {
  for(let i=0;i<Math.ceil(route.length/parcel)+1;i++){
    const d=i*parcel
    parcels.push([])
    section=Math.floor(d/32)
    const edge=route.at(d)
    for(const side of [-1,1]){
      const id=i+(side===1?8:3)+(route.id==='temple'?2:0)
      const gardenPlot = (side*edge.curve < -.019 && i%3!==0) || id%11===0 || id%13===5
      receiver={d,face:side<0?1:2}
      if (gardenPlot) garden(d,side,id)
      else building(d,side,id)
      receiver=null
    }
  }
  // Independently sampled retaining stones follow steep flights and bends.
  for(let d=-3;d<route.length+7;d+=.8){
    section=Math.floor(d/32)
    const road=route.at(d)
    for (const side of [-1,1]) {
      const anchor=route.at(d,side*(road.width/2+.89))
      anchor.y-=2.75
      form(box,anchor,1.62,5.2,.99,0xb9a68c,stone)
    }
  }
  // A walled passage alongside selected stair flights. Keep the adjoining
  // lane open so the player can still read the landing and valley below.
  for(const [index,flight] of route.stairs.entries()){
    const side=index%2===0?-1:1
    const height=temple?1.92:1.15
    const oldWall=temple || index%3!==2
    if(oldWall)parapet(flight.start,flight.end,side,height,.101)
    for(let j=0;j<flight.count;j++){
      const d=flight.start+.4*j+.2
      section=Math.floor(d/32)
      const anchor=route.at(d,side*(route.at(d).width/2+.32))
      const point=(y)=>coordinate(anchor,side,0,y,0)
      if(oldWall){
        if((j+index)%6<2)ivy(coordinate(anchor,side,-.23,height,0),side,.87+.32*Math.sin(j),.62+.42*Math.cos(j))
      }else{
        form(box,point(height/2-.23),.47,height+.46,.408,0x766f68,matte)
        const facing=coordinate(anchor,side,-.238,-.012,0)
        facing.yaw+=side*Math.PI/2
        form(kit['Masonry'+(j+index)%3],facing,.405,height,1,j%3===1?0xe1dfd9:0xffffff,kit.masonry)
        const coping=point(height+.02)
        coping.yaw+=Math.PI/2
        form(kit.Coping, coping,.82,1,1.28,0xffffff,kit.joinery)
      }
      // A continuous grab rail follows the grade, outside the riding line.
      const rail=coordinate(anchor,side,-.232,1.02,0)
      const next=route.at(d+.4,side*(route.at(d+.4).width/2+.32))
      beam(rail,coordinate(next,side,-.232,1.02,0),.049,0x796958)
      if(j%4===0)beam(rail,coordinate(anchor,side,-.16,.93,0),.034,0x483a2e)
      if(j%7!==2){
        const channel=route.at(d,side*(route.at(d).width/2-.18))
        channel.y=route.at(flight.start).y-j*rise+.002
        channel.yaw+=Math.PI/2
        form(kit.Channel,channel,.396,1,.72,0xffffff,kit.joinery)
      }
      if(j%7===2){
        const drain=route.at(d,side*(route.at(d).width/2-.21))
        drain.y=route.at(flight.start).y-j*rise+.008
        form(kit.Drain,drain,.84,1,1,0xffffff,kit.joinery)
      }
      if(j%5===0) form(kit.OakLeaves,point(height-.12),.14,.078,.21,0xb5cf92,kit.leaf)
    }
  }
  for(let d=9;d<route.length-3;d+=24) {
    section=Math.floor(d/32)
    const middle=route.at(d)
    const span=middle.width/2+.27
    for(const side of [-1,1]) {
      const foot=route.at(d,side*span)
      foot.yaw+=side*Math.PI/2
      form(kit.StreetLamp,foot,1,1,1,0xffffff,kit.joinery)
    }
    const wire=x=>coordinate(middle,1,x,3.37+.72*(x/span)**2,0)
    for(let n=0;n<12;n++){
      const left=span*(n/6-1),right=left+span/6
      const center=(left+right)*.5
      beam(wire(left),wire(right),.018,0x342c29)
      const flag=wire(center)
      flag.y-=.196
      form(kit.Pennant,flag,span*.136,.39,.39,cloth[(n+section)%5],kit.cloth,.17*Math.sin(n),Math.atan(1.44*center/(span*span)))
    }
  }
  }
  if(wallFaces.length){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(wallPoints,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(wallUV,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(wallTint,3))
    geo.setIndex(wallFaces)
    geo.computeVertexNormals()
    const walls=new T.Mesh(geo,wallSurface)
    walls.castShadow=walls.receiveShadow=true
    world.add(walls)
  }
  // Keep placement records on the CPU. Populate instance buffers for
  // nearby parcels only, and release them once the rider has passed.
  const bounce=bakeLane(route,parcels,route.id==='rooftop'?6:parcel)
  world.userData.bounce=bounce
  const chunks=new Map()
  const fine=new Set([kit.TrailingIvy,kit.Fruit,kit.ProduceTray,kit.Drain,crown])
  for(const batch of batches.values()){
    const key=batch.section
    if(!chunks.has(key))chunks.set(key,[])
    chunks.get(key).push(batch)
  }
  // Write the depth of solid architecture before expensive lit surfaces.
  // Share geometry and instance buffers with the colour pass.
  const depth=new T.MeshBasicMaterial({colorWrite:false})
  const live=new Map()
  let last=-Infinity
  function populate(d){
    const current=Math.floor(d/32)
    if(current===last)return
    last=current
    for(const [key,group] of live){
      if(key>=current-1 && key<=current+4)continue
      world.remove(group)
      for(const mesh of group.children)mesh.dispose()
      live.delete(key)
    }
    for(let key=current-1;key<=current+4;key++){
      if(!chunks.has(key))continue
      if(!live.has(key)){
        const group=new T.Group()
        group.matrixAutoUpdate=false
        for(const {shape,finish,instances} of chunks.get(key)){
          if(finish.isMeshStandardMaterial) sunlight(finish,mobile)
          const mesh=new T.InstancedMesh(shape,finish,instances.length)
          instances.forEach(([matrix,paint,patch],i)=>{
            mesh.setMatrixAt(i,matrix)
            color.setHex(paint)
            if(patch)color.multiply(bounce(patch.d,patch.face))
            mesh.setColorAt(i,color)
          })
          mesh.castShadow=mesh.receiveShadow=true
          mesh.matrixAutoUpdate=false
          // Solid facades and retaining walls occlude the expensive leaf cards.
          mesh.renderOrder=finish===kit.leaf?12:shape===kit.House?-10:0
          mesh.computeBoundingSphere()
          // Long batches around switchbacks have loose spheres. Test the
          // tighter bounds of each parcel without rewriting GPU buffers.
          if(instances.length>=6){
            if(!shape.boundingBox)shape.computeBoundingBox()
            const bounds=new T.Box3()
            for(const [matrix] of instances)
              bounds.union(shape.boundingBox.clone().applyMatrix4(matrix))
            mesh.viewBounds=bounds.expandByScalar(.065)
          }
          group.add(mesh)
          if(shape===kit.House || (shape===box && finish!==kit.cloth)){
            const occluder=new T.InstancedMesh(shape,depth,0)
            occluder.instanceMatrix=mesh.instanceMatrix
            occluder.instanceColor=null
            occluder.morphTexture=null
            occluder.count=mesh.count
            occluder.boundingSphere=mesh.boundingSphere
            occluder.renderOrder=-100
            occluder.matrixAutoUpdate=false
            mesh.depthTwin=occluder
            group.add(occluder)
          }
        }
        live.set(key,group)
        world.add(group)
      }
      live.get(key).renderOrder=Math.max(0,key-current)
      for(const mesh of live.get(key).children){
        mesh.visible=mesh.active=key<=current+1 || !fine.has(mesh.geometry)
      }
    }
  }
  const frustum=new T.Frustum(), projection=new T.Matrix4()
  return function stream(d,camera,shadows){
    populate(d)
    if(!camera)return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const group of live.values())for(const mesh of group.children){
      if(mesh.viewBounds && mesh.instanceColor){
        mesh.visible=mesh.active && (shadows || frustum.intersectsBox(mesh.viewBounds))
        if(mesh.depthTwin)mesh.depthTwin.visible=mesh.visible
      }
    }
  }
}
