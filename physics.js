import { routes, clamp, tread, rampRise, rampRun } from './route.js'

const gravity = 9.81
const wheelbase = 1.20
const damp = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt))

function wheel() {
  return {compression: 0, velocity: 0, bump: 0, rotation: 0, spin: 0}
}

export function newRide(route = routes[0], d = 0) {
  return {
    route, d, x: 0, v: 7.5, inputTurn: 0, heading: route.at(d).yaw, steering: 0, bar: 0, lean: 0,
    slip: 0, skid: 0, brake: 0, lift: 0, duck: 0, pedal: 0, shake: 0, bump: 0,
    y: 0, vy: 0, hop: 0, grounded: true, takeoff: '', landing: 0,
    compression: 0, compressionVelocity: 0, grace: 0,
    front: wheel(), rear: wheel(), pitch: 0
  }
}

export function respawn(r) {
  Object.assign(r, newRide(r.route, r.d), {v: 4.3, grace: 0.65})
}

function turnBike(r, input, road, pitch, dt) {
  const levels = input.levels || {}
  const turn = input.turn || 0
  r.inputTurn = damp(r.inputTurn, turn, turn === 0 ? 23 : 17, dt)
  const steering = r.inputTurn
  // Follow the tangent a short distance ahead. Lateral placement stays with the rider.
  const look = r.route.at(r.d + r.v * 0.16)
  const desiredYaw = look.yaw + steering * clamp(3.7 / r.v, 0.18, 0.46)
  const follow = road.curve * r.v * 0.84
  const requested = follow + clamp((desiredYaw - r.heading) * 6, -2.5, 2.5)
  const targetBar = clamp(Math.atan(requested * wheelbase / r.v), -0.49, 0.49)
  r.bar = damp(r.bar, targetBar, 12 + (levels.bars || 0) * 2, dt)

  // Front grip supports steering and braking. Rear lock lets the frame rotate
  // into a turn while the velocity vector runs wide. Slip decays on release.
  const friction = (11.4 + (levels.tyres || 0) * 0.6) * (r.route.flight(r.d) ? 0.91 : 1)
  const frontGrip = friction * Math.sqrt(1 - (0.58 * r.brake) ** 2) * (1 - 0.19 * r.lift)
  const rearGrip = friction * (1 - 0.48 * r.skid - 0.11 * r.brake)
  const speedFactor = clamp((r.v - 3) / 8, 0, 1)
  const slipTarget = steering * r.skid * speedFactor * 0.38
  r.slip = damp(r.slip, slipTarget, r.skid > 0.2 ? 8 : 5.5, dt)
  const capacity = (frontGrip * 0.58 + rearGrip * 0.42) * Math.cos(pitch)
  const steeringRate = r.v * Math.tan(r.bar) / wheelbase
  const rate = clamp(steeringRate + r.slip * 1.9, -capacity / r.v, capacity / r.v)
  r.heading += rate * dt
  r.lean = damp(r.lean, clamp(Math.atan(rate * r.v / gravity), -0.72, 0.72), 7, dt)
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
  const dive = r.grounded ? r.brake * 0.046 * load : 0
  const squat = r.grounded ? r.lift * 0.026 + r.pedal * 0.005 : 0
  wheelResponse(r.front, r.route, d, r.d, r.v, load, r.grounded, dive, dt)
  const rearStart = r.rear.d ?? d - wheelSpacing
  r.rear.d = r.d - wheelSpacing
  wheelResponse(r.rear, r.route, rearStart, r.rear.d, r.v, 0.8, r.grounded, squat, dt, r.skid * 0.94)
  r.bump = r.front.bump
  r.compression = r.front.compression * 0.78 + r.rear.compression * 0.22
  r.compressionVelocity = r.front.velocity * 0.78 + r.rear.velocity * 0.22
  r.pitch = Math.atan((r.rear.compression - r.front.compression) / wheelbase)
  const impulse = r.front.bump + r.rear.bump * 0.52
  r.shake = damp(r.shake, 0, 30, dt) + impulse * 0.009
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
  const pitch = Math.atan(road.grade - (route.ramp(d) ? rampRise / rampRun : 0))
  if (r.grounded) {
    turnBike(r, input, road, pitch, dt)
    const drive = gravity * Math.sin(pitch) + r.pedal * 2.0
    const resistance = 0.28 + 0.011 * r.v * r.v + (flight ? 0.72 : 0) + r.skid * 4.3
    const brake = (9.4 + (levels.brakes || 0) * 1.15) * r.brake
    r.v = clamp(r.v + (drive - resistance - brake) * dt, 1.4, 16 + (levels.gears || 0))
  }
  // Frenet coordinates preserve the different inside/outside turn radii.
  const relative = r.heading - road.yaw
  const velocity = r.grounded ? r.v * Math.cos(pitch) : r.airSpeed
  const forward = velocity * Math.cos(relative) / Math.max(0.65, 1 - r.x * road.curve)
  r.d += Math.max(0.15, forward) * dt
  r.x += velocity * Math.sin(relative) * dt
  const next = route.at(r.d)
  if (r.grounded) {
    const lip = route.ramps.find(l => d < l && r.d >= l)
    if (r.hop > 0 || lip !== undefined) {
      r.takeoff = r.hop > 0 ? 'hop' : 'ramp'
      r.airSpeed = velocity
      r.vy = -r.v * Math.sin(pitch) + (r.hop > 0 ? 4.55 : 1.15)
      r.y = route.rampHeight(d)
      r.hop = 0
      r.grounded = false
    }
  }
  r.hop = Math.max(0, r.hop - dt)
  if (!r.grounded) {
    r.y += road.y - next.y + r.vy * dt - gravity * dt * dt / 2
    r.vy -= gravity * dt
    if (r.y <= route.rampHeight(r.d)) {
      r.landing = Math.max(0, -r.vy - next.grade * forward)
      r.front.velocity = Math.min(4.5, r.landing * 0.76)
      r.rear.velocity = Math.min(4.5, r.landing * 0.61)
      r.grounded = true
      r.y = r.vy = 0
    }
  }
  suspension(r, d, pitch, dt)
}
