import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {parts,prices} from './progress.js'

let wheelParts
export function registerEquipment(wheel,profiles,helmet){
  wheelParts={helmet,rim:wheel.getObjectByName('Casing'),hub:wheel.getObjectByName('Wheel'),profiles}
}
export const finishes=[0xc4cbd2,0x43dab8,0xff9930,0xef5246]
const ink=0x16222e, rubber=0x202328, silver=0xb0c1cc, brass=0xf2bd6b, tau=Math.PI*2
export const models={
 tyres:['Trail stock','Trail ridge','Rock claw','Monsoon grip'],
 gears:['Stock cassette','Range 10','Alpine 11','Summit 12'],
 brakes:['Steel rotor','Wave rotor','Twin vent','Race rotor'],
 bars:['Flat bar','Low rise','Trail sweep','Carbon riser'],
 kit:['Half shell','Trail shell','Visor guard','Full face'],
 horn:['Road bell','Brass bell','Air trumpet','Twin trumpet']
}
const metric={
 tyres:n=>'Grip rating '+(100+Math.round(n*.6/11.4*100)),
 gears:n=>((16+n)*3.6).toFixed(1)+' km/h top speed',
 brakes:n=>(9.4+n*1.15).toFixed(2)+' m/s² braking',
 bars:n=>(12+2*n)+' /s steering response',
 kit:n=>(8*(1-n*.1)).toFixed(1)+' s crash penalty',
 horn:n=>(9+n*2)+' m range · '+(3-.45*n).toFixed(2)+' s cooldown'
}
// Batch each part by surface finish. Preview dimensions are normalized to fit the stage.
export function product(id,n){
 const body=new T.Group(), groups=[[],[]], accent=finishes[n]
 function add(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,metal=false){
   const geo=g.index?g.toNonIndexed():g
   geo.deleteAttribute('uv')
   geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z)
   const tint=new T.Color(c),data=new Float32Array(geo.attributes.position.count*3)
   for(let i=0;i<data.length;i+=3)tint.toArray(data,i)
   geo.setAttribute('color',new T.BufferAttribute(data,3))
   groups[+metal].push(geo)
 }
 const box=(x,y,z,w,h,d,c,angle=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,0,0,angle)
 const ring=(r,w,z,c,metal=true)=>add(new T.TorusGeometry(r,w,10,72),c,0,0,z,0,0,0,metal)
 const disk=(r,w,z,c,x=0,y=0)=>add(new T.CylinderGeometry(r,r,w,48),c,x,y,z,Math.PI/2,0,0,true)
 const pipe=(pts,r,c)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),28,r,10),c)
 const circle=(count,fn)=>{for(let i=0;i<count;i++){const t=i*tau/count;fn(Math.cos(t),Math.sin(t),t,i)}}
 if(id==='tyres'){
   for(const part of [wheelParts.rim,wheelParts.hub,wheelParts.profiles[n]]){
     const preview=new T.Mesh(part.geometry.clone(),part.material.clone())
     preview.scale.set(.754+.017*n,.83,.83)
     preview.rotation.y=-Math.PI/2
     body.add(preview)
   }
 }else if(id==='gears'){
   for(let i=0;i<9+n;i++){
     const r=1-i*.071,z=i*.052
     ring(r-.08,.052,z,i%3===0?accent:silver)
     circle(38-2*i,(x,y,t)=>box(x*(r-.02),y*(r-.02),z,.085,.055,.036,i===0?accent:silver,t))
     circle(5,(x,y,t)=>box(x*r*.48,y*r*.48,z,r*.89,.073,.026,ink,t))
   }
   disk(.16,.69,.27,ink);disk(.116,.035,.63,accent);disk(.065,.045,.63,ink)
 }else if(id==='brakes'){
   ring(.9,.085,0,silver);ring(.795,.03,0,accent)
   circle(6+n,(x,y,t)=>{
     box(.49*x,.49*y,0,.7,.079,.05,accent,t+.17)
     disk(.037,.08,.025,silver,x*.258,y*.258)
   })
   circle(30+6*n,(x,y,t,i)=>disk(.026,.011,.085,ink,x*.9,y*.9))
   ring(.204,.056,0,ink)
   add(new RoundedBoxGeometry(.43,.64,.34,2,.08),accent,.82,.25,.03,0,0,-.3)
   for(let i=0;i<2+n;i++)box(.8+i*.025,.45-i*.083,.211,.21,.021,.02,ink,-.3)
 }else if(id==='bars'){
   for(const s of [-1,1]){
     const y=.065*n
     pipe([[0,0,0],[s*.4,0,0],[s*.76,y,.03],[s*1.48,y,.12+n*.04]],.059,ink)
     for(let i=0;i<17;i++)add(new T.CylinderGeometry(.098,.098,.027,16),i===0||i===16?accent:rubber,s*(1.04+i*.027),y,.13+n*.036,0,0,Math.PI/2)
     pipe([[s*.94,y,.07],[s*1.02,y-.19,.13],[s*1.29,y-.18,.16]],.026,accent)
     pipe([[s*.91,y,.06],[s*.41,.33,.09],[0,-.35,.08]],.012,rubber)
   }
   add(new RoundedBoxGeometry(.32,.23,.33,2,.04),accent)
   for(const x of [-.1,.1])for(const y of [-.067,.067])disk(.025,.04,.166,ink,x,y)
 }else if(id==='kit'&&n===3){
   const shell=new T.Mesh(wheelParts.helmet.geometry.clone(),new T.MeshStandardMaterial({
     vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.16
   }))
   body.add(shell)
 }else if(id==='kit'){
   // Extend the occipital shell down the rear while keeping the brow open.
   const shell=new T.SphereGeometry(1,56,30,0,tau,0,Math.PI*.5)
   const pos=shell.attributes.position
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
     const skirt=(1-y)**2*(1-z)*(.18+.058*n)
     pos.setXYZ(i,x*.85,.89*y-skirt,z*1.04-.08)
   }
   shell.computeVertexNormals()
   add(shell.clone().scale(.968,.985,.969),ink,0,-.045,0)
   add(shell,accent)
   for(const s of [-1,1]){
     for(const a of [.22,.58,.99]){
       const x=s*Math.sin(a),y=Math.cos(a)
       add(new T.SphereGeometry(1,18,10).scale(.077,.041,.31),ink,x*.84,y*.88-(1-y)**2*.27,-.09,0,0,-s*a)
     }
     pipe([[s*.77,-.13,.25],[s*.63,-.73,.12],[s*.69,-.37,-.56]],.038,ink)
     add(new RoundedBoxGeometry(.11,.17,.16,2,.025),rubber,s*.63,-.71,.12)
     add(new T.CylinderGeometry(.085,.085,.064,28),silver,s*.815,.12,.12,0,0,Math.PI/2,true)
     if(n>=2){
       add(new RoundedBoxGeometry(.22,.59,.68,4,.1),ink,s*.704,-.35,-.12,.2)
       add(new RoundedBoxGeometry(.15,.46,.59,3,.067),accent,s*.785,-.32,-.13,.2)
       for(let i=0;i<3;i++)box(s*.865,-.27-i*.075,-.13,.016,.028,.29,ink)
     }
   }
   pipe([[-.63,-.77,.12],[0,-1,.17],[.63,-.77,.12]],.032,ink)
   if(n>0){
     const peak=new RoundedBoxGeometry(1.68,.087,1.17,3,.04)
     const v=peak.attributes.position
     for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)-.22*v.getX(i)**2)
     peak.computeVertexNormals()
     add(peak,ink,0,.24,.8,-.13)
     for(const s of [-1,1])pipe([[s*.78,.08,.24],[s*.81,.105,.89],[s*.79,.17,1.35]],.024,accent)
   }
   if(n>=2){
     for(const s of [-1,1])pipe([[s*.68,-.15,.74],[s*.85,-.12,0],[s*.62,-.17,-.79],[0,-.19,-1.1]],.085,rubber)
     add(new RoundedBoxGeometry(1.48,.48,.37,5,.17),ink,0,-.17,.84)
     add(new RoundedBoxGeometry(1.38,.364,.29,5,.14),0x185169,0,-.16,.927,0,0,0,true)
     add(new RoundedBoxGeometry(.22,.14,.12,2,.05),ink,0,-.355,1.04)
   }
 }else{
   if(n<2){
     add(new T.SphereGeometry(.78,40,20,0,tau,0,Math.PI*.5),n?brass:silver,0,0,0,0,0,0,true)
     add(new T.TorusGeometry(.78,.039,12,64),ink,0,0,0,Math.PI/2)
     pipe([[-.42,0,0],[-.88,.18,0],[-.94,.43,0]],.05,ink)
     add(new T.SphereGeometry(.13),accent,-.93,.42,0)
     ring(.28,.082,0,ink);box(0,-.24,0,.15,.41,.17,ink)
   }else{
     for(const x of n===2?[0]:[-.47,.47]){
       const g=new T.LatheGeometry([[.12,-.72],[.14,-.25],[.21,.11],[.42,.5],[.46,.54]].map(v=>new T.Vector2(...v)),40)
       add(g,accent,x,0,0,Math.PI/2,0,0,true)
       add(new T.TorusGeometry(.46,.03,10,40),brass,x,0,.54)
       disk(.146,.03,-.27,ink,x)
     }
     add(new RoundedBoxGeometry(1,.37,.41,2,.12),ink,0,0,-.68)
   }
 }
 for(const [i,list] of groups.entries())if(list.length){
   body.add(new T.Mesh(mergeGeometries(list),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:i?.46:.09,roughness:i?.32:.57})))
 }
 const bounds=new T.Box3().setFromObject(body)
 const pivot=new T.Group()
 body.position.copy(bounds.getCenter(new T.Vector3())).negate()
 pivot.add(body)
 pivot.scale.setScalar(1/bounds.getBoundingSphere(new T.Sphere()).radius)
 return pivot
}

let selection='tyres',stage,level=1
function studio(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,20)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.16
 cam.position.z=3.18
 scene.add(new T.HemisphereLight(0xe2f6ff,0xcda994,.98))
 for(const [x,y,z,c,power] of [[-3,5,4,0xffebd4,3.7],[4,2,-3,0x75ffe8,5.4],[3,-1,4,0xa1cfff,1.4]]){
   const lamp=new T.DirectionalLight(c,power)
   lamp.position.set(x,y,z);scene.add(lamp)
 }
 let part,angle=0,pitch=0,drag=false
 const canvas=renderer.domElement
 canvas.setAttribute('aria-label','Rotatable 3D component')
 canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=()=>drag=false
 canvas.onpointermove=e=>{if(drag){angle+=e.movementX*.012;pitch=T.MathUtils.clamp(pitch+e.movementY*.009,-1.2,1.2)}}
 return {
   mount(el,id,n){
     if(part){
       scene.remove(part)
       part.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
     }
     part=product(id,n);scene.add(part)
     angle=id==='bars'?-.19:-.49;pitch=id==='kit'?.19:.23
     el.append(canvas)
   },
   render(dt){
     const w=canvas.clientWidth,h=canvas.clientHeight
     if(!h||!w)return
     const ratio=Math.min(devicePixelRatio,2)
     if(Math.floor(w*ratio)!==canvas.width||Math.floor(h*ratio)!==canvas.height){
       renderer.setPixelRatio(ratio)
       renderer.setSize(w,h,false);cam.aspect=w/h
       cam.position.z=3.18/Math.min(1,cam.aspect)
       cam.updateProjectionMatrix()
     }
     if(!drag&&!matchMedia('(prefers-reduced-motion: reduce)').matches)angle+=dt*.23
     part.rotation.set(pitch,angle,0)
     renderer.render(scene,cam)
   }
 }
}
export function shopView(panel,profile,show,button,bestLabel,id=selection,n=null){
 selection=id
 const owned=profile.owned[id],current=profile.levels[id]
 level=n??(owned===3?current:owned+1)
 const price=prices[owned]
 const list=parts.map(([key,name,desc])=>'<button data-inspect="'+key+'" aria-pressed="'+(key===id)+'">'+name+'<span>'+desc+'</span><span>'+models[key][profile.levels[key]]+'</span></button>').join('')
 const tabs=models[id].map((name,i)=>{
   const state=i===current?'Fitted':i<=owned?'Owned':prices[i-1]+' coins'
   return '<button class="secondary" data-tier="'+i+'" aria-pressed="'+(i===level)+'" style="--tier:#'+finishes[i].toString(16)+'">'+name+'<span>'+state+'</span></button>'
 }).join('')
 const canFit=level<=owned&&level!==current
 const canBuy=level===owned+1 && price<=profile.bank
 const label=level===current?'Equipped':canFit?'Fit '+models[id][level]:level>owned+1?prices[level-1]+' coins · Buy level '+(owned+1)+' first':canBuy?'Upgrade · '+price+' coins':price+' coins · Need '+(price-profile.bank)+' more'
 show('shop',bestLabel()+'<h2>Bike workshop</h2><div class="bench"><div id="shop">'+list+'</div><div class="display"><div id="stage"></div><div class="spec"><small>DRAG TO ROTATE</small><h3>'+models[id][level]+'</h3><p>'+(level===current?'':metric[id](current)+' → ')+metric[id](level)+'</p><div class="tiers">'+tabs+'</div><button data-part="'+id+'" '+(canFit?'data-equip="'+level+'"':canBuy?'':'disabled')+'>'+label+'</button></div></div></div>'+button('start','Ride')+button('title','Back','secondary'))
 stage??=studio()
 stage.mount(panel.querySelector('#stage'),id,level)
}
export function renderShop(dt){stage?.render(dt)}
