import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { stair } from './model'

type Materials = {
  oak: THREE.MeshStandardMaterial
  greige: THREE.MeshStandardMaterial
  fabric: THREE.MeshStandardMaterial
  cream: THREE.MeshStandardMaterial
  sage: THREE.MeshStandardMaterial
  boucle: THREE.MeshStandardMaterial
  aluminium: THREE.MeshStandardMaterial
  black: THREE.MeshStandardMaterial
  ceramic: THREE.MeshStandardMaterial
  rug: THREE.MeshStandardMaterial
  glow: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  leaf: THREE.MeshStandardMaterial
}

// Faces of the walls around the open living and dining area.
const eastFace = 9.3075
const southFace = 11.4325
const tvWallFace = 4.47
const pantryWallFace = 2.5075
const stairSide = stair.centerX + stair.width / 2
const stairFoot = stair.firstTreadZ + stair.treadDepth / 2

const table = { x: 6.85, z: 5.7, length: 2.2, width: 1, height: 0.76 }
const sofa = { back: eastFace - 0.035, southBack: southFace - 0.035, depth: 0.98, north: 8.42, west: 6.95, backrest: 0.22, arm: 0.16 }
const rug = { minX: 6.45, maxX: 8.85, minZ: 8.3, maxZ: 10.7 }
const coffeeTable = { x: 7.45, z: 9.45, length: 1.1, width: 0.65, height: 0.43 }
const lowboard = { z: 9.9, length: 2, depth: 0.45, height: 0.5 }
const sideboard = { x: stairSide + 0.005 + 0.225, z: 4.25, length: 1.6, depth: 0.45, height: 0.8 }
const plant = { x: 4.86, z: 5.33 }
// The slats screen the lower flight up to minZ; above, the stair's glass railing takes over.
export const slats = { minZ: 5.7, count: 16 }
const floorLamp = { x: 4.92, z: 11.12 }
const downlights: [number, number][] = [[5.45, 4.4], [8.25, 4.4], [5.45, 7], [8.25, 7], [5.75, 9], [7.9, 9], [5.75, 10.85], [7.9, 10.85]]

function chairPlaces(): [number, number, number][] {
  const side = table.width / 2 + 0.2
  const places: [number, number, number][] = [[table.x, table.z - table.length / 2 - 0.2, 0], [table.x, table.z + table.length / 2 + 0.2, Math.PI]]
  for (const dz of [-0.7, 0, 0.7]) places.push([table.x - side, table.z + dz, Math.PI / 2], [table.x + side, table.z + dz, -Math.PI / 2])
  return places
}

function box(group: THREE.Object3D, width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

function cushion(group: THREE.Object3D, width: number, height: number, depth: number, radius: number, x: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

function cylinder(group: THREE.Object3D, top: number, bottom: number, height: number, x: number, y: number, z: number, material: THREE.Material, segments = 24, open = false) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, segments, 1, open), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

// Profile points are [radius, height] pairs.
function lathe(group: THREE.Object3D, profile: [number, number][], x: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), 32), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

// Furniture that blocks the walkthrough; its local +z axis is the front.
function obstacle(parent: THREE.Object3D, x = 0, z = 0, angle = 0) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.rotation.y = angle
  group.userData.walkObstacle = true
  parent.add(group)
  return group
}

function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Plane facing +z whose colour runs through the stops from top (0) to bottom (1).
function gradient(width: number, height: number, stops: [number, string][]) {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const color = new THREE.Color()
  stops.forEach(([at, hex], row) => {
    const y = height / 2 - at * height
    color.set(hex)
    positions.push(-width / 2, y, 0, width / 2, y, 0)
    colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
    if (row > 0) indices.push(row * 2 - 2, row * 2, row * 2 - 1, row * 2 - 1, row * 2, row * 2 + 1)
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Loose crown of small leaves inside an ellipsoid.
function addLeaves(group: THREE.Object3D, count: number, center: [number, number, number], radii: [number, number, number], seed: number, material: THREE.Material, size = 1) {
  const random = randomSource(seed)
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.05)
  shape.quadraticCurveTo(0.04, -0.02, 0.022, 0.03)
  shape.lineTo(0, 0.055)
  shape.quadraticCurveTo(-0.05, 0.005, 0, -0.05)
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 3), material, count)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2
    const vertical = random() * 2 - 1
    const volume = Math.cbrt(random())
    const spread = Math.sqrt(1 - vertical * vertical) * volume
    transform.position.set(center[0] + Math.cos(angle) * spread * radii[0], center[1] + vertical * volume * radii[1], center[2] + Math.sin(angle) * spread * radii[2])
    transform.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI)
    transform.scale.setScalar(size * (0.75 + random() * 0.6))
    transform.updateMatrix()
    leaves.setMatrixAt(i, transform.matrix)
    color.setHSL(0.27 + random() * 0.07, 0.42 + random() * 0.2, 0.13 + random() * 0.12)
    leaves.setColorAt(i, color)
  }
  leaves.computeBoundingSphere()
  group.add(leaves)
}

// Grey corner sofa: the long side backs onto the east wall and faces the TV, the short side runs along the south wall.
// Each side is its own walk obstacle so the space framed by the L stays walkable.
function addSofa(parent: THREE.Object3D, m: Materials) {
  const long = obstacle(parent)
  const short = obstacle(parent)
  const { back, southBack, depth, north, west, backrest, arm } = sofa
  const frontX = back - depth
  const frontZ = southBack - depth
  const longZ = (north + southBack) / 2
  box(long, depth - 0.1, 0.06, southBack - north - 0.1, back - depth / 2, 0.03, longZ, m.black)
  box(short, frontX - west, 0.06, depth - 0.1, (west + frontX) / 2 + 0.05, 0.03, southBack - depth / 2, m.black)
  cushion(long, depth, 0.25, southBack - north, 0.03, back - depth / 2, 0.185, longZ, m.fabric)
  cushion(short, frontX - west + 0.04, 0.25, depth, 0.03, (west + frontX + 0.04) / 2, 0.185, southBack - depth / 2, m.fabric)
  cushion(long, backrest, 0.35, southBack - north, 0.04, back - backrest / 2, 0.485, longZ, m.fabric)
  cushion(short, back - backrest - west + 0.02, 0.35, backrest, 0.04, (west + back - backrest + 0.02) / 2, 0.485, southBack - backrest / 2, m.fabric)
  cushion(long, depth, 0.56, arm, 0.05, back - depth / 2, 0.34, north + arm / 2, m.fabric)
  cushion(short, arm, 0.56, depth, 0.05, west + arm / 2, 0.34, southBack - depth / 2, m.fabric)

  const longStart = north + arm
  const longLength = (southBack - backrest - longStart) / 3
  const seatWidth = depth - backrest
  for (let i = 0; i < 3; i++) {
    const z = longStart + longLength * (i + 0.5)
    cushion(long, seatWidth - 0.01, 0.14, longLength - 0.012, 0.045, frontX + seatWidth / 2, 0.38, z, m.fabric)
    cushion(long, 0.17, 0.42, longLength - 0.02, 0.06, back - backrest - 0.075, 0.66, z, m.fabric).rotation.z = -0.16
  }
  const shortStart = west + arm
  const shortLength = (frontX - shortStart) / 2
  const backLength = (back - backrest - 0.17 - shortStart) / 2
  for (let i = 0; i < 2; i++) {
    cushion(short, shortLength - 0.012, 0.14, seatWidth - 0.01, 0.045, shortStart + shortLength * (i + 0.5), 0.38, frontZ + seatWidth / 2, m.fabric)
    cushion(short, backLength - 0.02, 0.42, 0.17, 0.06, shortStart + backLength * (i + 0.5), 0.66, southBack - backrest - 0.075, m.fabric).rotation.x = 0.16
  }
  // Decorative cushions lean against the backrest; yaw turns their back (−z) towards it.
  const pillows: [THREE.Object3D, number, number, number, THREE.Material][] = [
    [long, 8.86, 8.82, -Math.PI / 2, m.cream], [long, 8.78, 10.98, -Math.PI * 0.75, m.sage], [short, 8.25, 11.02, Math.PI, m.cream], [short, 7.45, 11.02, Math.PI, m.sage],
  ]
  for (const [side, x, z, yaw, material] of pillows) {
    cushion(side, 0.44, 0.42, 0.13, 0.06, x, 0.66, z, material).rotation.set(-0.28, yaw, 0, 'YXZ')
  }
}

function addCoffeeTable(parent: THREE.Object3D, m: Materials) {
  const { width, length, height } = coffeeTable
  const group = obstacle(parent, coffeeTable.x, coffeeTable.z)
  box(group, width, 0.035, length, 0, height - 0.0175, 0, m.oak)
  box(group, width - 0.1, 0.018, length - 0.1, 0, 0.13, 0, m.oak)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(group, 0.03, height - 0.035, 0.03, sx * (width / 2 - 0.05), (height - 0.035) / 2, sz * (length / 2 - 0.05), m.black)
  }
  lathe(group, [[0, 0], [0.05, 0], [0.065, 0.1], [0.058, 0.1]], -0.1, height, -0.25, m.ceramic)
  addLeaves(group, 140, [-0.1, height + 0.2, -0.25], [0.13, 0.1, 0.13], 811, m.leaf, 0.8)
  box(group, 0.21, 0.008, 0.29, 0.1, height + 0.004, 0.22, m.cream).rotation.y = 0.2
}

// Oak cabinet with greige fronts (sideboard and TV lowboard); the front faces local +z.
function addCabinet(group: THREE.Object3D, length: number, depth: number, height: number, fronts: number, m: Materials) {
  const body = height - 0.075
  box(group, length - 0.08, 0.05, depth - 0.08, 0, 0.025, -0.02, m.black)
  box(group, length, 0.025, depth, 0, height - 0.0125, 0, m.oak)
  box(group, length - 0.05, 0.02, depth, 0, 0.06, 0, m.oak)
  box(group, length - 0.05, body, 0.012, 0, 0.05 + body / 2, -depth / 2 + 0.006, m.oak)
  for (const side of [-1, 1]) box(group, 0.025, body, depth, side * (length / 2 - 0.0125), 0.05 + body / 2, 0, m.oak)
  const inner = length - 0.05
  const width = inner / fronts
  for (let i = 0; i < fronts; i++) {
    box(group, width - 0.004, height - 0.115, 0.02, -inner / 2 + width * (i + 0.5), 0.07 + (height - 0.115) / 2, depth / 2 - 0.012, m.greige)
  }
}

function addTv(parent: THREE.Object3D) {
  const tv = new THREE.Group()
  tv.position.set(tvWallFace + 0.03, 1.32, lowboard.z)
  tv.rotation.y = Math.PI / 2
  parent.add(tv)
  box(tv, 1.45, 0.84, 0.03, 0, 0, -0.015, new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.25, metalness: 0.3 }))
  // Mountain lake at dusk, as on the screen in the planning views.
  const screen = new THREE.MeshBasicMaterial({ vertexColors: true })
  const picture = new THREE.Mesh(gradient(1.41, 0.8, [[0, '#2a4466'], [0.32, '#6c7c9a'], [0.5, '#d89a64'], [0.53, '#41506a'], [1, '#141d2a']]), screen)
  picture.position.z = 0.0005
  tv.add(picture)
  const ridge: [number, number][] = [[-0.705, -0.02], [-0.56, 0.07], [-0.43, 0.01], [-0.26, 0.16], [-0.1, 0.03], [0.06, 0.11], [0.2, 0.01], [0.37, 0.18], [0.53, 0.05], [0.705, 0.1], [0.705, -0.02]]
  const mountains = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ridge.map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({ color: 0x27303d }))
  mountains.position.z = 0.001
  tv.add(mountains)
}

// Tripod floor lamp with a black drum shade beside the lowboard.
function addFloorLamp(parent: THREE.Object3D, m: Materials) {
  const lamp = obstacle(parent, floorLamp.x, floorLamp.z)
  const apex = new THREE.Vector3(0, 1.18, 0)
  for (const angle of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
    const foot = new THREE.Vector3(Math.cos(angle) * 0.24, 0, Math.sin(angle) * 0.24)
    const direction = apex.clone().sub(foot)
    const leg = cylinder(lamp, 0.011, 0.014, direction.length(), 0, 0, 0, m.oak, 10)
    leg.position.copy(foot).add(apex).multiplyScalar(0.5)
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  }
  cylinder(lamp, 0.19, 0.21, 0.3, 0, 1.4, 0, new THREE.MeshStandardMaterial({ color: 0x1b1c1d, roughness: 0.8, side: THREE.DoubleSide }), 40, true)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), m.glow)
  bulb.position.y = 1.34
  lamp.add(bulb)
  const light = new THREE.PointLight(0xffcf96, 1.6, 4, 2)
  light.position.y = 1.3
  lamp.add(light)
}

// Oak pedestal table with place settings along both long sides.
function addDiningTable(parent: THREE.Object3D, m: Materials) {
  const { width, length, height } = table
  const group = obstacle(parent, table.x, table.z)
  box(group, width, 0.045, length, 0, height - 0.0225, 0, m.oak)
  box(group, 0.24, height - 0.07, 0.62, 0, 0.025 + (height - 0.07) / 2, 0, m.oak)
  box(group, 0.68, 0.025, 0.95, 0, 0.0125, 0, m.aluminium)
  const placeMat = new THREE.MeshStandardMaterial({ color: 0x47494b, roughness: 0.95 })
  for (const sx of [-1, 1]) {
    for (const z of [-0.7, 0, 0.7]) {
      const x = sx * (width / 2 - 0.19)
      box(group, 0.3, 0.004, 0.42, x, height + 0.002, z, placeMat)
      cylinder(group, 0.12, 0.11, 0.012, x, height + 0.01, z, m.ceramic, 32)
      lathe(group, [[0.035, 0], [0.06, 0.012], [0.074, 0.042], [0.076, 0.046]], x, height + 0.016, z, m.ceramic)
      cylinder(group, 0.032, 0.026, 0.11, x - sx * 0.12, height + 0.055, z - 0.17, m.glass, 16, true)
    }
  }
  lathe(group, [[0, 0], [0.05, 0], [0.07, 0.08], [0.055, 0.19], [0.04, 0.22], [0.035, 0.22]], 0, height, 0, m.ceramic)
  addLeaves(group, 220, [0, height + 0.36, 0], [0.2, 0.16, 0.2], 823, m.leaf, 0.85)
  const amber = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, transparent: true, opacity: 0.75, roughness: 0.2 })
  for (const z of [-0.34, 0.34]) {
    cylinder(group, 0.038, 0.035, 0.085, 0, height + 0.0425, z, amber, 20)
    cylinder(group, 0.018, 0.018, 0.012, 0, height + 0.08, z, m.glow, 12)
  }
}

// Upholstered tub shell open towards +z; it is lowered at the armrests so the backrest rises above them.
function chairShell() {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, 0.3, -Math.PI / 6, Math.PI * 7 / 6, false)
  shape.absarc(0, 0, 0.235, Math.PI * 7 / 6, -Math.PI / 6, true)
  shape.closePath()
  const bevel = 0.018
  const extruded = new THREE.ExtrudeGeometry(shape, { depth: 0.4 - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.015, bevelSegments: 3, curveSegments: 28 })
  extruded.rotateX(-Math.PI / 2)
  extruded.translate(0, bevel, 0)
  extruded.deleteAttribute('normal')
  extruded.deleteAttribute('uv')
  const geometry = mergeVertices(extruded)
  extruded.dispose()
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const back = Math.max(0, Math.sin(Math.atan2(-position.getZ(i), position.getX(i))))
    position.setY(i, position.getY(i) * (0.6 + 0.4 * back ** 1.5))
  }
  geometry.computeVertexNormals()
  return geometry
}

// Anthracite tub chair on a four-star swivel base.
function addChair(parent: THREE.Object3D, x: number, z: number, angle: number, shell: THREE.BufferGeometry, m: Materials) {
  const chair = obstacle(parent, x, z, angle)
  const body = new THREE.Mesh(shell, m.boucle)
  body.position.y = 0.4
  chair.add(body)
  cylinder(chair, 0.245, 0.245, 0.11, 0, 0.455, 0.01, m.boucle, 40)
  cylinder(chair, 0.16, 0.16, 0.04, 0, 0.38, 0, m.black)
  cylinder(chair, 0.026, 0.03, 0.32, 0, 0.22, 0, m.aluminium, 16)
  for (let i = 0; i < 4; i++) {
    const leg = Math.PI / 4 + i * Math.PI / 2
    box(chair, 0.3, 0.022, 0.04, Math.cos(leg) * 0.15, 0.046, Math.sin(leg) * 0.15, m.aluminium).rotation.y = -leg
    cylinder(chair, 0.02, 0.02, 0.035, Math.cos(leg) * 0.29, 0.0175, Math.sin(leg) * 0.29, m.black, 12)
  }
}

// Pendant of curved wooden slats above the dining table.
function addPendant(parent: THREE.Object3D, m: Materials, ceiling: number) {
  const center = 1.78
  const lamp = new THREE.Group()
  lamp.position.set(table.x, center, table.z)
  parent.add(lamp)
  const wood = new THREE.MeshStandardMaterial({ color: 0xd3ab78, roughness: 0.7, emissive: 0x6e4518, emissiveIntensity: 0.35 })
  const radius = 0.23
  const half = 0.22
  const top = 0.22
  const bottom = Math.PI - 0.38
  for (let i = 0; i < 18; i++) {
    const phi = i / 18 * Math.PI * 2
    const points: THREE.Vector3[] = []
    for (let k = 0; k <= 10; k++) {
      const t = top + k / 10 * (bottom - top)
      points.push(new THREE.Vector3(Math.sin(t) * Math.cos(phi) * radius, Math.cos(t) * half, Math.sin(t) * Math.sin(phi) * radius))
    }
    lamp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.0065, 4, false), wood))
  }
  for (const t of [top, bottom]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.sin(t) * radius, 0.008, 6, 32), wood)
    ring.rotation.x = Math.PI / 2
    ring.position.y = Math.cos(t) * half
    lamp.add(ring)
  }
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), m.glow)
  lamp.add(bulb)
  const cordStart = Math.cos(top) * half
  const cordEnd = ceiling - center
  cylinder(lamp, 0.004, 0.004, cordEnd - cordStart, 0, (cordStart + cordEnd) / 2, 0, m.black, 8)
  cylinder(lamp, 0.055, 0.055, 0.025, 0, cordEnd - 0.0125, 0, m.black)
  lamp.add(new THREE.PointLight(0xffd6a6, 3.5, 5, 2))
}

function addSideboardDecor(parent: THREE.Object3D, m: Materials) {
  const top = sideboard.height
  const x = sideboard.x
  const lampZ = sideboard.z - 0.55
  cylinder(parent, 0.065, 0.075, 0.025, x, top + 0.0125, lampZ, m.black)
  cylinder(parent, 0.008, 0.008, 0.33, x, top + 0.19, lampZ, m.black, 8)
  cylinder(parent, 0.075, 0.13, 0.18, x, top + 0.42, lampZ, new THREE.MeshStandardMaterial({ color: 0x1b1c1d, roughness: 0.75, side: THREE.DoubleSide }), 32, true)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), m.glow)
  bulb.position.set(x, top + 0.37, lampZ)
  parent.add(bulb)
  // White vase with dried pampas grass.
  const vaseZ = sideboard.z + 0.28
  lathe(parent, [[0, 0], [0.06, 0], [0.078, 0.08], [0.07, 0.18], [0.036, 0.26], [0.03, 0.3], [0.026, 0.3]], x, top, vaseZ, m.ceramic)
  const plume = new THREE.MeshStandardMaterial({ color: 0xd8c6a3, roughness: 1 })
  const random = randomSource(907)
  for (let i = 0; i < 7; i++) {
    const angle = i / 7 * Math.PI * 2
    const tip = new THREE.Vector3(x + Math.cos(angle) * 0.13, top + 0.62 + random() * 0.16, vaseZ + Math.sin(angle) * 0.13)
    const base = new THREE.Vector3(x, top + 0.2, vaseZ)
    const direction = tip.clone().sub(base)
    const stalk = cylinder(parent, 0.003, 0.003, direction.length(), 0, 0, 0, plume, 6)
    stalk.position.copy(base).add(tip).multiplyScalar(0.5)
    stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), plume)
    head.scale.set(0.03, 0.11, 0.03)
    head.position.copy(tip)
    head.quaternion.copy(stalk.quaternion)
    parent.add(head)
  }
  box(parent, 0.17, 0.035, 0.24, x + 0.02, top + 0.0175, sideboard.z + 0.6, new THREE.MeshStandardMaterial({ color: 0x5d6d63, roughness: 0.8 }))
  box(parent, 0.15, 0.03, 0.21, x + 0.02, top + 0.05, sideboard.z + 0.6, m.cream).rotation.y = 0.12
}

// Tall plant in a stone-coloured pot beside the sideboard.
function addPlant(parent: THREE.Object3D, m: Materials) {
  const group = obstacle(parent, plant.x, plant.z)
  lathe(group, [[0, 0], [0.15, 0], [0.19, 0.2], [0.205, 0.42], [0.19, 0.425], [0.182, 0.39]], 0, 0, 0, m.ceramic)
  cylinder(group, 0.182, 0.182, 0.01, 0, 0.39, 0, new THREE.MeshStandardMaterial({ color: 0x3b3329, roughness: 1 }))
  const bark = new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 1 })
  for (const [dx, dz, height] of [[0.06, 0.02, 1.25], [-0.03, 0.05, 1.05], [0.03, -0.05, 1.15]]) {
    const tip = new THREE.Vector3(dx, height, dz)
    const base = new THREE.Vector3(0, 0.39, 0)
    const direction = tip.clone().sub(base)
    const stem = cylinder(group, 0.01, 0.018, direction.length(), 0, 0, 0, bark, 8)
    stem.position.copy(base).add(tip).multiplyScalar(0.5)
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  }
  addLeaves(group, 650, [0.09, 1.35, -0.03], [0.33, 0.5, 0.31], 841, m.leaf, 1.3)
  addLeaves(group, 160, [0.05, 0.95, -0.02], [0.24, 0.2, 0.24], 853, m.leaf, 1.2)
}

// Floor-to-ceiling oak slats screen the lower stair flight from the dining area.
function addSlats(parent: THREE.Object3D, m: Materials, ceiling: number) {
  // Only the lower part blocks the walkthrough; upstairs the stairwell edge must stay a railing instead of a floor.
  const lower = obstacle(parent)
  const upper = new THREE.Group()
  parent.add(upper)
  const width = 0.04
  const depth = 0.05
  const split = 2
  const x = stairSide + 0.005 + depth / 2
  const step = (stairFoot - slats.minZ - width) / (slats.count - 1)
  for (let i = 0; i < slats.count; i++) {
    const z = slats.minZ + width / 2 + i * step
    box(lower, depth, split, width, x, split / 2, z, m.oak)
    box(upper, depth, ceiling - split, width, x, (split + ceiling) / 2, z, m.oak)
  }
}

// Framed picture hanging on a wall; the group faces local +z.
function addPicture(parent: THREE.Object3D, x: number, y: number, z: number, angle: number, width: number, height: number, frame: THREE.Material, image: THREE.Mesh) {
  const group = new THREE.Group()
  group.position.set(x, y, z)
  group.rotation.y = angle
  parent.add(group)
  box(group, width, height, 0.025, 0, 0, 0.0125, frame)
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.05, height - 0.05), new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.9 }))
  mat.position.z = 0.0255
  group.add(mat)
  image.position.z = 0.026
  group.add(image)
  return group
}

function addWallDecor(parent: THREE.Object3D, m: Materials) {
  const print = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
  const blackFrame = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 })
  // Landscapes above the sofa.
  const landscapes: [number, [number, string][]][] = [
    [9.2, [[0, '#9cc3dd'], [0.5, '#dfe8e6'], [0.52, '#8fb07a'], [1, '#4f6e3c']]],
    [9.9, [[0, '#a9cbe3'], [0.55, '#e7eef0'], [0.56, '#5b8fb0'], [1, '#2f5b78']]],
    [10.6, [[0, '#e7c9a0'], [0.5, '#f3e6cf'], [0.52, '#b48a54'], [1, '#6e5233']]],
  ]
  for (const [z, stops] of landscapes) addPicture(parent, eastFace, 1.5, z, -Math.PI / 2, 0.58, 0.42, m.oak, new THREE.Mesh(gradient(0.46, 0.3, stops), print))
  // Black and white photos stand on the sideboard, leaning back slightly: the floating stairs behind it leave no wall to hang them on.
  const photos: [number, number, number, number][] = [[0.07, 3.96, 0.24, 0.3], [0.07, 4.27, 0.24, 0.3], [0.19, 4.11, 0.3, 0.24]]
  for (const [inset, z, width, height] of photos) {
    const photo = addPicture(parent, sideboard.x - sideboard.depth / 2 + inset, sideboard.height + height / 2, z, Math.PI / 2, width, height, blackFrame, new THREE.Mesh(gradient(width - 0.1, height - 0.1, [[0, '#9a9a96'], [0.6, '#4d4d4b'], [1, '#2c2c2b']]), print))
    photo.rotation.set(-0.1, Math.PI / 2, 0, 'YXZ')
  }
  // Four white orchids on black on the pantry wall.
  const orchids = new THREE.Group()
  orchids.position.set(5.22, 1.55, pantryWallFace)
  parent.add(orchids)
  const petal = new THREE.MeshStandardMaterial({ color: 0xf6f3f0, roughness: 0.5, emissive: 0x2a2826 })
  const heart = new THREE.MeshStandardMaterial({ color: 0xc8679b, roughness: 0.6 })
  const stem = new THREE.MeshStandardMaterial({ color: 0x5f7a3a, roughness: 0.8 })
  const blossoms: [number, number, number][] = [[-0.05, 0.05, 0.034], [0.04, 0.07, 0.028], [0.02, -0.02, 0.032], [-0.06, -0.06, 0.024], [0.07, -0.05, 0.022]]
  for (let i = 0; i < 4; i++) {
    const panelX = -0.45 + i * 0.3
    box(orchids, 0.28, 0.28, 0.022, panelX, 0, 0.011, blackFrame)
    box(orchids, 0.006, 0.2, 0.002, panelX + 0.09 - i * 0.03, -0.02, 0.023, stem).rotation.z = 0.35 - i * 0.2
    blossoms.forEach(([dx, dy, radius], index) => {
      if ((index + i) % 4 === 3) return
      const flower = new THREE.Mesh(new THREE.CircleGeometry(radius, 16), petal)
      flower.position.set(panelX + (i % 2 ? -dx : dx), dy, 0.0225)
      orchids.add(flower)
      const center = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.25, 10), heart)
      center.position.set(flower.position.x, dy, 0.0232)
      orchids.add(center)
    })
  }
  addClock(parent, m)
  // Strip of four black and white portraits next to the terrace window.
  const strip = new THREE.Group()
  strip.position.set(eastFace, 1.55, 4.08)
  strip.rotation.y = -Math.PI / 2
  parent.add(strip)
  box(strip, 0.26, 1.2, 0.03, 0, 0, 0.015, blackFrame)
  for (let i = 0; i < 4; i++) {
    const portrait = new THREE.Mesh(gradient(0.2, 0.25, [[0, '#3b3b3a'], [0.45, '#b9b7b2'], [1, '#232322']]), print)
    portrait.position.set(0, 0.45 - i * 0.3, 0.031)
    strip.add(portrait)
  }
}

// Large wooden wall clock with a numeral ring, as in the planning views.
function addClock(parent: THREE.Object3D, m: Materials) {
  const clock = new THREE.Group()
  clock.position.set(eastFace - 0.024, 1.85, 3.55)
  clock.rotation.y = -Math.PI / 2
  parent.add(clock)
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x8c5d33, roughness: 0.65 })
  clock.add(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.022, 10, 56), darkWood))
  const band = new THREE.Mesh(new THREE.RingGeometry(0.225, 0.275, 56), m.cream)
  band.position.z = 0.004
  clock.add(band)
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.21, 48), m.oak)
  face.position.z = 0.002
  clock.add(face)
  for (let hour = 0; hour < 12; hour++) {
    const angle = hour / 12 * Math.PI * 2
    const numeral = box(clock, 0.012, 0.036, 0.004, Math.sin(angle) * 0.25, Math.cos(angle) * 0.25, 0.008, m.black)
    numeral.rotation.z = -angle
  }
  for (const [length, width, angle] of [[0.13, 0.014, Math.PI / 3], [0.19, 0.009, -Math.PI / 3]]) {
    const hand = box(clock, width, length, 0.004, 0, 0, 0.012, m.black)
    hand.geometry.translate(0, length / 2 - 0.02, 0)
    hand.rotation.z = angle
  }
  cylinder(clock, 0.015, 0.015, 0.01, 0, 0, 0.014, m.black, 16).rotation.x = Math.PI / 2
}

// Footprints for the floor plan.
function addPlan(group: THREE.Object3D, m: Materials) {
  const block = (width: number, depth: number, x: number, z: number, material: THREE.Material) => box(group, width, 0.16, depth, x, 0.1, z, material)
  const round = (radius: number, x: number, z: number, material: THREE.Material) => cylinder(group, radius, radius, 0.16, x, 0.1, z, material)
  box(group, rug.maxX - rug.minX, 0.01, rug.maxZ - rug.minZ, (rug.minX + rug.maxX) / 2, 0.02, (rug.minZ + rug.maxZ) / 2, m.rug)
  block(sofa.depth, sofa.southBack - sofa.north, sofa.back - sofa.depth / 2, (sofa.north + sofa.southBack) / 2, m.fabric)
  block(sofa.back - sofa.depth - sofa.west, sofa.depth, (sofa.west + sofa.back - sofa.depth) / 2, sofa.southBack - sofa.depth / 2, m.fabric)
  block(coffeeTable.width, coffeeTable.length, coffeeTable.x, coffeeTable.z, m.oak)
  block(lowboard.depth, lowboard.length, tvWallFace + lowboard.depth / 2, lowboard.z, m.oak)
  block(0.05, 1.45, tvWallFace + 0.025, lowboard.z, m.black)
  block(sideboard.depth, sideboard.length, sideboard.x, sideboard.z, m.oak)
  block(0.05, stairFoot - slats.minZ, stairSide + 0.03, (slats.minZ + stairFoot) / 2, m.oak)
  block(table.width, table.length, table.x, table.z, m.oak)
  for (const [x, z] of chairPlaces()) round(0.27, x, z, m.boucle)
  round(0.3, plant.x + 0.06, plant.z, m.leaf)
  round(0.21, floorLamp.x, floorLamp.z, m.black)
}

// Furnishing of the open living and dining area after the photorealistic views of the kitchen planning.
// The views show no stairs; sideboard, plant and wooden slats therefore stand along the open side of the stairs.
export function addLivingRoom(parent: THREE.Group, plan: boolean, ceiling: number) {
  const group = new THREE.Group()
  group.name = 'Wohnen · Essen'
  parent.add(group)
  const m: Materials = {
    oak: new THREE.MeshStandardMaterial({ color: 0xc29462, roughness: 0.6 }),
    greige: new THREE.MeshStandardMaterial({ color: 0xa39a8e, roughness: 0.5 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x8a8c8b, roughness: 0.95 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xe8e1d3, roughness: 0.95 }),
    sage: new THREE.MeshStandardMaterial({ color: 0x55664a, roughness: 0.95 }),
    boucle: new THREE.MeshStandardMaterial({ color: 0x3a3b3e, roughness: 0.95 }),
    aluminium: new THREE.MeshStandardMaterial({ color: 0xc6c8c6, roughness: 0.35, metalness: 0.85 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1d1e1e, roughness: 0.6, metalness: 0.2 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xece9e2, roughness: 0.45, side: THREE.DoubleSide }),
    rug: new THREE.MeshStandardMaterial({ color: plan ? 0xe6ded0 : 0xc8c1b5, roughness: 1 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffc77a, emissiveIntensity: 3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xdfe8ea, roughness: 0.05, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
    leaf: new THREE.MeshStandardMaterial({ color: plan ? 0x7f9a6a : 0xffffff, roughness: 0.7, side: THREE.DoubleSide }),
  }
  if (plan) {
    addPlan(group, m)
    return
  }

  const rugMesh = box(group, rug.maxX - rug.minX, 0.012, rug.maxZ - rug.minZ, (rug.minX + rug.maxX) / 2, 0.006, (rug.minZ + rug.maxZ) / 2, m.rug)
  rugMesh.name = 'Teppich'
  addSofa(group, m)
  addCoffeeTable(group, m)
  addCabinet(obstacle(group, tvWallFace + lowboard.depth / 2, lowboard.z, Math.PI / 2), lowboard.length, lowboard.depth, lowboard.height, 4, m)
  addTv(group)
  addFloorLamp(group, m)

  addDiningTable(group, m)
  const shell = chairShell()
  for (const [x, z, angle] of chairPlaces()) addChair(group, x, z, angle, shell, m)
  addPendant(group, m, ceiling)

  addCabinet(obstacle(group, sideboard.x, sideboard.z, Math.PI / 2), sideboard.length, sideboard.depth, sideboard.height, 2, m)
  addSideboardDecor(group, m)
  addPlant(group, m)
  addSlats(group, m, ceiling)
  addWallDecor(group, m)

  for (const [x, z] of downlights) {
    cylinder(group, 0.065, 0.065, 0.018, x, ceiling - 0.01, z, m.ceramic)
    cylinder(group, 0.042, 0.042, 0.02, x, ceiling - 0.022, z, m.glow)
  }
}
