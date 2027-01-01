import * as THREE from 'three'
import { slats } from './livingRoom'
import { stair } from './model'

// The treads are anchored in the wall face on one side and end freely towards the dining area.
const freeSide = stair.centerX + stair.width / 2
// Without risers the treads must overlap by at least 3 cm (DIN 18065).
const overlap = 0.03
const noseZ = stair.firstTreadZ + stair.treadDepth / 2 + overlap
// North edge of the top tread, which lies level with the upper floor.
const topZ = stair.firstTreadZ - (stair.steps - 0.5) * stair.treadDepth
// Frameless laminated glass on point fixings, 2 cm off the tread ends; it starts where the slats end.
const glassThickness = 0.0175
const glassGap = 0.02
const railingHeight = 1
// Deep enough to cover the tread ends: the lowest tread edge lies one riser and one tread thickness below the pitch line.
const glassBelow = 0.32
const panelLength = 0.9
const railingSouth = slats.minZ - 0.01

const treadZ = (i: number) => stair.firstTreadZ - i * stair.treadDepth

function box(group: THREE.Group, width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

function rod(group: THREE.Group, radius: number, fromX: number, toX: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, toX - fromX, 20), material)
  mesh.rotation.z = Math.PI / 2
  mesh.position.set((fromX + toX) / 2, y, z)
  group.add(mesh)
}

function addRailing(group: THREE.Group, egHeight: number) {
  const rise = egHeight / stair.steps
  // Pitch line through the tread nosings; beyond the top tread the railing continues level with the upper floor.
  const pitch = (z: number) => rise * (1 + (noseZ - z) / stair.treadDepth)
  const top = (z: number) => Math.min(pitch(z), egHeight) + railingHeight
  const bottom = (z: number) => pitch(z) - glassBelow
  const levelFrom = noseZ - (stair.steps - 1) * stair.treadDepth
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd3e3dd, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide,
  })
  // The edges of laminated glass look green and are what makes the panels readable.
  const edge = new THREE.MeshStandardMaterial({ color: 0x8fb3a5, roughness: 0.2, transparent: true, opacity: 0.75 })
  const count = Math.ceil((railingSouth - topZ) / panelLength)
  const length = (railingSouth - topZ) / count
  for (let k = 0; k < count; k++) {
    const from = topZ + k * length + (k > 0 ? 0.006 : 0)
    const to = topZ + (k + 1) * length - (k < count - 1 ? 0.006 : 0)
    // Outline in (z, y): along the sloped bottom edge, then back along the top edge.
    const outline: [number, number][] = [[from, bottom(from)], [to, bottom(to)], [to, top(to)]]
    if (levelFrom > from && levelFrom < to) outline.push([levelFrom, top(levelFrom)])
    outline.push([from, top(from)])
    const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)))
    const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: glassThickness, bevelEnabled: false }), [glass, edge])
    // Shape x becomes world z, the extrusion runs towards the treads.
    panel.rotation.y = -Math.PI / 2
    panel.position.x = freeSide + glassGap + glassThickness
    panel.userData.clearGlass = true
    group.add(panel)
  }
  const steel = new THREE.MeshStandardMaterial({ color: 0xaeb1ae, roughness: 0.24, metalness: 0.88 })
  for (let i = 0; i < stair.steps; i++) {
    const z = treadZ(i) + overlap / 2
    if (z > railingSouth - 0.05) continue
    const y = rise * (i + 1) - stair.treadThickness / 2
    rod(group, 0.016, freeSide - 0.005, freeSide + glassGap + glassThickness + 0.004, y, z, steel)
    rod(group, 0.026, freeSide + glassGap + glassThickness, freeSide + glassGap + glassThickness + 0.012, y, z, steel)
  }
}

// Cantilevered oak stairs without risers; the slats of the living room screen the lower flight, glass secures the rest.
export function addStair(parent: THREE.Group, plan: boolean, egHeight: number) {
  const group = new THREE.Group()
  group.name = 'Treppe'
  parent.add(group)
  if (plan) {
    const material = new THREE.MeshStandardMaterial({ color: 0xc3b9a9 })
    for (let i = 0; i < stair.steps; i++) box(group, stair.width, 0.025, stair.treadDepth, stair.centerX, 0.0125, treadZ(i), material)
    return
  }
  const oak = new THREE.MeshStandardMaterial({ color: 0xc29462, roughness: 0.55 })
  for (let i = 0; i < stair.steps; i++) {
    const top = egHeight * (i + 1) / stair.steps
    box(group, stair.width, stair.treadThickness, stair.treadDepth + overlap, stair.centerX, top - stair.treadThickness / 2, treadZ(i) + overlap / 2, oak)
  }
  addRailing(group, egHeight)
}
