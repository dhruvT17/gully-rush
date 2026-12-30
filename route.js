const radians = Math.PI/180
export const clamp = (x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export const ease = t => { t=clamp(t,0,1); return t*t*(3-2*t) }

// Distances are horizontal chainage. Positive yaw curves to the rider's right.
// A turn's last metre on each end blends in the steering demand.
const bazaar = {
  id:'bazaar', name:'Bazaar Lane', length:420, limit:60, width:3.65,
  turns:[[23,23,38],[70,29,-80],[133,24,47],[190,27,86],[245,26,-83],[310,25,-68],[364,22,52]],
  stairs:[[49,22],[163,24],[176,18],[280,28],[343,20]],
  ramps:[118,234,400],
  hazards:[[14,.63,'crate'],[62,-.44,'dog'],[106,.84,'cart'],[152,.56,'crate'],[226,-.65,'dog'],[299,-.83,'cart'],[357,.62,'barrel'],[389,.35,'dog']]
}
const temple = {
  id:'temple', name:'Temple Steps', length:455, limit:70, width:3.22,
  turns:[[26,24,-64],[81,24,90],[139,24,90],[183,23,-77],[237,26,-90],[291,23,85],[350,24,90],[409,23,-90]],
  stairs:[[6,28],[54,23],[66,22],[111,32],[168,22],[209,24],[222,20],[269,32],[319,22],[331,26],[379,25],[393,24],[437,20]],
  ramps:[129,284],
  hazards:[[21,-.7,'crate'],[75,.48,'dog'],[116,-.7,'barrel'],[178,.62,'dog'],[233,.7,'crate'],[312,-.45,'dog'],[344,.68,'cart'],[404,.68,'crate']]
}
export const tread=.4
export const rise=.17
export const rampRun=3.2
export const rampRise=.55
const stride=.2

export function makeRoute(def){
  const turns=def.turns.map(([start,len,degrees])=>({
    start,end:start+len,angle:degrees*radians,
    curvature:degrees*radians/(len-2),
    speed:Math.sqrt(9*(len-2)/Math.abs(degrees*radians))
  }))
  const stairs=def.stairs.map(([start,count])=>({start,count,end:start+count*tread}))
  const data=[]
  let x=0,y=0,z=0,yaw=0
  for(let i=0;i<=(def.length+30)/stride;i++){
    const d=i*stride
    const turn=turns.find(t=>d>=t.start && d<t.end)
    const curve=turn ? turn.curvature*ease((d-turn.start)/2)*ease((turn.end-d)/2) : 0
    let grade=.265+.061*Math.cos(d/13)+.034*Math.sin(d/7)
    for(const t of turns){
      const approach=ease((d-t.start+7)/7)*ease((t.end+5-d)/5)
      grade+=(.105-grade)*approach
    }
    for(const s of stairs){
      const blend=ease((d-s.start+2)/2)*ease((s.end+2-d)/2)
      grade+=(rise/tread-grade)*blend
    }
    const pinch = ease((grade-.22)/.145)
    const width=def.width-.25+.12*Math.sin(d/10)-.62*pinch
    data.push({x,y,z,yaw,width,grade,curve})
    const mid=yaw+curve*stride/2
    x+=Math.sin(mid)*stride
    z-=Math.cos(mid)*stride
    y-=grade*stride
    yaw+=curve*stride
  }
  function at(d,offset=0){
    const u=d/stride
    const i=clamp(Math.floor(u),0,data.length-2)
    const a=data[i],b=data[i+1],f=u-i
    const yaw=a.yaw+f*(b.yaw-a.yaw)
    return {
      x:a.x+f*(b.x-a.x)+offset*Math.cos(yaw),
      z:a.z+f*(b.z-a.z)+offset*Math.sin(yaw),
      y:a.y+f*(b.y-a.y),yaw,
      width:a.width+f*(b.width-a.width),
      grade:a.grade+f*(b.grade-a.grade),curve:a.curve+f*(b.curve-a.curve)
    }
  }
  const flight=d=>stairs.find(s=>d>=s.start && d<s.end)
  const ramp=d=>def.ramps.find(lip=>d>=lip-rampRun && d<lip)
  const rampHeight=d=>{const lip=ramp(d);return lip===undefined?0:rampRise*(1-(lip-d)/rampRun)}
  return {...def,turns,stairs,at,flight,ramp,rampHeight}
}
export const routes=[bazaar,temple].map(makeRoute)

