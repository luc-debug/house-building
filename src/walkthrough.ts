import * as THREE from 'three'
import { frontDoorLeafWidth, isFrontDoor, siteTrees, stair, stairOpening, walls } from './model'
import type { Opening, Project, Wall } from './model'

export type Walker = { x: number; y: number; z: number; yaw: number; pitch: number }
export type Obstacle = { minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number }
export type Doorway = { id: string; hingeX: number; hingeZ: number; dirX: number; dirZ: number; width: number; elevation: number }
// Footprint with rounded corners: boxes use a zero radius, circles zero half extents.
type Solid = { x: number; z: number; ux: number; uz: number; halfLength: number; halfWidth: number; radius: number; bottom: number; top: number }
export type WalkModel = { solids: Solid[] }

export const eyeHeight = 1.65
const bodyRadius = 0.22
const footRadius = 0.1
const bodyHeight = 1.85
const maxStep = 0.4
const openAngle = Math.PI * 0.48
const siteBounds = { minX: -30, maxX: 40, minZ: -30, maxZ: 40 }

function bounds(points: readonly (readonly [number, number])[]) {
  const xs = points.map(([x]) => x)
  const zs = points.map(([, z]) => z)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
}

function rect(minX: number, maxX: number, minZ: number, maxZ: number, bottom: number, top: number): Solid {
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, ux: 1, uz: 0, halfLength: (maxX - minX) / 2, halfWidth: (maxZ - minZ) / 2, radius: 0, bottom, top }
}

function distanceTo(solid: Solid, x: number, z: number): number {
  const dx = x - solid.x
  const dz = z - solid.z
  const u = Math.abs(dx * solid.ux + dz * solid.uz) - solid.halfLength
  const v = Math.abs(dz * solid.ux - dx * solid.uz) - solid.halfWidth
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - solid.radius
}

function storey(wall: Wall, dimensions: Project['dimensions']) {
  if (wall.floor === 'og') return { elevation: dimensions.egHeight, height: dimensions.ogHeight }
  return { elevation: 0, height: wall.floor === 'garage' ? dimensions.garageHeight : dimensions.egHeight }
}

function passableWidth(wall: Wall, opening: Opening): number {
  return isFrontDoor(wall, opening) ? frontDoorLeafWidth : opening.width
}

export function doorId(wall: Wall, opening: Opening): string {
  return `door-${walls.indexOf(wall)}-${wall.openings?.indexOf(opening) ?? -1}`
}

function wallSolids(wall: Wall, dimensions: Project['dimensions']): Solid[] {
  const { elevation, height } = storey(wall, dimensions)
  const [x0, z0] = wall.from
  const length = Math.hypot(wall.to[0] - x0, wall.to[1] - z0)
  const ux = (wall.to[0] - x0) / length
  const uz = (wall.to[1] - z0) / length
  const halfWidth = wall.thickness / 2
  const top = elevation + height
  const solids: Solid[] = []
  const piece = (start: number, end: number, bottom: number) => {
    if (end - start < 0.001 || bottom >= top) return
    const center = (start + end) / 2
    solids.push({ x: x0 + ux * center, z: z0 + uz * center, ux, uz, halfLength: (end - start) / 2, halfWidth, radius: 0, bottom, top })
  }
  // Exterior walls are extended into the corner posts. Windows and the garage door stay closed.
  const overlap = wall.exterior ? halfWidth : 0
  let cursor = -overlap
  for (const opening of [...(wall.openings ?? [])].sort((a, b) => a.at - b.at)) {
    if (opening.kind !== 'door') continue
    piece(cursor, opening.at, elevation)
    cursor = opening.at + passableWidth(wall, opening)
    piece(opening.at, cursor, elevation + opening.height)
  }
  piece(cursor, length + overlap, elevation)
  return solids
}

export function createWalkModel(project: Project, obstacles: Obstacle[] = []): WalkModel {
  const { egHeight } = project.dimensions
  const solids: Solid[] = [rect(siteBounds.minX, siteBounds.maxX, siteBounds.minZ, siteBounds.maxZ, -1, 0)]
  for (const wall of walls) solids.push(...wallSolids(wall, project.dimensions))
  for (let i = 0; i < stair.steps; i++) {
    const z = stair.firstTreadZ - i * stair.treadDepth
    const top = egHeight * (i + 1) / stair.steps
    // The cantilevered treads float, so there is headroom below the upper flight.
    solids.push(rect(stair.centerX - stair.width / 2, stair.centerX + stair.width / 2, z - stair.treadDepth / 2, z + stair.treadDepth / 2, top - stair.treadThickness, top))
  }
  const house = bounds(walls.filter((wall) => wall.floor === 'eg' && wall.exterior).flatMap((wall) => [wall.from, wall.to]))
  const hole = bounds(stairOpening)
  const slab = (minX: number, maxX: number, minZ: number, maxZ: number) => rect(minX, maxX, minZ, maxZ, egHeight - 0.25, egHeight)
  solids.push(
    slab(house.minX, hole.minX, house.minZ, house.maxZ),
    slab(hole.maxX, house.maxX, house.minZ, house.maxZ),
    slab(hole.minX, hole.maxX, house.minZ, hole.minZ),
    slab(hole.minX, hole.maxX, hole.maxZ, house.maxZ),
  )
  for (const tree of siteTrees) solids.push({ x: tree.x, z: tree.z, ux: 1, uz: 0, halfLength: 0, halfWidth: 0, radius: 0.2, bottom: 0, top: 3.3 })
  for (const obstacle of obstacles) solids.push(rect(obstacle.minX, obstacle.maxX, obstacle.minZ, obstacle.maxZ, obstacle.bottom, obstacle.top))
  return { solids }
}

// Collects the bounding boxes of scene objects marked as furniture.
export function obstaclesFromScene(root: THREE.Object3D): Obstacle[] {
  root.updateMatrixWorld(true)
  const obstacles: Obstacle[] = []
  root.traverse((node) => {
    if (!node.userData.walkObstacle) return
    const box = new THREE.Box3().setFromObject(node)
    if (!box.isEmpty()) obstacles.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, bottom: box.min.y, top: box.max.y })
  })
  return obstacles
}

function support(model: WalkModel, x: number, z: number, y: number): number | null {
  let best: number | null = null
  for (const solid of model.solids) {
    if (solid.top > y + maxStep || (best !== null && solid.top <= best)) continue
    if (distanceTo(solid, x, z) < footRadius) best = solid.top
  }
  return best
}

function blocked(model: WalkModel, from: Walker, x: number, z: number): boolean {
  for (const solid of model.solids) {
    if (solid.top <= from.y + maxStep || solid.bottom >= from.y + bodyHeight) continue
    const distance = distanceTo(solid, x, z)
    // Moving out of an overlapping solid stays possible, so the walker cannot get stuck.
    if (distance < bodyRadius && distance < distanceTo(solid, from.x, from.z) - 1e-9) return true
  }
  return false
}

function step(model: WalkModel, walker: Walker, dx: number, dz: number): Walker | null {
  const x = walker.x + dx
  const z = walker.z + dz
  const ground = support(model, x, z, walker.y)
  // A larger drop than one step acts as a railing, e.g. at the stairwell.
  if (ground === null || ground < walker.y - maxStep || blocked(model, walker, x, z)) return null
  return { ...walker, x, z, y: ground }
}

export function moveWalker(model: WalkModel, walker: Walker, dx: number, dz: number): Walker {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.05)
  let current = walker
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps
    const sz = dz / steps
    const direct = step(model, current, sx, sz)
    if (direct) {
      current = direct
      continue
    }
    // Slide along walls (axis parts) and around door jambs (45° turns); keep the move with the most progress.
    let best: Walker | null = null
    let bestProgress = 1e-12
    for (const [ax, az] of [[sx, 0], [0, sz], [(sx - sz) / 2, (sx + sz) / 2], [(sx + sz) / 2, (sz - sx) / 2]]) {
      const progress = ax * sx + az * sz
      if (progress <= bestProgress) continue
      const candidate = step(model, current, ax, az)
      if (candidate) {
        best = candidate
        bestProgress = progress
      }
    }
    if (!best) break
    current = best
  }
  return current
}

// Keeps the walker on the surface closest to its feet, e.g. after storey heights were edited.
export function settleWalker(model: WalkModel, walker: Walker): Walker {
  let best: number | null = null
  for (const solid of model.solids) {
    if (distanceTo(solid, walker.x, walker.z) >= footRadius) continue
    if (best === null || Math.abs(solid.top - walker.y) < Math.abs(best - walker.y)) best = solid.top
  }
  return best === null ? walker : { ...walker, y: best }
}

// On the driveway, facing the front door.
export function startWalker(): Walker {
  const x = -3.4
  const z = 11.6
  return { x, y: 0, z, yaw: Math.atan2(-(-0.2 - x), -(7.6 - z)), pitch: -0.05 }
}

export function doorways(project: Project): Doorway[] {
  return walls.flatMap((wall) => (wall.openings ?? []).filter((opening) => opening.kind === 'door').map((opening) => {
    const [x0, z0] = wall.from
    const length = Math.hypot(wall.to[0] - x0, wall.to[1] - z0)
    const dirX = (wall.to[0] - x0) / length
    const dirZ = (wall.to[1] - z0) / length
    const offset = opening.cabinetFront ?? 0
    return {
      id: doorId(wall, opening),
      hingeX: x0 + dirX * opening.at + dirZ * offset,
      hingeZ: z0 + dirZ * opening.at - dirX * offset,
      dirX,
      dirZ,
      width: passableWidth(wall, opening),
      elevation: storey(wall, project.dimensions).elevation,
    }
  }))
}

// A positive angle turns the leaf from the wall direction towards (dirZ, -dirX), like a positive rotation about the y axis.
function leafFits(model: WalkModel, door: Doorway, angle: number): boolean {
  const samples = Math.ceil(door.width / 0.1)
  const turns = Math.ceil(Math.abs(angle) / 0.1)
  for (let turn = 1; turn <= turns; turn++) {
    const leafAngle = angle * turn / turns
    const leafX = door.dirX * Math.cos(leafAngle) + door.dirZ * Math.sin(leafAngle)
    const leafZ = door.dirZ * Math.cos(leafAngle) - door.dirX * Math.sin(leafAngle)
    for (let i = 3; i <= samples; i++) {
      const x = door.hingeX + leafX * door.width * i / samples
      const z = door.hingeZ + leafZ * door.width * i / samples
      for (const solid of model.solids) {
        if (solid.top <= door.elevation + 0.1 || solid.bottom >= door.elevation + 2) continue
        // Overhanging parts such as floating stair treads would catch the top of the leaf anywhere along its swing.
        if (turn < turns && solid.bottom <= door.elevation + 0.1) continue
        // Leaves may touch an adjoining wall, but must not pass through walls, stairs or furniture.
        if (distanceTo(solid, x, z) < -0.02) return false
      }
    }
  }
  return true
}

// Doors swing away from the walker unless only the other side has room for the open leaf.
export function doorSwing(model: WalkModel, door: Doorway, x: number, z: number): number {
  const walkerOnPositiveSide = (x - door.hingeX) * door.dirZ - (z - door.hingeZ) * door.dirX > 0
  const away = walkerOnPositiveSide ? -openAngle : openAngle
  return leafFits(model, door, away) || !leafFits(model, door, -away) ? away : -away
}

const walkSpeed = 1.4
const runSpeed = 3.2
const turnSpeed = 1.7
const wheelStep = 0.5
const doorSpeed = 3.5
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

function editable(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) return !['checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file'].includes(target.type)
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable)
}

type DoorLeaf = Doorway & { pivot: THREE.Object3D; closed: number; swing: number; target: number }

// First-person navigation: keyboard walking, dragging to look around and the mouse wheel for steps.
export class WalkthroughControls {
  walker: Walker
  private readonly camera: THREE.PerspectiveCamera
  private readonly element: HTMLElement
  private readonly requestRender: () => void
  private readonly onExit: () => void
  private readonly keys = new Set<string>()
  private model: WalkModel | null = null
  private doors: DoorLeaf[] = []
  private eye: number
  private last = 0
  private pending = 0
  private drag: { id: number; x: number; y: number } | null = null

  constructor(camera: THREE.PerspectiveCamera, element: HTMLElement, walker: Walker, requestRender: () => void, onExit: () => void) {
    this.camera = camera
    this.element = element
    this.walker = walker
    this.requestRender = requestRender
    this.onExit = onExit
    this.eye = walker.y + eyeHeight
    element.addEventListener('pointerdown', this.pointerDown)
    element.addEventListener('pointermove', this.pointerMove)
    element.addEventListener('pointerup', this.pointerUp)
    element.addEventListener('pointercancel', this.pointerUp)
    element.addEventListener('wheel', this.wheel, { passive: false })
    element.addEventListener('contextmenu', this.contextMenu)
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.release)
    this.apply()
  }

  // Rebuilds collisions and door leaves after the scene was regenerated; open doors stay open.
  attach(root: THREE.Object3D | null, project: Project) {
    this.model = createWalkModel(project, root ? obstaclesFromScene(root) : [])
    this.walker = settleWalker(this.model, this.walker)
    const previous = new Map(this.doors.map((door) => [door.id, door]))
    const pivots = new Map<string, THREE.Object3D>()
    root?.traverse((node) => {
      if (typeof node.userData.doorId === 'string') pivots.set(node.userData.doorId, node)
    })
    this.doors = doorways(project).flatMap((door) => {
      const pivot = pivots.get(door.id)
      if (!pivot) return []
      const state = previous.get(door.id)
      const leaf = { ...door, pivot, closed: -Math.atan2(door.dirZ, door.dirX), swing: state?.swing ?? 0, target: state?.target ?? 0 }
      pivot.rotation.y = leaf.closed + leaf.swing
      return [leaf]
    })
    this.requestRender()
  }

  // Advances one frame and returns whether further frames are needed.
  update(now: number): boolean {
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0
    this.last = now
    const held = (...codes: string[]) => codes.some((code) => this.keys.has(code))
    const forward = Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown'))
    const strafe = Number(held('KeyD')) - Number(held('KeyA'))
    const turn = Number(held('ArrowLeft')) - Number(held('ArrowRight'))
    const scale = (held('ShiftLeft', 'ShiftRight') ? runSpeed : walkSpeed) * dt / (Math.hypot(forward, strafe) || 1)
    const wheel = Math.sign(this.pending) * Math.min(Math.abs(this.pending), runSpeed * dt)
    this.pending -= wheel
    const ahead = forward * scale + wheel
    const side = strafe * scale
    let walker = { ...this.walker, yaw: this.walker.yaw + turn * turnSpeed * dt }
    if (this.model && (ahead || side)) {
      const sin = Math.sin(walker.yaw)
      const cos = Math.cos(walker.yaw)
      walker = moveWalker(this.model, walker, -sin * ahead + cos * side, -cos * ahead - sin * side)
    }
    this.walker = walker
    const eye = walker.y + eyeHeight
    this.eye = Math.abs(eye - this.eye) < 0.003 ? eye : this.eye + (eye - this.eye) * (1 - Math.exp(-dt * 12))
    const doorsMoving = this.updateDoors(dt)
    this.apply()
    if (Math.abs(this.pending) < 1e-4) this.pending = 0
    const active = forward !== 0 || strafe !== 0 || turn !== 0 || this.pending !== 0 || this.eye !== eye || doorsMoving
    if (!active) this.last = 0
    return active
  }

  dispose() {
    this.element.removeEventListener('pointerdown', this.pointerDown)
    this.element.removeEventListener('pointermove', this.pointerMove)
    this.element.removeEventListener('pointerup', this.pointerUp)
    this.element.removeEventListener('pointercancel', this.pointerUp)
    this.element.removeEventListener('wheel', this.wheel)
    this.element.removeEventListener('contextmenu', this.contextMenu)
    window.removeEventListener('keydown', this.keyDown)
    window.removeEventListener('keyup', this.keyUp)
    window.removeEventListener('blur', this.release)
    for (const door of this.doors) door.pivot.rotation.y = door.closed
    this.doors = []
  }

  private updateDoors(dt: number): boolean {
    let moving = false
    const { x, y, z } = this.walker
    for (const door of this.doors) {
      const distance = Math.hypot(x - door.hingeX - door.dirX * door.width / 2, z - door.hingeZ - door.dirZ * door.width / 2)
      const sameLevel = Math.abs(y - door.elevation) < 1.2
      if (this.model && door.target === 0 && sameLevel && distance < 1.6) door.target = doorSwing(this.model, door, x, z)
      else if (door.target !== 0 && (!sameLevel || distance > 2.4)) door.target = 0
      const change = door.target - door.swing
      door.swing = Math.abs(change) <= doorSpeed * dt ? door.target : door.swing + Math.sign(change) * doorSpeed * dt
      door.pivot.rotation.y = door.closed + door.swing
      if (door.swing !== door.target) moving = true
    }
    return moving
  }

  private apply() {
    this.camera.position.set(this.walker.x, this.eye, this.walker.z)
    this.camera.rotation.set(this.walker.pitch, this.walker.yaw, 0, 'YXZ')
  }

  private readonly pointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    this.element.setPointerCapture(event.pointerId)
  }

  private readonly pointerMove = (event: PointerEvent) => {
    if (!this.drag || this.drag.id !== event.pointerId) return
    // The view follows the pointer like a panorama tour.
    const radiansPerPixel = THREE.MathUtils.degToRad(this.camera.fov) / Math.max(this.element.clientHeight, 1)
    const yaw = this.walker.yaw + (event.clientX - this.drag.x) * radiansPerPixel
    const pitch = THREE.MathUtils.clamp(this.walker.pitch + (event.clientY - this.drag.y) * radiansPerPixel, -1.35, 1.35)
    this.drag = { ...this.drag, x: event.clientX, y: event.clientY }
    this.walker = { ...this.walker, yaw, pitch }
    this.apply()
    this.requestRender()
  }

  private readonly pointerUp = (event: PointerEvent) => {
    if (this.drag?.id === event.pointerId) this.drag = null
  }

  private readonly wheel = (event: WheelEvent) => {
    event.preventDefault()
    const notches = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY / 3 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? event.deltaY * 3 : event.deltaY / 100
    this.pending = THREE.MathUtils.clamp(this.pending - notches * wheelStep, -3, 3)
    this.requestRender()
  }

  private readonly contextMenu = (event: Event) => event.preventDefault()

  private readonly keyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || editable(event.target)) return
    if (event.code === 'Escape') {
      event.preventDefault()
      this.onExit()
      return
    }
    if (!movementKeys.has(event.code)) return
    event.preventDefault()
    this.keys.add(event.code)
    this.requestRender()
  }

  private readonly keyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code)
  }

  private readonly release = () => {
    this.keys.clear()
    this.drag = null
  }
}
