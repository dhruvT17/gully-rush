import assert from 'node:assert/strict'
import {routes} from './route.js'
import {newRide,step,respawn} from './physics.js'
for(const route of routes){
 let contacts=0,neutral=0
 for(let n=0;n<=8;n++){
  const bike=newRide(route)
  for(let i=0;i<12000&&bike.d<route.length;i++){
   const bend=route.turns.find(b=>b.start<bike.d+12&&b.end>bike.d)
   const phase=i%288
   const pulse=n===0?0:phase<18+n*2?1:phase>=144&&phase<162+n*2?-1:0
   step(bike,{turn:pulse,brake:bike.v>(bend?bend.speed-.7:12)},1/120)
   assert.ok(!bike.missedGap,route.name+' missed a gap at '+bike.d)
   if(Math.abs(bike.x)>route.at(bike.d).width/2-.32&&!bike.grace){
     if(n)contacts++;else neutral++
     respawn(bike)
   }
  }
 }
 if(route.id==='rooftop'){
   assert.equal(contacts,0,'Roof takeoffs should remain aligned during steering pulses')
   for(const bend of route.turns){
     const angle=route.at(bend.end).yaw-route.at(bend.start).yaw
     assert.ok(Math.abs(angle-bend.angle)<.001,'Bend changed its exit heading')
   }
 }
 console.log(route.name,contacts,neutral)
 assert.equal(neutral,0,route.name)
 assert.ok(contacts<[12,24,47][routes.indexOf(route)],route.name+' should beat the previous wall contact count')
}
