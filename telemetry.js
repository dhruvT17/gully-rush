const size=112
const speed=new Float32Array(size), travel=new Float32Array(size)
let cursor=0,previous=0
export function resetTrace(){
 speed.fill(0);travel.fill(0);cursor=0;previous=0
}
export function trace(ride,now){
 if(now-previous<40)return
 previous=now
 const chart=document.getElementById('trace')
 const pen=chart.getContext('2d')
 speed[cursor]=ride.v/20
 travel[cursor]=Math.min(1,ride.front.compression*8+Math.abs(ride.roadFeel)*26+ride.shake*9)
 cursor=(cursor+1)%size
 pen.clearRect(0,0,360,96)
 pen.lineWidth=1
 pen.strokeStyle='#77abab66'
 for(let i=1;i<=3;i++){pen.beginPath();pen.moveTo(0,i*24);pen.lineTo(360,i*24);pen.stroke()}
 for(const [values,color] of [[speed,'#7defd6'],[travel,'#ffb530']]){
  pen.beginPath()
  for(let i=0;i<size;i++)pen.lineTo(i*358/(size-1),91-86*values[(cursor+i)%size])
  pen.lineWidth=4;pen.strokeStyle=color;pen.stroke()
 }
 document.getElementById('velocity').textContent=Math.round(ride.v*3.6)+' km/h'
}
