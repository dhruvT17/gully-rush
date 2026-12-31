import assert from 'node:assert/strict'
import {Color} from 'three'
import {exchange,bakeLane} from './radiosity.js'
import {routes} from './route.js'

const patches=[
  {albedo:new Color(1,0,0),light:new Color(1,1,1),links:[[1,.5]]},
  {albedo:new Color(1,1,1),light:new Color(0),links:[[0,.5]]}
]
assert.deepEqual(exchange(patches,1)[1].toArray(),[.5,0,0])
assert.deepEqual(exchange(patches,2)[0].toArray(),[.25,0,0])
assert.deepEqual(exchange(patches,3)[1].toArray(),[.625,0,0])
const garden={height:6,paint:0x508324,opacity:.55}
const house={height:4,paint:0xcd9164,opacity:1}
for(const route of routes){
  const sample=bakeLane(route,[[garden,house],[house,garden]],6)
  for(const face of [0,1,2]){
    const expected=sample(0,face).lerp(sample(6,face),.5)
    assert.deepEqual(sample(3,face),expected)
    assert.ok(expected.toArray().every(v=>Number.isFinite(v)&&v>0&&v<2))
  }
}
console.log('Three-bounce colour transfer and route interpolation passed')
