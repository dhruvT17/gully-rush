let context, master, wind, contact, friction, muted = false
let lastTick = 0

function band(buffer, hz, width) {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = hz
  filter.Q.value = width
  const gain = context.createGain()
  gain.gain.value = 0
  source.connect(filter).connect(gain).connect(master)
  source.start(0, Math.random())
  return {filter, gain: gain.gain}
}

export function enable() {
  if (!window.AudioContext) return
  if (!context) {
    context = new window.AudioContext()
    master = context.createGain()
    master.gain.value = 0.44
    master.connect(context.createDynamicsCompressor()).connect(context.destination)
    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1
    wind = band(buffer,420,0.75)
    contact = band(buffer,128,1.2)
    friction = band(buffer,1700,1.6)
  }
  context.resume().catch(()=>{})
}

export function toggle(){
  muted = !muted
  if(context) master.gain.setTargetAtTime(muted ? 0 : 0.44,context.currentTime,0.015)
  return muted
}

function hit(startHz,endHz,level,duration,delay=0,type='sine'){
  const t = context.currentTime + delay
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(startHz,t)
  oscillator.frequency.exponentialRampToValueAtTime(endHz,t+duration)
  envelope.gain.setValueAtTime(0,t)
  envelope.gain.linearRampToValueAtTime(level,t+0.004)
  envelope.gain.exponentialRampToValueAtTime(0.0001,t+duration)
  oscillator.connect(envelope).connect(master)
  oscillator.start(t)
  oscillator.stop(t+duration+0.01)
}

export function cue(event, strength=1){
  if(!context || muted) return
  if(event==='stair'){
    hit(95+Math.random()*40,45,.24*strength,.061)
    hit(700,311,.053*strength,.033,.007,'triangle')
  }else if(event==='land' || event==='impact'){
    hit(165,43,0.72*strength,0.24)
    hit(328,89,0.24*strength,0.11,0.028,'triangle')
    const count=event==='impact'?7:2
    for(let i=0;i<count;i++) hit(790+i*90,560,0.11*strength,0.067,0.04+i*.032,'triangle')
  } else if(event==='horn'){
    for(const hz of [447,565]) hit(hz,hz*.965,.23,.35,0,'triangle')
  } else if(event==='reward'){
    for(const hz of [1590,2420,4017]) hit(hz,hz*.995,.13,.39)
  } else if(event==='lift'){
    hit(300,880,.09,.135,0,'triangle')
  }
}

export function update(ride,playing,braking,pedalling){
  if(!context) return
  const t=context.currentTime
  const speed=playing?Math.min(1,ride.v/16):0
  const grip=ride.grounded?speed:0
  wind.filter.frequency.setTargetAtTime(240+450*speed,t,.08)
  wind.gain.setTargetAtTime(speed*speed*.41,t,.06)
  contact.filter.frequency.setTargetAtTime(95+160*speed,t,.03)
  contact.gain.setTargetAtTime(grip*(.52+.07*Math.sin(ride.d*11)),t,.025)
  friction.gain.setTargetAtTime(braking?grip*.44:0,t,.04)
  if(grip && !muted && t-lastTick>1/((pedalling?18:36)*grip)){
    hit(pedalling?780:1410,330,pedalling?.063:.027,.023,0,'triangle')
    lastTick=t
  }
}

