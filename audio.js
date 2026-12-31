let context, master, wind, contact, friction, muted = false
let hub, treadNoise, scrape, rotor
let rearTick=0, lastPedal=0, chain, tire
let haptics=false, lastPulse=0, previousSkid=0
let ambience, pan, lastBird=0, lastDistance=0
const heard=new Set()

export function enableHaptics(mobile){
  haptics=mobile && typeof navigator.vibrate==='function'
}

function pulse(duration,priority=false){
  if(!haptics) return
  const now=performance.now()
  if(!priority && now-lastPulse<160) return
  navigator.vibrate(duration)
  lastPulse=now
}

export function surface(route,d,x=0){
  if(route.flight(d)) return 'steps'
  if(route.ramp(d)||route.sideDeck?.(d,x)) return 'ramp'
  if(route.id==='rooftop') return 'tile'
  const paved=route.id==='temple'
    ? d<76 || (d>=126 && d<232) || (d>=310 && d<403)
    : (d>=32 && d<82) || (d>=134 && d<204) || (d>=268 && d<320) || d>=354
  return paved?'stone':'concrete'
}

// Rolling noise centre frequency, level and joint spacing in metres.
const rolling={
  steps:[390,.17,.4], ramp:[310,.09,.2], tile:[460,.13,.6],
  stone:[650,.15,.26], concrete:[510,.08,1.8]
}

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

// Schedule repeated contacts on the audio clock so fast pawl clicks and
// tyre blocks stay evenly spaced even if a video frame arrives late.
function wheelLoop(teeth,decay,frequency,roughness){
  const rate=context.sampleRate
  const buffer=context.createBuffer(1,rate,rate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<teeth;i++){
    const start=Math.round((i+Math.random()*roughness)*rate/teeth)
    const strength=.52+.48*Math.random()
    const pitch=2*Math.PI*frequency*(.94+.12*Math.random())
    for(let j=0;j<rate*decay*6;j++){
      const t=j/rate
      const grit=Math.random()*2-1
      data[(start+j)%rate]+=strength*Math.exp(-t/decay)*
        (.51*grit+.32*Math.sin(t*pitch)+.17*Math.sin(t*pitch*1.76))
    }
  }
  const source=context.createBufferSource()
  source.buffer=buffer
  source.loop=true
  const gain=context.createGain()
  gain.gain.value=0
  source.connect(gain).connect(master)
  source.start()
  return (speed,volume,now)=>{
    source.playbackRate.setTargetAtTime(Math.max(.12,speed),now,.035)
    gain.gain.setTargetAtTime(volume,now,.025)
  }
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
    chain = band(buffer,3200,4)
    tire = band(buffer,710,2)
    hub=wheelLoop(92,.0017,2260,.035)
    treadNoise=wheelLoop(153,.0038,247,.32)
    scrape=wheelLoop(67,.005,653,.85)
    rotor=band(buffer,1380,19)
    ambience=band(buffer,730,.85)
    pan=context.createStereoPanner?.()
    if(pan) pan.connect(master)
  }
  context.resume().catch(()=>{})
}

export function toggle(){
  muted = !muted
  if(context) master.gain.setTargetAtTime(muted ? 0 : 0.44,context.currentTime,0.015)
  return muted
}

function hit(startHz,endHz,level,duration,delay=0,type='sine',output=master){
  const t = context.currentTime + delay
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(startHz,t)
  oscillator.frequency.exponentialRampToValueAtTime(endHz,t+duration)
  envelope.gain.setValueAtTime(0,t)
  envelope.gain.linearRampToValueAtTime(level,t+0.004)
  envelope.gain.exponentialRampToValueAtTime(0.0001,t+duration)
  oscillator.connect(envelope).connect(output)
  oscillator.start(t)
  oscillator.stop(t+duration+0.01)
}

export function cue(event, strength=1){
  if(event==='impact') pulse(strength<.6?38:[55,35,85],true)
  if(event==='land') pulse(15+Math.round(strength*34),true)
  if(event==='stair' && strength>.35) pulse(9)
  if(!context || muted) return
  if(event==='gate'){
    hit(985,990,.13,.22)
    hit(1480,1490,.085,.26,.065)
  }else if(event==='stair'){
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

function surroundings(ride,t,speed){
  const {route,d,x}=ride
  if(d<lastDistance) heard.clear()
  lastDistance=d
  const roof=route.id==='rooftop'
  const nearby=route.hazards.find(([at])=>at>d && at-d<19)
  const distance=nearby ? nearby[0]-d : 19
  const side=nearby ? nearby[1]-x : Math.sin(d*.12)*2
  const direction=Math.atan2(side,distance)*.75+route.at(d).yaw-ride.heading
  if(pan) pan.pan.setTargetAtTime(Math.sin(direction),t,.08)
  ambience.filter.frequency.setTargetAtTime(roof?495:820,t,.18)
  ambience.gain.setTargetAtTime((roof?.055:.035)+.018*Math.sin(d*.14),t,.2)
  if(muted) return
  const output=pan||master
  if(nearby && distance<Math.max(6,ride.v*.74) && !heard.has(nearby)){
    heard.add(nearby)
    if(nearby[2]==='dog'){
      for(const delay of [0,.23]){
        hit(485,212,.09,.13,delay,'sawtooth',output)
        hit(320,155,.11,.16,delay,'triangle',output)
      }
    }else if(nearby[2]==='cart'){
      hit(830,660,.046,.25,0,'triangle',output)
    }
  }
  if(t-lastBird>5+speed*3 && distance>12){
    lastBird=t
    hit(1980,2700,.035,.11,0,'sine',output)
    hit(2650,1750,.026,.14,.125,'sine',output)
  }
}

export function update(ride,playing,braking,pedalling){
  if(playing && ride.skid>.45 && previousSkid<=.45) pulse(24)
  previousSkid=playing?ride.skid:0
  if(!context) return
  const t=context.currentTime
  if(playing) surroundings(ride,t,Math.min(1,ride.v/16))
  else {
    ambience.gain.setTargetAtTime(0,t,.04)
    if(!ride.d) heard.clear()
  }
  const speed=playing?Math.min(1,ride.v/16):0
  const grip=ride.grounded?speed:0
  const gust=1+.12*Math.sin(ride.d*.41)+.06*Math.sin(ride.d*1.31)
  wind.filter.frequency.setTargetAtTime(240+450*speed*gust,t,.08)
  wind.gain.setTargetAtTime(speed*speed*.41*gust,t,.06)
  contact.filter.frequency.setTargetAtTime(95+160*speed,t,.03)
  contact.gain.setTargetAtTime(grip*(.52+.07*Math.sin(ride.d*11)),t,.025)
  const slip=ride.skid
  const ground=surface(ride.route,ride.d,ride.x)
  const [hz,level,spacing]=rolling[ground]
  const wheelSpeed=Math.abs(ride.rear.spin)*.36
  const loose=ground==='stone'||ground==='steps'
  hub(wheelSpeed/11,playing&&!pedalling?.105*Math.min(1,wheelSpeed/4):0,t)
  treadNoise(ride.v/10,grip*level*1.14*(1-.7*slip),t)
  scrape(ride.v/10,grip*slip*(loose?.38:.22),t)
  rotor.filter.frequency.setTargetAtTime(1180+speed*460+Math.sin(ride.d*2.8)*31,t,.025)
  rotor.gain.setTargetAtTime(grip*ride.brake*(.18+.21*slip),t,.035)
  friction.filter.frequency.setTargetAtTime(980+slip*1220+speed*365,t,.05)
  friction.gain.setTargetAtTime(grip*(.16*Math.max(ride.brake,braking?.35:0)+slip*.31),t,.04)
  tire.filter.frequency.setTargetAtTime(hz+speed*300,t,.045)
  tire.gain.setTargetAtTime(grip*level*(1+.38*Math.sin(ride.d*2*Math.PI/spacing)),t,.025)
  chain.gain.setTargetAtTime(grip*(pedalling?.048:.026),t,.025)
  if(!muted && grip && ride.rear.bump && t-rearTick>.065){
    hit(88,42,ride.rear.bump*.15,.095)
    rearTick=t
  }
  if(!muted && grip && pedalling && t-lastPedal>.43/(.45+speed)){
    hit(162,70,.07,.064,0,'triangle')
    lastPedal=t
  }
}
