export const parts = [
  ['tyres','Tyres','Corner grip'],
  ['gears','Gears','Top speed'],
  ['brakes','Disc brakes','Braking power'],
  ['bars','Handlebar','Steering response'],
  ['kit','Safety kit','Lower animal penalty'],
  ['horn','Horn','Range and cooldown']
]
export const prices = [100,250,500]
export function readProfile() {
  const profile = { assist:false, wide:false, clean:false, graph:true, bank:0, splits:{}, ghosts:{}, best:null, lean:true, shake:true, roofBest:null, templeBest:null, levels:{}, owned:{} }
  try {
    const data = JSON.parse(localStorage.getItem('gullyRush.v1') || '{}') || {}
    for(const key of ['bazaar','temple','rooftop']){
      const samples=data.ghosts?.[key]
      if(Array.isArray(samples) && samples.length<=801 && samples.every((sample,i)=>
        Array.isArray(sample) && sample.length===4 && sample.every(Number.isSafeInteger) &&
        sample[0]>(i?samples[i-1][0]:-1) && sample[0]<=800 &&
        sample[1]>=0 && sample[1]<=51100 && Math.abs(sample[2])<=200 && sample[3]>=0 && sample[3]<=500))
        profile.ghosts[key]=samples
      const values=data.splits?.[key]
      if(Array.isArray(values) && values.length===3 && values.every(t=>Number.isFinite(t)&&t>0&&t<=80))
        profile.splits[key]=values
    }
    const best = Number(data.best ?? localStorage.getItem('bazaarBest'))
    if(best > 0 && best <= 60) profile.best = best
    if(Number.isSafeInteger(data.bank) && data.bank>=0) profile.bank=data.bank
    profile.assist=data.assist===true
    profile.wide=data.wide===true
    profile.clean=data.clean===true
    profile.graph=data.graph!==false
    profile.lean=data.lean !== false
    profile.shake=data.shake !== false
    if (Number(data.templeBest)>0 && Number(data.templeBest)<=70) profile.templeBest=Number(data.templeBest)
    if(Number(data.roofBest)>0 && Number(data.roofBest)<=80) profile.roofBest=Number(data.roofBest)
    for(const [id] of parts){
      const level=data.levels?.[id]
      const highest=data.owned?.[id]
      if(Number.isInteger(highest)&&highest>=0&&highest<=3)profile.owned[id]=highest
      if(Number.isInteger(level) && level>=0 && level<=3) profile.levels[id]=level
    }
  } catch { /* Storage may be disabled for local files. */ }
  for(const [id] of parts){
    profile.levels[id] ??= 0
    profile.owned[id]=Math.max(profile.owned[id]??0,profile.levels[id])
  }
  return profile
}
export function save(profile){
  try { localStorage.setItem('gullyRush.v1',JSON.stringify(profile)); return true }
  catch { return false }
}
export function buy(profile,id){
  if(!Object.hasOwn(profile.levels,id)) return false
  const cost=prices[profile.owned[id]]
  if(!cost || profile.bank<cost) return false
  profile.bank-=cost
  profile.levels[id]=++profile.owned[id]
  return true
}

export function equip(profile,id,tier){
  if(!Object.hasOwn(profile.owned,id)||!Number.isInteger(tier)||tier<0||tier>profile.owned[id])return false
  profile.levels[id]=tier
  return true
}
