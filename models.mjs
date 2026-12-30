import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {writeFileSync} from 'node:fs'
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const teal=0x106461,gold=0xffb126,steel=0xcacac2,wood=0xae6632
for(const name of ['tiffin','crate','barrel']){
 const root=new T.Group()
 function part(g,x,y,z,color){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,flatShading:true}))
  m.position.set(x,y,z);root.add(m)
 }
 const ring=(r,h,y,c)=>part(new T.CylinderGeometry(r,r,h,16),0,y,0,c)
 const box=(w,h,l,x,y,z,c)=>part(new T.BoxGeometry(w,h,l),x,y,z,c)
 if(name==='tiffin'){
  for(let i=0;i<3;i++){ring(.09,.075,.0375+i*.075,teal);ring(.094,.008,.075+i*.075,steel)}
  for(const s of [-1,1])box(.009,.29,.02,.09*s,.145,0,steel)
  box(.19,.018,.022,0,.29,0,gold)
  box(.022,.224,.006,0,.112,.091,0xee6324)
 }else if(name==='barrel'){
  ring(.29,.88,.44,teal);ring(.292,.28,.44,gold)
  for(const y of [.02,.29,.59,.86])ring(.303,.032,y,steel)
 }else{
  box(.8,.05,.6,0,.025,0,wood)
  for(const s of [-1,1]){
   for(const t of [-1,1])box(.06,.6,.06,s*.32,.3,t*.22,wood)
   for(const y of [.14,.325,.51]){
    box(.8,.16,.05,0,y,s*.275,0xd99042)
    box(.05,.16,.5,s*.375,y,0,0xc47837)
   }
  }
 }
 const data=await new GLTFExporter().parseAsync(root,{binary:true})
 const {scene}=await new GLTFLoader().parseAsync(data,'')
 console.log(name,new T.Box3().setFromObject(scene).getSize(new T.Vector3()))
 writeFileSync('public/models/'+name+'.glb',new Uint8Array(data))
}
