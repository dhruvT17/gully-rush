import { routes, clamp, tread, rampRise, rampRun } from './route.js'

const gravity = 9.81
// A short, snappy bunny hop still clears a dog. Ramps keep their longer arc.
const hopGravity = 13.5
const wheelbase = 1.20
const damp = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt))

function wheel() {
  return {compression: 0, velocity: 0, bump: 0, rotation: 0, spin: 0}
}

export function newRide(route = routes[0], d = 0) {
  return {
    route, d, x: 0, v: 7.5, inputTurn: 0, heading: route.at(d).yaw, steering: 0, bar: 0, lean: 0,
    slip: 0, drift: 0, skid: 0, brake: 0, lift: 0, duck: 0, pedal: 0, shake: 0, bump: 0,
    y: 0, vy: 0, hop: 0, lipGrace: 0, grounded: true, takeoff: '', landing: 0, airGravity: gravity, airSpeed: 0, missedGap: false,
    compression: 0, compressionVelocity: 0, grace: 0,
    vibration:0, roadFeel:0, crank:0, effort:0, front: wheel(), rear: wheel(), pitch: 0, frontLoad: .47, rollRate: 0
  }
}

export function respawn(r) {
  // A missed ramp or wall strike over a void must restart on solid pavement.
  const landing = r.route.gap?.(r.d)
  Object.assign(r, newRide(r.route, landing ? landing[1] + .5 : r.d), {v: 4.3, grace: 0.65})
}

function turnBike(r, input, road, pitch, dt) {
  const levels = input.levels || {}
  const turn = clamp(input.turn || 0,-1,1)
  // Short corrections use less lock. Reversing or releasing clears it quickly.
  const releasing = turn === 0 || turn * r.inputTurn < 0
  r.inputTurn = damp(r.inputTurn, turn, releasing ? 31 : 15, dt)
  const steering = r.inputTurn * (0.52 + 0.48 * Math.abs(r.inputTurn))
  // Follow the tangent a short distance ahead. Lateral placement stays with the rider.
  const look = r.route.at(r.d + r.v * 0.16)
  // Ease off outward lock as the predicted contact patch nears the kerb.
  // Keep full authority when steering away. This does not move the bike sideways.
  const half = Math.max(.5,Math.min(look.width,road.width)*.5-.32)
  // Line up before takeoff. Once airborne the bike cannot steer its velocity.
  const gap = r.route.gaps?.find(([lip]) => lip >= r.d && lip-r.d < r.v*.85)
  const approach = gap ? clamp(1-(gap[0]-r.d)/(r.v*.85),0,1) : 0
  const predicted = r.x + Math.sin(r.heading-road.yaw)*r.v*(.22+.55*approach)
  const pressure = clamp((Math.abs(predicted)/half-.69+.34*approach)/(.31+.34*approach),0,1)
  const outside = Math.sign(predicted)
  const lock = steering*outside>0 ? 1-.78*pressure : 1
  const release = 1-Math.min(1,Math.abs(steering)*2)
  const recover = outside*pressure*(.68+release*.65)*(1-.8*r.skid)
  // Leave some of the curvature to the rider. Neutral input runs wide on
  // tight bends, even at coasting speed. Straight-line centring is unchanged.
  const bend = road.curve*r.v*Math.cos(pitch)
  const guide = input.assist ? look.yaw : look.yaw - clamp(bend*.16,-.19,.19)
  const desiredYaw = guide + steering*lock*(1-.85*approach*approach)*clamp(3.7/r.v,.18,.46) - recover/Math.max(5,r.v)
  // Curvature is measured on the horizontal centreline. Preview provides
  // most of the required yaw, so adding the entire turn rate again would
  // drag the bike into the inside wall at a walking pace.
  const follow = bend * (input.assist ? .33 : .08)
  const requested = follow + clamp((desiredYaw - r.heading) * 6, -2.5, 2.5)
  const targetBar = clamp(Math.atan(requested * wheelbase / r.v), -0.49, 0.49)
  const response = releasing ? 19 : 12
  r.bar = damp(r.bar, targetBar, response + (levels.bars || 0) * 2, dt)

  // Front grip supports steering and braking. Rear lock lets the frame rotate
  // into a turn while the velocity vector runs wide. Slip decays on release.
  const friction = (11.4 + (levels.tyres || 0) * 0.6) * (r.route.flight(r.d) ? 0.91 : 1)
  // Approximate the rider shifting forward under deceleration and leaning back
  // for a manual. Effective height accounts for the rider bracing on the bars.
  const decel = (9.4 + (levels.brakes || 0) * 1.15) * r.brake + 4.3 * r.skid - 2 * r.pedal
  const transfer = .34 * decel / (wheelbase * gravity * Math.cos(pitch))
  r.frontLoad = damp(r.frontLoad, clamp(.47 + transfer - .32 * r.lift, .12, .83), 11, dt)
  const frontGrip = friction * Math.sqrt(1 - (.66 * r.brake) ** 2) * (1 - .34 * r.lift)
  const rearGrip = friction * (1 - .56 * r.skid - .13 * r.brake)
  const speedFactor = clamp((r.v - 3) / 8, 0, 1)
  const slipTarget = steering * r.skid * speedFactor * 0.38
  r.slip = damp(r.slip, slipTarget, r.skid > 0.2 ? 8 : 5.5, dt)
  // Under hard braking the front tyre has less grip available to turn.
  // The rear can still contribute until a skid unloads it.
  const capacity = (frontGrip * r.frontLoad + rearGrip * (1 - r.frontLoad)) * Math.cos(pitch)
  const brakingLoad = r.brake * (1 - .3*r.skid)
  const cornerGrip = capacity * Math.sqrt(1 - .28*brakingLoad**2)
  const steeringRate = r.v * Math.tan(r.bar) / wheelbase
  const demand = steeringRate + r.slip * 1.9
  // A tilted contact patch supports inward cornering under rear-wheel slip.
  const cross=(r.route.bank(r.d,r.x-.02)-r.route.bank(r.d,r.x+.02))/.04
  const support=gravity*cross/Math.hypot(1,cross)
  const limit = Math.max(2,cornerGrip+support*Math.sign(demand)*.56)/r.v
  // Blend into the grip limit so a brake tap does not snap the frame.
  const blend = clamp((Math.abs(demand) / limit - .8) / .4, 0, 1)
  const rate = Math.sign(demand) * Math.min(limit, Math.abs(demand) - .2*limit*blend**2)
  // Understeer leaves the contact patch travelling wider than the bars point.
  // Restore grip gradually when the rider eases off the brake or unwinds lock.
  const excess=clamp((demand-rate)*.034,-.072,.072)
  r.drift=damp(r.drift,excess,excess?9:6,dt)
  r.heading += rate * dt
  // Critically damped bank response keeps one-tick corrections from snapping
  // the bars and camera. The target follows actual lateral acceleration.
  const bank = clamp(Math.atan(rate * r.v / gravity), -0.72, 0.72)
  r.rollRate += ((bank - r.lean) * 225 - 30 * r.rollRate) * dt
  r.lean += r.rollRate * dt
  r.steering = damp(r.steering, clamp(r.bar * 2.1 + r.lean * 0.43 - r.slip * 0.55, -1, 1), 13, dt)
}

function wheelResponse(wheel, route, start, end, speed, load, contact, target, dt, lock = 0) {
  wheel.bump = 0
  const stairs = route.flight(start)
  if (contact && stairs) {
    const before = Math.floor((start - stairs.start) / tread)
    const after = Math.floor((end - stairs.start) / tread)
    if (after > before) {
      wheel.bump = clamp(speed / 12, 0.25, 1) * load
      wheel.velocity += 0.54 * wheel.bump
    }
  }
  // Damped spring for each axle. Impacts reach the rear after one wheelbase.
  wheel.velocity += (350 * (target - wheel.compression) - 30 * wheel.velocity) * dt
  wheel.compression = clamp(wheel.compression + wheel.velocity * dt, 0, 0.14)
  if (contact) wheel.spin = speed * (1 - lock) / 0.37
  wheel.rotation += wheel.spin * dt
}

function suspension(r, d, pitch, dt) {
  const wheelSpacing = wheelbase * Math.cos(pitch)
  const load = 1 - 0.82 * r.lift
  const dive = r.grounded ? Math.max(0, r.frontLoad - .47) * .16 * load : 0
  const squat = r.grounded ? r.lift * 0.026 + r.pedal * 0.005 : 0
  wheelResponse(r.front, r.route, d, r.d, r.v, load, r.grounded, dive, dt)
  const rearStart = r.rear.d ?? d - wheelSpacing
  r.rear.d = r.d - wheelSpacing
  wheelResponse(r.rear, r.route, rearStart, r.rear.d, r.v, 0.8, r.grounded, squat, dt, r.skid * 0.94)
  r.bump = r.front.bump
  r.compression = r.front.compression * 0.78 + r.rear.compression * 0.22
  r.compressionVelocity = r.front.velocity * 0.78 + r.rear.velocity * 0.22
  r.pitch = Math.atan((r.rear.compression - r.front.compression) / wheelbase)
  // A signed, damped impact signal avoids accumulating a constant upward offset.
  const impulse=r.front.bump+.42*r.rear.bump
  r.shake = damp(r.shake,0,44,dt)+impulse*.014
  r.vibration = (r.vibration||0)*Math.exp(-dt*12)+impulse*.003
  r.roadFeel = r.grounded ? Math.sin(r.d*2*Math.PI/tread)*Math.min(.011,r.vibration) : 0
  r.crank = ((r.crank||0)+r.pedal*dt*(5.2+r.v*.34))%(Math.PI*2)
  r.effort = damp(r.effort||0,r.pedal,9,dt)
}

export function step(r, input, dt) {
  const {route, d} = r
  const road = route.at(d)
  const levels = input.levels || {}
  r.grace = Math.max(0, r.grace - dt)
  r.landing = 0
  r.takeoff = ''
  r.pedal = Number(Boolean(input.pedal && !input.brake))
  r.brake = damp(r.brake, Number(Boolean(input.brake)), 15, dt)
  r.duck = damp(r.duck, input.duck ? 1 : 0, 10, dt)
  r.lift = damp(r.lift, input.lift && r.grounded && !input.brake && !input.duck ? 1 : 0, 7, dt)
  const drifting = input.skid && input.turn && r.grounded && r.v > 4.5
  r.skid = damp(r.skid, drifting ? 1 : 0, drifting ? 9 : 6, dt)
  const flight = route.flight(d)
  const deck = route.sideDeck(d,r.x)
  const lateral=Math.sin(r.heading-road.yaw-r.drift)*.05
  const bankGrade=(route.bank(d+.05,r.x+lateral)-route.bank(d-.05,r.x-lateral))/.1
  const pitch = Math.atan(road.grade - bankGrade - (deck?.rise ?? (route.ramp(d) ? rampRise : 0))/(deck?.run ?? rampRun))
  if (r.grounded) {
    turnBike(r, input, road, pitch, dt)
    const effort = r.pedal * (2.45 - .075 * r.v)
    const drive = gravity * Math.sin(pitch) + effort
    const rolling = flight ? .72 : .24
    const drag = (.011 - .002*r.duck)*r.v*r.v
    const resistance = rolling + drag + r.skid * 4.3
    const brake = (9.4 + (levels.brakes || 0) * 1.15) * r.brake
    const maximum=16+(levels.gears || 0)
    r.v = clamp(r.v + (drive - resistance - brake) * dt, .35, maximum)
  }
  // Frenet coordinates preserve the different inside/outside turn radii.
  const relative = r.heading - road.yaw - r.drift
  const velocity = r.grounded ? r.v * Math.cos(pitch) : r.airSpeed
  const forward = velocity * Math.cos(relative) / Math.max(0.65, 1 - r.x * road.curve)
  r.d += Math.max(0, forward) * dt
  r.x += velocity * Math.sin(relative) * dt
  const next = route.at(r.d)
  if (r.grounded) {
    const lip = deck && r.d >= deck.lip ? deck.lip : route.ramps.find(l => d < l && r.d >= l)
    if (r.hop > 0 || lip !== undefined) {
      r.takeoff = r.hop > 0 ? 'hop' : 'ramp'
      r.lipGrace = deck && !r.hop ? .075 : 0
      r.airGravity = r.hop > 0 ? hopGravity : gravity
      // Angle the outside lip toward the landing chord, then fly ballistically.
      if(deck && !r.hop){
        const reach=clamp(velocity*(.4+.025*velocity),2,14)
        const from=route.at(r.d,r.x)
        const to=route.at(r.d+reach,r.x*.48)
        const angle=Math.atan2(to.x-from.x,from.z-to.z)-next.yaw
        r.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))
      }
      r.airSpeed = velocity
      r.vy = -r.v * Math.sin(pitch) + (r.hop > 0 ? 4.55 : deck ? .38 : 1.15)
      r.y = route.rampHeight(d,r.x)
      r.hop = 0
      r.grounded = false
    }
  }
  // Accept a slightly late hop on optional decks only. Mandatory gap
  // trajectories stay predictable and a manual hop cannot be chained.
  if(!r.grounded && r.lipGrace>0 && r.hop>0){
    r.vy+=4.55-.38
    r.airGravity=hopGravity
    r.lipGrace=r.hop=0
  }
  r.lipGrace=Math.max(0,r.lipGrace-dt)
  r.hop = Math.max(0, r.hop - dt)
  if (!r.grounded) {
    r.y += road.y - next.y + r.vy * dt - r.airGravity * dt * dt / 2
    r.vy -= r.airGravity * dt
    // Keep orientation responsive while airborne, but preserve the launch
    // vector until the tyres touch down.
    r.bar = damp(r.bar, .21 * (input.turn || 0), 8, dt)
    r.steering = damp(r.steering, r.bar * 2, 6, dt)
    r.rollRate = damp(r.rollRate, 0, 12, dt)
    r.lean = damp(r.lean, .22*(input.turn || 0), 5, dt)
    r.slip = damp(r.slip, 0, 5, dt)
    if (r.y <= route.rampHeight(r.d,r.x)) {
      if (route.gap?.(r.d)) {
        r.missedGap = true
        return
      }
      r.landing = Math.max(0, -r.vy - next.grade * forward)
      // Project touchdown velocity onto the landing slope. Limit how much
      // vertical energy becomes speed, and absorb hard impacts in the tyres.
      const tangent = (r.airSpeed - next.grade * r.vy) / Math.hypot(1, next.grade)
      r.v = clamp(Math.min(r.v + .45, tangent) - Math.max(0, r.landing - 2) * .11, 1.4, 16 + (levels.gears || 0))
      r.front.velocity = Math.min(3.3, r.landing * .57)
      r.rear.velocity = Math.min(3, r.landing * .46)
      r.lipGrace=0
      r.grounded = true
      r.y = r.vy = 0
    }
  }
  if (r.grounded && route.gap?.(r.d)) r.missedGap = true
  suspension(r, d, pitch, dt)
}
