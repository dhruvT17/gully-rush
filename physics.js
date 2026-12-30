export const path = distance => 5 * Math.sin(distance / 22)
export const ground = distance => -0.095 * distance + 1.5 * Math.sin(distance / 19)
export const ramps = [104, 242, 380]

export function newRide() {
  return { d: 0, x: 0, v: 8, y: 0, vy: 0, steering: 0, compression: 0, hop: 0 }
}

// Integrate at 120 Hz. Distances are in metres and velocity is in m/s.
export function step(ride, input, dt) {
  const {d, v, y} = ride
  const grade = (ground(d) - ground(d + 1))
  const drag = 0.22 + 0.006 * v * v
  const drive = input.pedal ? 2.6 : 0
  const brake = input.brake ? 7 : 0
  if (!y) {
    const acceleration = 9.81 * grade + drive - drag - brake
    ride.v = Math.min(16, Math.max(1.5, v + acceleration * dt))
  }
  const response = y ? 2 : 9
  ride.steering += (input.turn - ride.steering) * (1 - Math.exp(-response * dt))
  const grip = Math.min(1, 10 / Math.max(1, v))
  ride.x += ride.steering * 5.4 * grip * (y ? 0.5 : 1) * dt
  ride.d += ride.v * dt
  ride.compression *= Math.exp(-12 * dt)
  if (ride.hop > 0 && !y) {
    ride.vy = 5.2
    ride.hop = 0
  }
  ride.hop = Math.max(0, ride.hop - dt)
  for (const lip of ramps) {
    if (d < lip && ride.d >= lip && !y) {
      ride.y = 0.55
      ride.vy = ride.v * 0.18
    }
  }
  if (ride.vy || ride.y) {
    ride.vy -= 14 * dt
    ride.y = Math.max(0, ride.y + ride.vy * dt)
    if (!ride.y) {
      ride.compression = Math.min(0.09, -ride.vy * 0.014)
      ride.vy = 0
    }
  }
}

export function rampHeight(distance) {
  for (const lip of ramps) {
    if (distance >= lip - 3 && distance < lip) return (distance - lip + 3) * 0.55 / 3
  }
  return 0
}
