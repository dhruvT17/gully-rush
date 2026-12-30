import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 })
const models = new Map()
const sides = [-1, 1]
const wood = 0x854128, honey = 0xcd7c3c, dark = 0x3c201b, brass = 0xf8af35
const cream = 0xffedbf, red = 0xcb3522, teal = 0x087370
const tau = Math.PI * 2
const up = new T.Vector3(0, 1, 0)

// Batch each rigid part once. Cloned obstacles share its geometry and material.
class Part {
  pieces = []

  add(geometry, color, position, rotation = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.deleteAttribute('uv')
    const rgb = new T.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    this.pieces.push(g.translate(...position))
  }

  box(color, at, size, rotation) {
    this.add(new T.BoxGeometry(...size), color, at, rotation)
  }

  oval(color, at, size, tilt = 0) {
    this.add(new T.SphereGeometry(1, 10, 7).scale(...size), color, at, [0, 0, tilt])
  }

  rod(color, start, end, radius, tip = radius, segments = 10) {
    const a = new T.Vector3(...start)
    const b = new T.Vector3(...end)
    const segment = new T.CylinderGeometry(tip, radius, a.distanceTo(b), segments)
    const direction = b.clone().sub(a).normalize()
    segment.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, direction))
    this.add(segment, color, a.lerp(b, 0.5).toArray())
  }

  ring(color, at, radius, tube, rotation) {
    this.add(new T.TorusGeometry(radius, tube, 6, 24), color, at, rotation)
  }

  attach(parent, name, at = [0, 0, 0]) {
    const mesh = new T.Mesh(mergeGeometries(this.pieces), material)
    mesh.name = name
    mesh.position.set(...at)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}

function makeCrate(root) {
  const part = new Part()
  part.box(dark, [0, 0.4, 0], [0.68, 0.73, 0.68])
  for (let i = 0; i < 6; i++) {
    const offset = (i - 2.5) * 0.113
    const color = [0x98542f, 0xba6d37, 0x9c572b][i % 3]
    part.box(color, [offset, 0.765, 0], [0.107, 0.054, 0.69])
    for (const side of sides) {
      part.box(color, [offset, 0.4, side * 0.343], [0.107, 0.7, 0.024])
      part.box(color, [side * 0.343, 0.4, offset], [0.024, 0.7, 0.107])
      part.box(wood, [offset + 0.029, 0.36 + 0.05 * (i % 3), side * 0.356], [0.006, 0.35, 0.002])
    }
  }
  for (const side of sides) {
    part.box(honey, [0, 0.4, side * 0.372], [0.8, 0.1, 0.036], [0, 0, -0.78])
    part.box(honey, [side * 0.372, 0.4, 0], [0.036, 0.1, 0.8], [-0.78, 0, 0])
    for (const end of sides) {
      part.box(honey, [side * 0.35, 0.4, end * 0.35], [0.094, 0.8, 0.094])
      for (const y of [0.055, 0.745]) {
        part.box(0x674237, [side * 0.35, y, end * 0.35], [0.102, 0.11, 0.102])
        part.rod(brass, [side * 0.35, y, end * 0.395], [side * 0.35, y, end * 0.411], 0.018)
      }
    }
    for (const y of [0.05, 0.75]) {
      part.box(0xbb6833, [0, y, side * 0.368], [0.68, 0.1, 0.054])
      part.box(0xbb6833, [side * 0.368, y, 0], [0.054, 0.1, 0.68])
    }
  }
  part.attach(root, 'Braced timber')
}

function flower(part, x, y, z, radius, color) {
  for (let i = 0; i < 8; i++) {
    const angle = i * tau / 8
    const dx = Math.cos(angle) * radius
    const dy = Math.sin(angle) * radius
    part.rod(i % 2 ? color : cream, [x, y, z], [x + dx, y + dy, z], 0.008, radius * 0.2, 5)
  }
  part.rod(brass, [x, y, z], [x, y, z + 0.025], radius * 0.25)
}

function makeCart(root) {
  const part = new Part()
  part.box(teal, [0, 0.61, 0], [0.94, 0.43, 1.64])
  for (const y of [0.41, 0.81]) part.box(wood, [0, y, 0], [1, 0.074, 1.72])
  for (const x of [-0.32, 0, 0.32]) flower(part, x, 0.61, 0.842, 0.12, red)
  for (const side of sides) {
    const x = 0.537 * side
    for (const z of [-0.48, 0.48]) {
      part.ring(dark, [x, 0.335, z], 0.308, 0.027, [0, Math.PI / 2, 0])
      part.ring(honey, [x, 0.335, z], 0.278, 0.017, [0, Math.PI / 2, 0])
      part.rod(brass, [x - 0.05, 0.335, z], [x + 0.05, 0.335, z], 0.055)
      for (let i = 0; i < 6; i++) {
        const dy = Math.cos(i * Math.PI / 6) * 0.28
        const dz = Math.sin(i * Math.PI / 6) * 0.28
        part.rod(wood, [x, 0.335 - dy, z - dz], [x, 0.335 + dy, z + dz], 0.013)
      }
    }
    for (const end of sides) {
      const px = side * 0.436, pz = end * 0.76
      part.box(wood, [px, 1.13, pz], [0.068, 1.5, 0.068])
      for (const y of [0.575, 1.63, 1.68]) {
        part.rod(brass, [px, y, pz], [px, y + 0.022, pz], 0.057)
      }
    }
    part.rod(brass, [side * 0.34, 1.84, 0.8], [side * 0.34, 1.55, 0.8], 0.008)
    part.rod(brass, [side * 0.34, 1.55, 0.8], [side * 0.34, 1.44, 0.8], 0.032, 0.072)
    part.oval(dark, [side * 0.34, 1.43, 0.8], [0.022, 0.022, 0.022])
    for (let i = 0; i < 9; i++) {
      const color = i % 2 ? cream : red
      const px = (i - 4) * 0.132
      part.box(color, [px, 1.93, side * 0.47], [0.133, 0.044, 0.983], [side * 0.29, 0, 0])
      part.oval(color, [px, 1.764, side * 0.94], [0.067, 0.088, 0.024])
    }
  }
  for (let row = 0; row < 3; row++) {
    const z = 0.49 - row * 0.49
    for (const side of sides) {
      const x = side * 0.203
      part.rod(honey, [x, 0.839, z], [x, 0.953, z], 0.135, 0.195)
      part.ring(0x72331d, [x, 0.95, z], 0.19, 0.016, [Math.PI / 2, 0, 0])
      const fruit = side === 1 ? 0xffac0d : row === 1 ? 0x94b437 : 0xdd2616
      for (let i = 0; i < 7; i++) {
        const angle = i * tau / 6
        const radius = i === 6 ? 0 : 0.12
        const at = [x + radius * Math.cos(angle), i === 6 ? 1.04 : 0.98, z + radius * Math.sin(angle)]
        part.add(new T.IcosahedronGeometry(0.064, 1), fruit, at)
      }
    }
  }
  part.attach(root, 'Flower cart')
}

function makeFinish(root) {
  const part = new Part()
  part.box(0xd9ab77, [0, 1.52, -0.28], [3.55, 3.04, 0.42])
  part.box(dark, [0, 1.26, 0], [2.58, 2.52, 0.18])
  for (const side of sides) {
    const x = side * 1.29
    part.box(teal, [x, 1.39, 0.1], [0.28, 2.78, 0.3])
    for (const y of [0.18, 0.31, 2.32, 2.42, 2.53]) {
      part.box(y === 0.31 || y === 2.42 ? brass : wood, [x, y, 0.11], [0.38, 0.078, 0.37])
    }
    for (let i = 0; i < 6; i++) {
      part.box(i % 2 ? 0x035e61 : 0x095558, [side * (0.095 + 0.19 * i), 1.22, 0.12], [0.184, 2.44, 0.08])
    }
    for (const y of [0.3, 1.94]) {
      part.box(wood, [side * 0.58, y, 0.18], [1.11, 0.11, 0.062])
      for (const dx of [0.17, 0.97]) part.oval(brass, [side * dx, y, 0.215], [0.034, 0.034, 0.018])
    }
    flower(part, x, 1.08, 0.265, 0.115, red)
    for (let i = 0; i <= 26; i++) {
      const t = i / 26
      const px = t * x
      const py = 2.6 - 0.42 * Math.sin(Math.PI * t)
      part.add(new T.IcosahedronGeometry(0.077, 0), i % 5 ? 0xff9a09 : red, [px, py, 0.36])
      if (i % 3 === 1) part.oval(0x506829, [px, py - 0.08, 0.32], [0.025, 0.082, 0.021], 0.28)
    }
  }
  part.box(wood, [0, 2.74, 0.1], [3.11, 0.33, 0.47])
  part.box(teal, [0, 2.77, 0.33], [3.07, 0.19, 0.09])
  part.box(0x59302a, [0, 2.99, 0.09], [3.6, 0.14, 0.86])
  part.box(0xc48750, [0, 0.055, 0.27], [2.85, 0.11, 0.7])
  part.attach(root, 'Marigold delivery door')
}

function makeDog(root) {
  const tan = 0xd6843c, coat = 0xbb6128, white = 0xffddab, black = 0x21191b
  const body = new Part()
  body.oval(tan, [-0.03, 0.404, 0], [0.282, 0.112, 0.095], -0.03)
  body.oval(tan, [0.125, 0.386, 0], [0.154, 0.145, 0.109])
  body.oval(white, [0.173, 0.37, 0], [0.108, 0.129, 0.091])
  body.oval(tan, [-0.215, 0.407, 0], [0.114, 0.105, 0.103])
  body.oval(tan, [0.206, 0.491, 0], [0.103, 0.165, 0.091], -0.57)
  body.oval(white, [0.25, 0.464, 0], [0.062, 0.139, 0.07], -0.48)
  body.rod(teal, [0.232, 0.521, 0], [0.253, 0.55, 0], 0.095, 0.093)
  body.oval(brass, [0.312, 0.463, 0], [0.018, 0.024, 0.018])
  const torso = body.attach(root, 'Chest')

  const head = new Part()
  head.oval(tan, [0, 0, 0], [0.109, 0.103, 0.1])
  head.oval(white, [0.06, -0.036, 0], [0.092, 0.066, 0.08])
  head.rod(white, [0.071, -0.018, 0], [0.172, -0.02, 0], 0.06, 0.034)
  head.oval(black, [0.173, -0.006, 0], [0.027, 0.024, 0.031])
  head.oval(black, [0.111, -0.065, 0], [0.059, 0.023, 0.05])
  head.oval(0xf8716b, [0.147, -0.088, 0], [0.023, 0.043, 0.027], 0.4)
  for (const s of sides) {
    head.rod(coat, [-0.022, 0.039, s * 0.057], [-0.06, 0.132, s * 0.107], 0.051, 0.005, 6)
    head.rod(0x77372b, [-0.003, 0.058, s * 0.075], [-0.05, 0.117, s * 0.112], 0.026, 0.003, 5)
    head.oval(black, [0.077, 0.018, s * 0.066], [0.015, 0.019, 0.014])
    head.oval(cream, [0.088, 0.024, s * 0.072], [0.005, 0.005, 0.005])
    head.oval(white, [0.07, 0.046, s * 0.062], [0.019, 0.009, 0.017])
  }
  head.attach(torso, 'Head', [0.302, 0.603, 0])
  const tail = new Part()
  const curve = new T.CatmullRomCurve3([
    [0, 0, 0], [-0.122, 0.062, 0], [-0.152, 0.185, 0], [-0.085, 0.228, 0]
  ].map(p => new T.Vector3(...p)))
  tail.add(new T.TubeGeometry(curve, 13, 0.027, 7), tan, [0, 0, 0])
  tail.rod(white, [-0.085, 0.228, 0], [-0.027, 0.21, 0], 0.028, 0.006)
  tail.attach(torso, 'Tail', [-0.281, 0.435, 0])
  for (let index = 0; index < 4; index++) {
    const front = index < 2
    const side = sides[index % 2]
    const dx = front ? -0.02 : 0.052
    const upper = new Part()
    const fur = side < 0 ? coat : tan
    upper.oval(fur, [dx / 2, -0.043, 0], [0.064, 0.101, 0.048], dx * 5)
    upper.rod(fur, [0, 0, 0], [dx, -0.17, 0], 0.054, 0.03)
    const leg = upper.attach(torso, 'Leg' + index, [front ? 0.18 : -0.219, 0.401, side * 0.068])
    const lower = new Part()
    const hock = front ? 0.009 : -0.088
    lower.oval(fur, [0, 0, 0], [0.032, 0.032, 0.032])
    lower.rod(fur, [0, 0, 0], [hock, -0.108, 0], 0.03, 0.022)
    lower.rod(white, [hock, -0.105, 0], [hock + 0.018, -0.21, 0], 0.023, 0.02)
    lower.oval(white, [hock + 0.039, -0.205, 0], [0.048, 0.026, 0.031])
    lower.attach(leg, 'Paw' + index, [dx, -0.17, 0])
  }
}

export function animateDog(group, timeSeconds, running) {
  const chest = group.children[0]
  const phase = timeSeconds * (running ? 16 : 3.4)
  chest.position.y = running ? 0.036 * Math.abs(Math.sin(phase)) : 0
  const [head, tail, ...legs] = chest.children
  head.rotation.y = running ? -0.08 : -0.78 + 0.28 * Math.sin(phase * 0.49)
  head.rotation.z = 0.055 * Math.sin(phase)
  tail.rotation.y = 0.65 * Math.sin(timeSeconds * 8)
  tail.rotation.z = running ? 0.87 : 0.13 * Math.sin(phase)
  for (let i = 0; i < legs.length; i++) {
    const swing = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI))
    legs[i].rotation.z = running ? 0.64 * swing : 0
    legs[i].children[0].rotation.z = running ? -0.67 * Math.max(0, swing) : 0
  }
}

const builders = { dog: makeDog, crate: makeCrate, cart: makeCart, finish: makeFinish }

export function createObstacle(kind) {
  if (!Object.hasOwn(builders, kind)) throw new Error('Unknown obstacle ' + kind)
  if (!models.has(kind)) {
    const root = new T.Group()
    root.name = kind
    builders[kind](root)
    if (kind === 'dog') animateDog(root, 0, false)
    models.set(kind, root)
  }
  return models.get(kind).clone()
}
