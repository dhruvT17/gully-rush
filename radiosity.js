import {Color,Vector3} from 'three'

// Patch order: pavement, left facade, right facade. Exchange diffuse
// exitance, not accumulated energy, so earlier paths are never counted twice.
export function exchange(patches,passes=3){
  const incoming=patches.map(()=>new Color(0))
  let flux=patches.map(p=>p.light.clone().multiply(p.albedo))
  for(let pass=0;pass<passes;pass++){
    flux=patches.map(({links,albedo},i)=>{
      const incident=new Color(0)
      for(const [source,weight] of links)
        incident.add(flux[source].clone().multiplyScalar(weight))
      incoming[i].add(incident)
      return incident.multiply(albedo)
    })
  }
  return incoming
}

export function bakeLane(route,parcels,spacing){
  const temple=route.id==='temple'
  const roof=route.id==='rooftop'
  const sun=new Vector3(temple?-16:-13,roof?20:temple?34:36,temple?-15:-19).normalize()
  const samples=parcels.map((pair,i)=>{
    const road=route.at(i*spacing)
    const lateral=sun.x*Math.cos(road.yaw)+sun.z*Math.sin(road.yaw)
    const width=roof?13:road.width+2.46
    const source=pair[lateral>0?1:0]
    const cover=Math.min(1,source.height*Math.abs(lateral)/(width*sun.y))*source.opacity
    const daylight=(sky,direct)=>new Color(.23,.29,.37).multiplyScalar(sky)
      .add(new Color(1,.85,.64).multiplyScalar(direct))
    const ground={albedo:new Color(0x9f9283),light:daylight(1-cover*.65,sun.y*(1-cover)),links:[]}
    const walls=pair.map((wall,k)=>{
      const aspect=wall.height/width
      const fraction=aspect/(1+Math.sqrt(1+aspect*aspect))
      const transmission=wall.opacity
      ground.links.push([k+1,.64*fraction*transmission])
      const incidence=Math.max(0,(k?-1:1)*lateral)
      return {albedo:new Color(wall.paint).multiplyScalar(.79),
        light:daylight(.68,incidence*(1-cover*.55)),
        links:[[0,.64*fraction/aspect],[2-k,.42*fraction*pair[1-k].opacity]]}
    })
    return exchange([ground,...walls]).map(light=>light.multiplyScalar(1.6).addScalar(.87))
  })
  const neutral=new Color(1,1,1)
  return (d,face=0)=>{
    if(!samples.length)return neutral
    const t=Math.max(0,Math.min(samples.length-1,d/spacing))
    const i=Math.floor(t)
    return samples[i][face].clone().lerp(samples[Math.ceil(t)][face],t-i)
  }
}
