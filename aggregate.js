// Repeatable aggregate for cast concrete, worn asphalt and the stone nosings.
// A single texture serves all courses. The grit persists in shade, with the
// scan providing larger weathering marks under the finer mineral grain.
import * as T from 'three'
import {surfaces} from './surfaces.js'

let shared
export function aggregate(){
  if(shared)return shared
  const n=1024
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d')
  ctx.drawImage(surfaces.stucco.map.image,0,0,n,n)
  const pixels=ctx.getImageData(0,0,n,n)
  const data=pixels.data
  let seed=2937
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<data.length;i+=4){
    const value=171+.24*data[i]+(random()-.5)*57+(random()<.042?-72:0)
    data[i]=data[i+1]=data[i+2]=value
  }
  ctx.putImageData(pixels,0,0)
  // Flecks of sand and pea gravel, then short branching hairline cracks.
  for(let i=0;i<14000;i++){
    ctx.fillStyle=random()<.64?'#463c3339':'#fff8ed77'
    ctx.fillRect(random()*n,random()*n,1+random()*3,1+random()*2)
  }
  for(let i=0;i<8;i++){
    let x=190+random()*640,y=190+random()*640
    const angle=random()*Math.PI*2
    ctx.beginPath()
    ctx.moveTo(x,y)
    for(let j=0;j<18;j++){
      x+=Math.cos(angle)*5+(random()-.5)*10
      y+=Math.sin(angle)*5+(random()-.5)*10
      ctx.lineTo(x,y)
      if(j===9){
        ctx.lineTo(x+Math.sin(angle)*12,y-Math.cos(angle)*17)
        ctx.moveTo(x,y)
      }
    }
    ctx.strokeStyle='#4b443f56'
    ctx.lineWidth=.9+random()
    ctx.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=surfaces.street.map.anisotropy
  shared=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.004,roughness:.92,vertexColors:true})
  return shared
}
