import assert from 'node:assert/strict'
import {readProfile,buy,equip,parts,save} from './progress.js'
const data = new Map([['bazaarBest','40.75']])
globalThis.localStorage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)}
const p=readProfile()
assert.equal(p.best,40.75)
assert.equal(buy(p,'horn'),false)
p.splits.rooftop=[14,27,41]
p.roofBest=56.25
p.bank=5100
for(const [id] of parts){
  for(let i=0;i<3;i++) assert.equal(buy(p,id),true)
  assert.equal(buy(p,id),false)
}
assert.equal(p.bank,0)
assert.equal(save(p),true)
assert.deepEqual(readProfile(),p)
for(const [id] of parts){
  assert.ok(equip(p,id,0))
  assert.equal(buy(p,id),false)
  assert.ok(save(p))
  assert.equal(readProfile().owned[id],3)
  assert.equal(readProfile().levels[id],0)
  assert.ok(equip(p,id,3))
  assert.equal(p.bank,0)
}
data.set('gullyRush.v1',JSON.stringify({levels:{kit:2}}))
const legacy=readProfile()
assert.equal(legacy.owned.kit,2)
assert.equal(equip(legacy,'kit',3),false)
data.set('gullyRush.v1','oops')
assert.equal(readProfile().levels.brakes,0)
console.log('Six upgrades, caps, purchases, legacy best and reload passed')
