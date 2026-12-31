import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import * as T from 'three'
import {parts,prices} from './progress.js'

let wheelParts,inventory
export function registerEquipment(wheel,profiles,helmet,library,risers){
  inventory=library
  wheelParts={risers,helmet,rim:wheel.getObjectByName('Casing'),hub:wheel.getObjectByName('Wheel'),profiles}
}
export const finishes=[0xc4cbd2,0x43dab8,0xff9930,0xef5246]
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
 kit:n=>(3*(1-n*.1)).toFixed(1)+' s animal penalty',
 horn:n=>(9+n*2)+' m range · '+(3-.45*n).toFixed(2)+' s cooldown'
}
// Normalize Blender assemblies without changing the source scale or materials.
export function product(id,n){
 const body=new T.Group()
 if(id==='tyres'){
   for(const part of [wheelParts.rim,wheelParts.hub,wheelParts.profiles[n]]){
     const preview=new T.Mesh(part.geometry.clone(),new T.MeshStandardMaterial({
       vertexColors:true,roughness:part===wheelParts.hub?.32:.74,metalness:part===wheelParts.hub?.65:.06
     }))
     preview.scale.set(1+.024*n,1,1)
     preview.rotation.y=-Math.PI/2
     body.add(preview)
   }
 }else if(id==='bars'){
   for(const mesh of wheelParts.risers[n].children){
     const copy=new T.Mesh(mesh.geometry.clone(),new T.MeshStandardMaterial({
       vertexColors:true,metalness:.41,roughness:.35
     }))
     copy.scale.copy(mesh.scale)
     body.add(copy)
   }
 }else if(id==='kit'&&n===3){
   body.add(new T.Mesh(wheelParts.helmet.geometry.clone(),new T.MeshStandardMaterial({
     vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.16
   })))
 }else{
   const source=inventory.getObjectByName(id+n)
   if(!source)throw Error('Missing Blender assembly '+id+n)
   const part=source.clone()
   part.position.set(0,0,0)
   part.traverse(mesh=>{
     if(!mesh.isMesh)return
     mesh.geometry=mesh.geometry.clone()
     mesh.material=mesh.material.clone()
     mesh.material.side=T.DoubleSide
   })
   body.add(part)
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
 const environment=new RoomEnvironment()
 const pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(environment,.04).texture
 scene.environmentIntensity=.53
 environment.dispose()
 pmrem.dispose()
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.93
 cam.position.z=3.18
 scene.add(new T.HemisphereLight(0xe2f6ff,0xcda994,.98))
 for(const [x,y,z,c,power] of [[-3,5,4,0xffebd4,3.7],[4,2,-3,0x75ffe8,5.4],[3,-1,4,0xa1cfff,1.4]]){
   const lamp=new T.DirectionalLight(c,power)
   lamp.position.set(x,y,z);scene.add(lamp)
 }
 let part,angle=0,pitch=0,drag=false,slot
 const cache=new Map()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const point=new T.Vector3()
 function fit(){
   if(!part)return
   const halfFov=T.MathUtils.degToRad(cam.fov/2)
   const limiting=Math.atan(Math.tan(halfFov)*Math.min(1,cam.aspect))
   cam.position.z=part.userData.radius/(Math.sin(limiting)*.88)
   if(slot==='bars'){
     // Fit the current silhouette of the long bar, including its depth.
     part.updateMatrixWorld(true)
     let reach=0
     const slope=Math.tan(halfFov)*.85
     part.traverse(mesh=>{
       if(!mesh.isMesh)return
       if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
       const {min,max}=mesh.geometry.boundingBox
       for(let i=0;i<8;i++){
         point.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z).applyMatrix4(mesh.matrixWorld)
         reach=Math.max(reach,point.z+Math.max(Math.abs(point.x)/cam.aspect,Math.abs(point.y))/slope)
       }
     })
     cam.position.z=Math.max(reach,1.36)
   }
 }
 const canvas=renderer.domElement
 canvas.setAttribute('aria-label','Rotatable 3D component')
 canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=()=>drag=false
 canvas.onpointermove=e=>{if(drag){angle+=e.movementX*.012;pitch=T.MathUtils.clamp(pitch+e.movementY*.009,-1.2,1.2)}}
 return {
   mount(el,id,n){
     if(part)scene.remove(part)
     const key=id+n
     if(!cache.has(key)){
       const item=product(id,n)
       item.updateMatrixWorld(true)
       let radius=0
       item.traverse(mesh=>{
         if(!mesh.isMesh)return
         const pos=mesh.geometry.attributes.position
         for(let i=0;i<pos.count;i++)
           radius=Math.max(radius,point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).length())
       })
       item.userData.radius=radius
       cache.set(key,item)
     }
     part=cache.get(key)
     scene.add(part)
     if(slot!==id){
       angle=({bars:-.14,tyres:-.54,kit:-.64,brakes:-.32,gears:-.45,horn:-.48})[id]
       pitch=id==='bars'?.38:id==='kit'?.12:.28
     }
     slot=id
     renderer.toneMappingExposure=id==='gears'?.63:.93
     fit()
     el.append(canvas)
   },
   render(dt){
     const w=canvas.clientWidth,h=canvas.clientHeight
     if(!h||!w)return
     const ratio=Math.min(devicePixelRatio,2)
     if(Math.floor(w*ratio)!==canvas.width||Math.floor(h*ratio)!==canvas.height){
       renderer.setPixelRatio(ratio)
       renderer.setSize(w,h,false);cam.aspect=w/h
       fit()
       cam.updateProjectionMatrix()
     }
     if(!drag&&!reduced.matches)angle+=dt*.14
     part.rotation.set(pitch,angle,0)
     if(slot==='bars')fit()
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
