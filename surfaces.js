import * as T from 'three'
import street_diff from './materials/street_diff.jpg?url'
import street_normal from './materials/street_normal.jpg?url'
import street_arm from './materials/street_arm.jpg?url'
import stone_diff from './materials/stone_diff.jpg?url'
import stone_normal from './materials/stone_normal.jpg?url'
import stone_arm from './materials/stone_arm.jpg?url'
import wood_diff from './materials/wood_diff.jpg?url'
import wood_normal from './materials/wood_normal.jpg?url'
import wood_arm from './materials/wood_arm.jpg?url'
import stucco_diff from './materials/stucco_diff.jpg?url'
import stucco_normal from './materials/stucco_normal.jpg?url'
import stucco_arm from './materials/stucco_arm.jpg?url'
import glove_diff from './materials/glove_diff.jpg?url'
import glove_normal from './materials/glove_normal.jpg?url'
import glove_arm from './materials/glove_arm.jpg?url'

const sets={
  street:[street_diff,street_normal,street_arm],
  stone:[stone_diff,stone_normal,stone_arm],
  wood:[wood_diff,wood_normal,wood_arm],
  stucco:[stucco_diff,stucco_normal,stucco_arm],
  glove:[glove_diff,glove_normal,glove_arm],
}
export const surfaceFiles=Object.values(sets).flat()
export const surfaces={}

// Keep paint in the instance/vertex colours. The scans add wear and relief.
export async function loadSurfaces(mobile){
  const loader=new T.TextureLoader()
  async function texture(url,albedo,name){
    const tex=await loader.loadAsync(url)
    const img=tex.image
    const size=Math.min(img.width,mobile?1024:2048)
    if(albedo || size<img.width){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const ctx=canvas.getContext('2d')
      if(albedo)ctx.filter=name==='street'||name==='stucco'?'grayscale(52%) brightness(121%)':'grayscale(85%) brightness(145%)'
      ctx.drawImage(img,0,0,size,size)
      tex.image=canvas
      tex.needsUpdate=true
    }
    if(albedo)tex.colorSpace=T.SRGBColorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=mobile?2:8
    return tex
  }
  for(const [name,urls] of Object.entries(sets)){
    const [map,normalMap,arm]=await Promise.all(urls.map((url,i)=>texture(url,i===0,name)))
    const strength={street:1.05,glove:.42,wood:.56,stucco:.63,stone:.86}[name]
    surfaces[name]={map,normalMap,normalScale:new T.Vector2(strength,strength),
      roughnessMap:arm,aoMap:arm,aoMapIntensity:.68}
  }
}
