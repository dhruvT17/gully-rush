import assert from 'node:assert/strict'
import {ground, newRide, path, rampHeight, ramps, respawn, step} from './physics.js'

const dt = 1 / 120
const coasting = {turn: 0}

for (const v of [3, 9, 16]) {
  for (const lip of ramps) {
    const ride = {...newRide(), d: lip - 4, v}
    let launches = 0
    let landings = 0
    let previous = ground(ride.d)
    for (let i = 0; i < 800; i++) {
      step(ride, coasting, dt)
      const height = ground(ride.d) + Math.max(ride.y, rampHeight(ride.d))
      assert.ok(Math.abs(height - previous) < 0.08, 'Vertical discontinuity near ramp')
      previous = height
      if (ride.takeoff) {
        assert.equal(ride.takeoff, 'ramp')
        assert.ok(!ride.grounded)
        launches++
      }
      if (ride.landing) {
        assert.ok(ride.grounded && ride.compression > 0)
        landings++
      }
      if (ride.d > lip + 25) break
    }
    assert.equal(launches, 1)
    assert.equal(landings, 1)
  }
}

const jump = {...newRide(), hop: 0.1}
step(jump, coasting, dt)
assert.equal(jump.takeoff, 'hop')
const initialHeading = jump.heading
let peak = 0
for (let i = 0; i < 120 && !jump.grounded; i++) {
  step(jump, {turn: 1, brake: true}, dt)
  assert.equal(jump.heading, initialHeading)
  peak = Math.max(peak, jump.y)
}
assert.ok(jump.grounded && jump.landing > 0 && peak > 0.57)
respawn(jump)
assert.equal(jump.compressionVelocity, 0)
assert.equal(jump.x, path(jump.d))

const stopped = {...newRide(), v: 16}
for (let i = 0; i < 120; i++) step(stopped, {turn: 0, brake: true, pedal: true}, dt)
assert.ok(stopped.v < 9 && stopped.v > 5)
assert.ok(stopped.compression > 0)

// Simulate the existing lane, obstacle positions, collision costs and finish timer.
function run(steer, pedal) {
  const ride = newRide()
  let penalty = 0
  let time = 0
  let hazard = 0
  let hits = 0
  let maxOffset = 0
  let turn = 0
  let tick = 0
  while (ride.d < 480 && time + penalty < 60) {
    // Sample keyboard commands every 0.2 s. Aim to the right of centre crates.
    if (steer && tick % 24 === 0) {
      const ahead = ride.d + Math.max(2, ride.v * 0.3)
      let target = path(ahead)
      for (const crate of [175, 445]) {
        target += 1.4 * Math.exp(-((ahead - crate) ** 2) / 85)
      }
      const error = Math.atan2(target - ride.x, ahead - ride.d) - ride.heading
      turn = Math.abs(error) < 0.02 ? 0 : Math.sign(error)
    }
    const remaining = 40 + 45 * hazard - ride.d
    if (steer && hazard % 2 === 0 && remaining > 0 && remaining < ride.v * 0.42 && ride.grounded) {
      ride.hop = 0.1
    }
    step(ride, {turn, pedal}, dt)
    const offset = Math.abs(ride.x - path(ride.d))
    maxOffset = Math.max(maxOffset, offset)
    if (offset > 2.8) {
      penalty += 8
      hits++
      respawn(ride)
    }
    if (hazard < 10 && ride.d >= 40 + 45 * hazard) {
      const dog = hazard % 2 === 0
      const center = path(40 + 45 * hazard) + [0, 1.4, -1.4][hazard % 3]
      if (Math.abs(ride.x - center) < (dog ? 0.68 : 0.84) && (!dog || ride.y <= 0.57)) {
        penalty += dog ? 3 : 8
        hits++
        respawn(ride)
      }
      hazard++
    }
    time += dt
    tick++
  }
  console.log({steer, pedal, time, penalty, hits, maxOffset, distance: ride.d})
  if (steer) assert.equal(hits, 0)
  return ride.d >= 480 && time + penalty < 60
}
assert.equal(run(false, false), false)
assert.equal(run(false, true), false)
assert.equal(run(true, false), true)
assert.equal(run(true, true), true)

