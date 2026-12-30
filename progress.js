export const parts = [
  ['tyres','Tyres','Corner grip'],
  ['gears','Gears','Top speed'],
  ['brakes','Disc brakes','Braking power'],
  ['bars','Handlebar','Steering response'],
  ['kit','Safety kit','Lower time penalty'],
  ['horn','Horn','Range and cooldown']
]
export const prices = [100,250,500]
export function readProfile() {
  const profile = { bank:0, best:null, lean:true, shake:true, templeBest:null, levels:{} }
  try {
    const data = JSON.parse(localStorage.getItem('gullyRush.v1') || '{}') || {}
    const best = Number(data.best ?? localStorage.getItem('bazaarBest'))
    if(best > 0 && best <= 60) profile.best = best
    if(Number.isSafeInteger(data.bank) && data.bank>=0) profile.bank=data.bank
    profile.lean=data.lean !== false
    profile.shake=data.shake !== false
    if (Number(data.templeBest)>0 && Number(data.templeBest)<=70) profile.templeBest=Number(data.templeBest)
    for(const [id] of parts){
      const level=data.levels?.[id]
      if(Number.isInteger(level) && level>=0 && level<=3) profile.levels[id]=level
    }
  } catch { /* Storage may be disabled for local files. */ }
  for(const [id] of parts) profile.levels[id] ??= 0
  return profile
}
export function save(profile){
  try { localStorage.setItem('gullyRush.v1',JSON.stringify(profile)); return true }
  catch { return false }
}
export function buy(profile,id){
  if(!Object.hasOwn(profile.levels,id)) return false
  const cost=prices[profile.levels[id]]
  if(!cost || profile.bank<cost) return false
  profile.bank-=cost
  profile.levels[id]++
  return true
}
