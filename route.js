const radians = Math.PI/180
export const clamp = (x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export const ease = t => { t=clamp(t,0,1); return t*t*(3-2*t) }

// Distances are horizontal chainage. Positive yaw curves to the rider's right.
// A turn's last metre on each end blends in the steering demand.
const bazaar = {
  id:'bazaar', name:'Bazaar Lane', length:420, limit:60, width:3.4,
  turns:[[23,23,38],[70,29,-80],[133,24,47],[190,27,86],[245,26,-83],[310,25,-68],[364,22,52]],
  stairs:[[49,22],[163,24],[176,18],[280,28],[343,20]],
  ramps:[118,234,400],
  hazards:[[62,-.44,'dog'],[106,.84,'cart'],[152,.56,'crate'],[357,.62,'barrel'],[389,.35,'dog']]
}
const temple = {
  id:'temple', name:'Temple Steps', length:455, limit:70, width:3.04,
  turns:[[26,24,-64],[81,24,90],[139,24,90],[183,23,-77],[237,26,-90],[291,23,85],[350,24,90],[409,23,-90]],
  stairs:[[6,28],[54,23],[66,22],[111,32],[168,22],[209,24],[222,20],[269,32],[319,22],[331,26],[379,25],[393,24],[437,20]],
  ramps:[129,284],
  hazards:[[75,.48,'dog'],[178,.62,'rabbit'],[233,.7,'crate'],[312,-.45,'rabbit'],[404,.68,'crate']]
}
// Keep launches out of braking zones, with straight run-outs before every turn.
const gaps=[[38,41.2],[153,156.6],[265,269],[381,385.4],[481,485.6]]
const rooftop={
  id:'rooftop',name:'Rooftop Run',length:510,limit:80,width:2.71,
  turns:[[57,24,72],[104,26,-88],[178,22,-62],[220,22,83],[287,25,89],
    [337,23,-84],[404,22,-67],[444,21,72]],
  stairs:[],gaps,ramps:gaps.map(([lip])=>lip),
  hazards:[[15,0,'laundry'],[94,.65,'crate'],[140,0,'laundry'],[209,.58,'barrel'],
    [251,0,'laundry'],[326,0,'laundry'],[370,-.6,'crate'],[436,0,'laundry']]
}
export const tread=.4
export const rise=.185
export const rampRun=3.2
export const rampRise=.55
const stride=.2

export function makeRoute(def){
  const transition=def.id==="rooftop"?4:2
  const turns=def.turns.map(([start,len,degrees])=>({
    start:start-(transition-2),end:start+len+(transition-2),angle:degrees*radians,
    curvature:degrees*radians/(len+transition-4),
    speed:Math.sqrt(9*(len+transition-4)/Math.abs(degrees*radians))
  }))
  // Flare a single bend on each route to accommodate a divided inside cut.
  const fork=turns.find(turn=>Math.abs(turn.angle)>1.2)
  if(fork)fork.split=true
  const stairs=def.stairs.map(([start,count])=>({start,count,end:start+count*tread}))
  const gaps=def.gaps||[]
  const data=[]
  let x=0,y=0,z=0,yaw=0
  for(let i=0;i<=(def.length+30)/stride;i++){
    const d=i*stride
    const turn=turns.find(t=>d>=t.start && d<t.end)
    const curve=turn ? turn.curvature*ease((d-turn.start)/transition)*ease((turn.end-d)/transition) : 0
    let grade=.327+.075*Math.cos(d/13)+.034*Math.sin(d/7)
    for(const t of turns){
      const approach=ease((d-t.start+7)/7)*ease((t.end+5-d)/5)
      grade+=(.135-grade)*approach
    }
    for(const s of stairs){
      const blend=ease((d-s.start+2)/2)*ease((s.end+2-d)/2)
      grade+=(rise/tread-grade)*blend
    }
    if(def.id==='rooftop'){
      // Continuous pitched rooftops ease onto nearly flat terrace edges.
      grade=grade*.71
      for(const [lip] of gaps){
        const apron=ease((d-lip+11)/6)*ease((lip+15-d)/6)
        grade+=(.112-grade)*apron
      }
    }
    const pinch = ease((grade-.22)/.145)
    const flare= fork ? ease((d-fork.start+5)/8)*ease((fork.end+5-d)/8) : 0
    const width=def.width-.25+.12*Math.sin(d/10)-.55*pinch+flare*2.2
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
      d,x:a.x+f*(b.x-a.x)+offset*Math.cos(yaw),
      z:a.z+f*(b.z-a.z)+offset*Math.sin(yaw),
      y:a.y+f*(b.y-a.y),yaw,
      width:a.width+f*(b.width-a.width),
      grade:a.grade+f*(b.grade-a.grade),curve:a.curve+f*(b.curve-a.curve)
    }
  }
  const flight=d=>stairs.find(s=>d>=s.start && d<s.end)
  const ramp=d=>def.ramps.find(lip=>d>=lip-rampRun && d<lip)
  // Smoothly raise the outside of each turn. The inner line stays level.
  function bank(d,x){
    const t=turns.find(t=>d>t.start && d<t.end)
    if(!t)return 0
    const outside=-Math.sign(t.angle)*x
    if(outside<=0)return 0
    const half=at(d).width*.5
    const u=Math.min(1,outside/half)
    return ease((d-t.start)/5)*ease((t.end-d)/5)*u*u*Math.min(.84,half*.56)
  }
  const lines={bazaar:[[301,1]],temple:[[23,1]],rooftop:[[171,-1]]}
  const sideRamps=lines[def.id].map(([lip,side])=>({
    lip,side,width:Math.min(1.29,at(lip).width/2-.35),rise:.53,run:4.6
  }))
  const sideDeck=(d,x)=>sideRamps.find(s=>d>=s.lip-s.run && d<s.lip &&
    x*s.side>=at(d).width/2-.09-s.width)
  const rampHeight=(d,x=0)=>{
    const deck=sideDeck(d,x)
    if(deck)return deck.rise*(1-(deck.lip-d)/deck.run)
    return fullHeight(d)+bank(d,x)
  }
  const fullHeight=d=>{const lip=ramp(d);return lip===undefined?0:rampRise*(1-(lip-d)/rampRun)}
  const gap=d=>gaps.find(([a,b])=>d>=a && d<b)
  return {...def,gaps,gap,turns,stairs,at,flight,ramp,rampHeight,bank,sideDeck,sideRamps}
}
export const routes=[bazaar,temple,rooftop].map(makeRoute)

