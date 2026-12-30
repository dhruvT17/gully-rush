// World units are metres, seconds and radians. The route advances along -Z.
export const path = distance => 5 * Math.sin(distance / 22)
export const ground = distance => -0.095 * distance + 1.5 * Math.sin(distance / 19)
export const ramps = [104, 242, 380]

const roadSlope = distance => -0.095 + 1.5 / 19 * Math.cos(distance / 19)
const roadHeading = distance => Math.atan(5 / 22 * Math.cos(distance / 22))
const rampLength = 3
const rampRise = 0.55
const rampSlope = rampRise / rampLength
const gravity = 9.81
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function rampHeight(distance) {
  for (const lip of ramps) {
    const run = distance - (lip - rampLength)
    if (run >= 0 && run < rampLength) return run * rampSlope
  }
  return 0
}

export function newRide() {
  return {
    d: 0, x: path(0), v: 8, heading: roadHeading(0), steering: 0,
    y: 0, vy: 0, hop: 0, grounded: true, takeoff: '', landing: 0,
    compression: 0, compressionVelocity: 0
  }
}

export function respawn(ride) {
  const {d} = ride
  Object.assign(ride, newRide(), {d, x: path(d), heading: roadHeading(d), v: 4.5})
}

function steer(ride, input, dt) {
  const skid = input.skid && ride.v > 5
  // Relax toward the road direction on release, leaving the rider to finish the turn.
  const angleLimit = Math.min(0.54, Math.atan(5.4 / ride.v))
  const assist = roadHeading(ride.d) * 0.38
  const target = assist + input.turn * angleLimit * (skid ? 1.18 : 1)
  const grip = (input.brake ? 9 : 11) + (input.levels?.tyres ?? 0) * 0.8
  const maxTurn = Math.min(2.4, grip / ride.v) * (skid ? 1.38 : 1) * dt
  const change = (target - ride.heading) * (1 - Math.exp(-(10 + (input.levels?.bars ?? 0)*2) * dt))
  ride.heading += clamp(change, -maxTurn, maxTurn)
  const lean = (ride.heading - assist) / angleLimit
  ride.steering += (clamp(lean, -1, 1) - ride.steering) * (1 - Math.exp(-13 * dt))
}

function launch(ride, kind, height, verticalSpeed) {
  ride.grounded = false
  ride.takeoff = kind
  ride.y = height
  ride.vy = verticalSpeed
}

function fly(ride, startD, dt, forwardSpeed) {
  // Integrate in world space so the bike does not follow a changing slope midair.
  const altitude = ground(startD) + ride.y + ride.vy * dt - gravity * dt * dt / 2
  ride.vy -= gravity * dt
  ride.y = altitude - ground(ride.d)
  const surface = rampHeight(ride.d)
  if (ride.y > surface) return
  const slope = roadSlope(ride.d) + (surface > 0 ? rampSlope : 0)
  ride.landing = Math.max(0, forwardSpeed * slope - ride.vy)
  ride.compressionVelocity = Math.min(4.6, ride.landing * 0.8)
  ride.grounded = true
  ride.vy = 0
  ride.y = 0
}

// Call at 120 Hz. takeoff and landing describe the current step only.
export function step(ride, input, dt) {
  ride.takeoff = ''
  ride.landing = 0
  const startD = ride.d
  const ramp = rampHeight(startD)
  const slope = roadSlope(startD) + (ramp > 0 ? rampSlope : 0)
  if (ride.grounded) {
    steer(ride, input, dt)
    const downhill = -gravity * slope * Math.cos(ride.heading)
    const drag = 0.16 + 0.0052 * ride.v ** 2
    const brakeForce = 7.8 + (input.levels?.brakes ?? 0) * 1.1
    const drive = input.brake ? -brakeForce : input.pedal ? 2.65 : 0
    const skidDrag = input.skid && ride.v > 5 ? 3.4 : 0
    ride.v = clamp(ride.v + (downhill + drive - drag - skidDrag) * dt, 1.2, 16 + (input.levels?.gears ?? 0))
  }

  const forwardSpeed = ride.v * Math.cos(ride.heading)
  ride.x += ride.v * Math.sin(ride.heading) * dt
  ride.d += forwardSpeed * dt
  if (ride.grounded && ride.hop > 0) {
    launch(ride, 'hop', ramp, forwardSpeed * slope + 4.15)
    ride.hop = 0
  }
  ride.hop = Math.max(0, ride.hop - dt)

  if (ride.grounded) {
    for (const lip of ramps) {
      if (startD < lip && ride.d >= lip) {
        // Only the part of this step beyond the lip is airborne.
        launch(ride, 'ramp', rampRise, forwardSpeed * (roadSlope(lip) + rampSlope))
        fly(ride, lip, (ride.d - lip) / forwardSpeed, forwardSpeed)
        break
      }
    }
  } else {
    fly(ride, startD, dt, forwardSpeed)
  }

  // Damped fork travel also gives a small, progressive dive under braking.
  const dive = ride.grounded && input.brake ? 0.035 : 0
  const force = 325 * (dive - ride.compression) - 28 * ride.compressionVelocity
  ride.compressionVelocity += force * dt
  ride.compression = clamp(ride.compression + ride.compressionVelocity * dt, 0, 0.13)
}
