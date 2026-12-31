import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { addGarden, addTree, createDaylightEnvironment, createSurfaces, loadSurfacePhotos } from './appearance'
import skyUrl from './assets/photoreal/sky.hdr?url'
import { floorElevation, formatMeasurement, frontDoorLeafWidth, isFrontDoor, kindSystems, measurementDistance, siteLayout, siteTrees, stair, stairOpening, walls } from './model'
import { addKitchen, cabinetDoorLeaf } from './kitchen'
import { addLivingRoom } from './livingRoom'
import { doorId, startWalker, WalkthroughControls } from './walkthrough'
import type { Walker } from './walkthrough'
import type { Floor, MeasurementPoint, Point3, Project, System, Wall } from './model'

export type View = 'plan' | '3d'
export type SceneOptions = { eg: boolean; og: boolean; roof: boolean; elektro: boolean; lueftung: boolean }
// Interior camera preset; every request increments the count so the same room can be shown again.
export type InteriorFocus = { room: 'kitchen' | 'living'; count: number }
type Props = {
  project: Project; floor: Floor; view: View; options: SceneOptions; selected: string | null; interiorFocus: InteriorFocus
  draft: Point3[]; drawing: boolean; measuring: boolean; measurement: MeasurementPoint[]; walkthrough: boolean
  onPlace: (point: Point3) => void; onMeasure: (point: MeasurementPoint) => void; onSelect: (id: string) => void; onWalkthroughEnd: () => void
}

const systemColor: Record<System, number> = { elektro: 0xf49b45, lueftung: 0x28a4b4 }

function box(group: THREE.Group, width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material, angle = 0) {
  if (width <= 0 || height <= 0 || depth <= 0) return null
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  mesh.rotation.y = angle
  group.add(mesh)
  return mesh
}

function cylinderBetween(group: THREE.Group, start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material, segments = 12) {
  const direction = end.clone().sub(start)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), segments), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  group.add(mesh)
}

function beamBetween(group: THREE.Group, start: THREE.Vector3, end: THREE.Vector3, height: number, depth: number, material: THREE.Material) {
  const direction = end.clone().sub(start)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(direction.length(), height, depth), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction.normalize())
  group.add(mesh)
}

function wallMesh(group: THREE.Group, wall: Wall, height: number, elevation: number, facade: THREE.Material, interior: THREE.Material, frame: THREE.Material, glass: THREE.Material, plan: boolean) {
  const [x, z] = wall.from
  const dx = wall.to[0] - x
  const dz = wall.to[1] - z
  const length = Math.hypot(dx, dz)
  const angle = -Math.atan2(dz, dx)
  const material = wall.exterior ? facade : interior
  const cornerInset = wall.exterior && wall.floor !== 'garage' ? wall.thickness / 2 : 0
  const wallEnd = length - cornerInset
  const openings = [...(wall.openings ?? [])].sort((a, b) => a.at - b.at)
  const segment = (start: number, end: number, bottom: number, top: number, mat: THREE.Material, thick = wall.thickness) => {
    const center = (start + end) / 2
    return box(group, end - start, top - bottom, thick, x + dx * center / length, elevation + (bottom + top) / 2, z + dz * center / length, mat, angle)
  }
  let cursor = cornerInset
  for (const opening of openings) {
    const start = Math.max(cursor, Math.min(wallEnd, opening.at))
    const end = Math.min(wallEnd, opening.at + opening.width)
    if (end <= start) continue
    segment(cursor, start, 0, plan ? 0.18 : height, material)
    if (!plan) {
      segment(start, end, 0, Math.min(opening.bottom, height), material)
      segment(start, end, Math.min(height, opening.bottom + opening.height), height, material)
      if (opening.kind === 'window') {
        const bottom = opening.bottom
        const top = Math.min(height, opening.bottom + opening.height)
        const edge = Math.min(0.06, (end - start) / 4)
        segment(start, end, bottom, top, glass, 0.025)
        segment(start, end, bottom, Math.min(top, bottom + 0.06), frame, 0.09)
        segment(start, end, Math.max(bottom, top - 0.06), top, frame, 0.09)
        segment(start, start + edge, bottom, top, frame, 0.09)
        segment(end - edge, end, bottom, top, frame, 0.09)
        if (wall.exterior && bottom > 0) {
          const center = (start + end) / 2
          const wallCenterX = x + dx * center / length
          const wallCenterZ = z + dz * center / length
          const houseCenterX = 4.745
          const houseCenterZ = 5.8075
          let outwardX = wallCenterX - houseCenterX
          let outwardZ = wallCenterZ - houseCenterZ
          const outwardLength = Math.hypot(outwardX, outwardZ)
          if (outwardLength > 0.001) {
            outwardX /= outwardLength
            outwardZ /= outwardLength
          }
          const offset = wall.thickness / 2 + 0.055
          const sill = new THREE.MeshStandardMaterial({ color: 0xbfc3c5, roughness: 0.28, metalness: 0.72 })
          box(
            group,
            end - start + 0.05,
            0.035,
            0.14,
            wallCenterX + outwardX * offset,
            elevation + bottom - 0.02,
            wallCenterZ + outwardZ * offset,
            sill,
            angle,
          )
        }
      } else {
        const doorMaterial = opening.kind === 'garage'
          ? frame
          : new THREE.MeshStandardMaterial({ color: 0xd4c9b8, roughness: 0.72, metalness: 0.08 })
        const leaf: (THREE.Mesh | null)[] = []
        if (isFrontDoor(wall, opening)) {
          const modernDoor = new THREE.MeshStandardMaterial({ color: 0x4b5050, roughness: 0.48, metalness: 0.32 })
          const hardware = new THREE.MeshStandardMaterial({ color: 0x1d2020, roughness: 0.28, metalness: 0.72 })
          const doorEnd = Math.min(start + frontDoorLeafWidth, end)

          leaf.push(segment(start, doorEnd, 0, Math.min(height, opening.height), modernDoor, 0.045))
          if (end > doorEnd) segment(doorEnd, end, 0, Math.min(height, opening.height), glass, 0.025)

          segment(start, end, 0, 0.055, frame, 0.09)
          segment(start, end, Math.min(height, opening.height) - 0.055, Math.min(height, opening.height), frame, 0.09)
          segment(start, start + 0.055, 0, Math.min(height, opening.height), frame, 0.09)
          segment(end - 0.055, end, 0, Math.min(height, opening.height), frame, 0.09)
          segment(doorEnd - 0.035, doorEnd + 0.035, 0, Math.min(height, opening.height), frame, 0.09)

          const handleZ = z + dz * (start + 0.82) / length
          const keypadZ = z + dz * (start + 0.82) / length
          leaf.push(
            box(group, 0.028, 1.18, 0.035, x - wall.thickness * 0.38, elevation + 1.39, handleZ, hardware, 0),
            box(group, 0.018, 0.18, 0.075, x - wall.thickness * 0.43, elevation + 1.05, keypadZ, hardware, 0),
            box(group, 0.018, 0.045, 0.035, x - wall.thickness * 0.45, elevation + 1.12, keypadZ, frame, 0),
          )
        } else if (opening.cabinetFront === undefined) {
          leaf.push(segment(start, end, 0, Math.min(height, opening.height), doorMaterial, 0.035))
        }
        if (opening.kind === 'door') {
          // Leaves hang on a hinge at the opening start so the walkthrough can swing them open.
          const offset = opening.cabinetFront ?? 0
          const hinge = new THREE.Group()
          hinge.position.set(x + (dx * start + dz * offset) / length, elevation, z + (dz * start - dx * offset) / length)
          hinge.rotation.y = angle
          hinge.userData.doorId = doorId(wall, opening)
          group.add(hinge)
          for (const mesh of leaf) if (mesh) hinge.attach(mesh)
          if (opening.cabinetFront !== undefined) hinge.add(cabinetDoorLeaf(end - start, Math.min(height, opening.height)))
        }
        if (opening.kind === 'garage') {
          for (let y = 0.45; y < Math.min(height, opening.height); y += 0.45) {
            segment(start, end, y, y + 0.012, frame, 0.045)
          }
        }
      }
    } else if (opening.kind === 'window') {
      segment(start, end, 0.06, 0.12, frame, 0.045)
    }
    cursor = end
  }
  segment(cursor, wallEnd, 0, plan ? 0.18 : height, material)
}

function horizontalShape(points: [number, number][], holes: [number, number][][], y: number, material: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))
  for (const hole of holes) {
    shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))))
  }
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  return mesh
}

function horizontalPrism(points: [number, number][], bottom: number, height: number, material: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = bottom
  return mesh
}

function addPlanLabel(group: THREE.Group, text: string, x: number, z: number, y: number, width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = 96
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Die Beschriftung des Grundrisses konnte nicht erstellt werden.')
  context.fillStyle = '#53685a'
  context.font = '600 72px system-ui, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, 256, 48, 500)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  sprite.position.set(x, y, z)
  sprite.scale.set(width, width * 96 / 512, 1)
  sprite.renderOrder = 2
  group.add(sprite)
}

function addRoof(group: THREE.Group, y: number, rise: number, ridge: 'lengthwise' | 'crosswise', facade: THREE.Material, surfaces: ReturnType<typeof createSurfaces>) {
  const crosswise = ridge === 'crosswise'
  const eaveOverhang = 0.4
  const gableOverhang = 0.3
  const overhangX = crosswise ? eaveOverhang * 9.49 / 11.615 : eaveOverhang
  const overhangZ = crosswise ? gableOverhang * 11.615 / 9.49 : gableOverhang
  const minX = -overhangX
  const maxX = 9.49 + overhangX
  const minZ = -overhangZ
  const maxZ = 11.615 + overhangZ
  const point = (x: number, z: number): [number, number] => crosswise ? [z * 9.49 / 11.615, x * 11.615 / 9.49] : [x, z]
  const vertex = (x: number, height: number, z: number): number[] => {
    const [px, pz] = point(x, z)
    return [px, height, pz]
  }
  const roof = new THREE.BufferGeometry()
  roof.setAttribute('position', new THREE.Float32BufferAttribute([
    ...vertex(minX, y, minZ), ...vertex(4.745, y + rise, minZ), ...vertex(4.745, y + rise, maxZ),
    ...vertex(minX, y, minZ), ...vertex(4.745, y + rise, maxZ), ...vertex(minX, y, maxZ),
    ...vertex(4.745, y + rise, minZ), ...vertex(maxX, y, minZ), ...vertex(maxX, y, maxZ),
    ...vertex(4.745, y + rise, minZ), ...vertex(maxX, y, maxZ), ...vertex(4.745, y + rise, maxZ),
  ], 3))
  const across = Math.hypot(9.49 / 2 + overhangX, rise) / 2
  const along = (11.615 + overhangZ * 2) / 2
  roof.setAttribute('uv', new THREE.Float32BufferAttribute([
    0, 0, 0, across, along, across, 0, 0, along, across, along, 0,
    0, across, 0, 0, along, 0, 0, across, along, 0, along, across,
  ], 2))
  roof.computeVertexNormals()
  group.add(new THREE.Mesh(roof, new THREE.MeshStandardMaterial({ map: surfaces.roof, normalMap: surfaces.roofNormal, normalScale: new THREE.Vector2(0.85, 0.85), color: 0xe4e6e4, side: THREE.DoubleSide, roughness: 0.78, metalness: 0.04 })))
  const trim = new THREE.MeshStandardMaterial({ color: 0x303638, roughness: 0.38, metalness: 0.62 })
  for (const edge of [minX, maxX]) {
    const [x1, z1] = point(edge, minZ)
    const [x2, z2] = point(edge, maxZ)
    box(group, Math.hypot(x2 - x1, z2 - z1), 0.14, 0.12, (x1 + x2) / 2, y - 0.035, (z1 + z2) / 2, trim, -Math.atan2(z2 - z1, x2 - x1))
    cylinderBetween(group, new THREE.Vector3(x1, y - 0.09, z1), new THREE.Vector3(x2, y - 0.09, z2), 0.075, trim, 16)
  }
  cylinderBetween(group, new THREE.Vector3(...vertex(4.745, y + rise + 0.035, minZ) as [number, number, number]), new THREE.Vector3(...vertex(4.745, y + rise + 0.035, maxZ) as [number, number, number]), 0.095, trim, 16)
  const gable = new THREE.BufferGeometry()
  gable.setAttribute('position', new THREE.Float32BufferAttribute([
    ...vertex(0, y, 0), ...vertex(9.49, y, 0), ...vertex(4.745, y + rise, 0),
    ...vertex(0, y, 11.615), ...vertex(9.49, y, 11.615), ...vertex(4.745, y + rise, 11.615),
  ], 3))
  gable.computeVertexNormals()
  const gableMaterial = facade.clone()
  gableMaterial.side = THREE.DoubleSide
  group.add(new THREE.Mesh(gable, gableMaterial))
  for (const z of [minZ, maxZ]) {
    beamBetween(group, new THREE.Vector3(...vertex(minX, y, z) as [number, number, number]), new THREE.Vector3(...vertex(4.745, y + rise, z) as [number, number, number]), 0.16, 0.1, trim)
    beamBetween(group, new THREE.Vector3(...vertex(4.745, y + rise, z) as [number, number, number]), new THREE.Vector3(...vertex(maxX, y, z) as [number, number, number]), 0.16, 0.1, trim)
  }
}

function addFrontDoorCanopy(group: THREE.Group) {
  const projection = 1
  const width = 2.7
  const garageEdgeZ = siteLayout.garageFrontZ + 0.24 / 2
  const farEdgeZ = garageEdgeZ + width
  const wallFaceX = -0.365 / 2
  const backX = wallFaceX + 0.04
  const frontX = wallFaceX - projection
  const depth = backX - frontX
  const centerZ = (garageEdgeZ + farEdgeZ) / 2
  const centerY = 2.46
  const metal = new THREE.MeshStandardMaterial({ color: 0x383e42, roughness: 0.42, metalness: 0.68 })
  const soffit = new THREE.MeshStandardMaterial({ color: 0xb8aa94, roughness: 0.82 })

  const roof = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.12, width), metal)
  roof.position.set((backX + frontX) / 2, centerY, centerZ)
  group.add(roof)

  const underside = new THREE.Mesh(new THREE.BoxGeometry(depth - 0.04, 0.018, width - 0.08), soffit)
  underside.position.set((backX + frontX) / 2, centerY - 0.068, centerZ)
  group.add(underside)

  box(group, 0.055, 0.15, width, frontX, centerY, centerZ, metal)
  for (const side of [-1, 1]) {
    const sideZ = centerZ + side * (width / 2 - 0.025)
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.15, 0.05), metal)
    fascia.position.set((backX + frontX) / 2, centerY, sideZ)
    group.add(fascia)
  }
}

function addMeasurement(group: THREE.Group, points: MeasurementPoint[], plan: boolean, elevation: number) {
  if (!points.length) return
  const material = new THREE.MeshBasicMaterial({ color: 0xe06b3f, depthTest: false })
  const positions = points.map((point) => new THREE.Vector3(point.x, plan ? elevation + 0.72 : point.y, point.z))
  for (const position of positions) {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(plan ? 0.13 : 0.1, 16, 12), material)
    marker.position.copy(position)
    marker.renderOrder = 20
    marker.userData.measurementOverlay = true
    group.add(marker)
  }
  if (positions.length !== 2) return
  const [start, end] = positions
  const direction = end.clone().sub(start)
  const distance = measurementDistance(points[0], points[1])
  if (direction.length() > 0.001) {
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, direction.length(), 10), material)
    line.position.copy(start).add(end).multiplyScalar(0.5)
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    line.renderOrder = 20
    line.userData.measurementOverlay = true
    group.add(line)
  }

  const canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Die Messbeschriftung konnte nicht erstellt werden.')
  context.fillStyle = 'rgba(255, 255, 255, 0.96)'
  context.fillRect(4, 4, 504, 120)
  context.strokeStyle = '#e06b3f'
  context.lineWidth = 6
  context.strokeRect(4, 4, 504, 120)
  context.fillStyle = '#74351f'
  context.font = '700 58px system-ui, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(formatMeasurement(distance), 256, 66, 480)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  label.position.copy(start).add(end).multiplyScalar(0.5)
  label.position.y += plan ? 0.05 : 0.25
  label.scale.set(plan ? 2.2 : 1.8, plan ? 0.55 : 0.45, 1)
  label.renderOrder = 21
  label.userData.measurementOverlay = true
  group.add(label)
}

function addScene(group: THREE.Group, props: Omit<Props, 'interiorFocus' | 'walkthrough' | 'onWalkthroughEnd'>, surfaces: ReturnType<typeof createSurfaces> | null) {
  const { project, view, floor, options, selected, draft } = props
  const plan = view === 'plan'
  const facade = new THREE.MeshStandardMaterial({ color: plan ? 0x71877a : project.colors.facade, map: surfaces?.plaster ?? null, normalMap: surfaces?.plasterNormal ?? null, normalScale: new THREE.Vector2(0.38, 0.38), roughness: 0.91 })
  const interior = new THREE.MeshStandardMaterial({ color: plan ? 0x9aa99e : 0xe8e4dc, roughness: 0.92 })
  const frame = new THREE.MeshStandardMaterial({ color: project.colors.windows, roughness: 0.3, metalness: 0.48 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x718793,
    metalness: 0.08,
    roughness: 0.055,
    transmission: 0.32,
    thickness: 0.025,
    ior: 1.5,
    envMapIntensity: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.045,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
  })
  const slab = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, side: THREE.DoubleSide })
  const terrace = new THREE.MeshStandardMaterial({ color: plan ? 0xd4c0a3 : 0xffffff, map: surfaces?.paving ?? null, roughness: 0.95, side: THREE.DoubleSide })
  const garageSlab = new THREE.MeshStandardMaterial({ color: 0xccccca, side: THREE.DoubleSide })
  const visible = (f: Floor) => plan ? floor === f : options[f]
  const house: [number, number][] = [[0, 0], [9.49, 0], [9.49, 11.615], [0, 11.615]]
  const garage: [number, number][] = [[siteLayout.garageLeftX, 0.15], [siteLayout.garageRightX, -4.92], [siteLayout.garageRightX, siteLayout.garageFrontZ], [siteLayout.garageLeftX, siteLayout.garageFrontZ]]

  if (surfaces) {
    if (visible('eg')) {
      group.add(horizontalShape([
        [siteLayout.garageLeftX, siteLayout.garageFrontZ],
        [siteLayout.garageRightX, siteLayout.garageFrontZ],
        [siteLayout.garageRightX, siteLayout.frontStripEndZ],
        [siteLayout.garageRightX - siteLayout.frontFlowerStripWidth, siteLayout.frontStripEndZ],
        [siteLayout.garageRightX - siteLayout.frontFlowerStripWidth, siteLayout.houseFrontZ + siteLayout.frontFlowerStripWidth],
        [siteLayout.garageRightX, siteLayout.houseFrontZ + siteLayout.frontFlowerStripWidth],
        [siteLayout.garageRightX, siteLayout.streetZ],
        [siteLayout.garageLeftX, siteLayout.streetZ],
      ], [], -0.055, terrace))
    }
  }
  if (visible('eg')) {
    group.add(horizontalShape(house, [], -0.035, slab))
    group.add(horizontalShape(garage, [], -0.04, garageSlab))
    group.add(horizontalShape([[9.49, 1.12], [13.99, 1.12], [13.99, 8.62], [9.49, 8.62]], [], -0.045, terrace))
  }
  if (plan) {
    const y = floorElevation(project, floor) + 0.55
    const labels: [string, number, number, number][] = floor === 'eg'
      ? [['Garage', (siteLayout.garageLeftX + siteLayout.garageRightX) / 2, 2.5, 2.4], ['Speise', 4.35, 1.45, 1.5], ['Garderobe', 0.9, 10.1, 1.5], ['Wohnen · Essen', 6.9, 7.75, 2.6], ['Küche', 7.4, 1.55, 1.2]]
      : [['Kind', 7.8, 2.6, 1.4], ['Flur', 5.2, 5.3, 1.2], ['Bad', 1.7, 9.4, 1.2]]
    for (const [label, x, z, width] of labels) addPlanLabel(group, label, x, z, y, width)
  }
  if (visible('og')) group.add(horizontalShape(house, [stairOpening], project.dimensions.egHeight - 0.035, slab))
  if (!plan && visible('eg') && !options.og) group.add(horizontalShape(house, [stairOpening], project.dimensions.egHeight + 0.02, slab))
  if (surfaces && options.eg && options.roof) {
    const garageRoof = new THREE.MeshStandardMaterial({ color: 0x68774b, roughness: 1, metalness: 0, side: THREE.DoubleSide })
    const garageRoofSlab = new THREE.MeshStandardMaterial({ color: 0xbfc0b8, roughness: 0.96, side: THREE.DoubleSide })
    group.add(horizontalPrism(garage, project.dimensions.garageHeight, 0.2, garageRoofSlab))
    group.add(horizontalPrism(garage, project.dimensions.garageHeight + 0.2, 0.1, garageRoof))
    for (let i = 0; i < garage.length; i++) {
      const a = garage[i], b = garage[(i + 1) % garage.length]
      wallMesh(group, { floor: 'garage', from: a, to: b, thickness: 0.15 }, 0.12, project.dimensions.garageHeight + 0.3, facade, facade, frame, glass, false)
    }
  }
  if (surfaces && options.og && options.roof) addRoof(group, project.dimensions.egHeight + project.dimensions.ogHeight + 0.025, project.dimensions.roofRise, project.dimensions.ridge, facade, surfaces)
  if (surfaces && options.eg && options.roof) addFrontDoorCanopy(group)
  for (const wall of walls) {
    const f = wall.floor === 'garage' ? 'eg' : wall.floor
    if (!visible(f)) continue
    const y = wall.floor === 'og' ? project.dimensions.egHeight : 0
    const height = wall.floor === 'garage' ? project.dimensions.garageHeight : wall.floor === 'og' ? project.dimensions.ogHeight : project.dimensions.egHeight
    wallMesh(group, wall, height, y, facade, interior, frame, glass, plan)
  }
  for (const f of ['eg', 'og'] as const) {
    if (!visible(f)) continue
    const exterior = walls.find((wall) => wall.floor === f && wall.exterior)
    if (!exterior) continue
    const elevation = f === 'og' ? project.dimensions.egHeight : 0
    const height = plan ? 0.18 : project.dimensions[`${f}Height`]
    for (const [x, z] of house) {
      box(group, exterior.thickness, height, exterior.thickness, x, elevation + height / 2, z, facade)
    }
  }
  if (visible('eg')) {
    // Interior views without the upper floor close the ground floor with a slab just above the walls.
    const ceiling = !plan && !options.og ? project.dimensions.egHeight + 0.02 : project.dimensions.egHeight - 0.035
    addKitchen(group, plan, ceiling)
    addLivingRoom(group, plan, ceiling)
    const stairMaterial = new THREE.MeshStandardMaterial({ color: 0xc3b9a9 })
    for (let i = 0; i < stair.steps; i++) {
      const h = plan ? 0.025 : project.dimensions.egHeight * (i + 1) / stair.steps
      box(group, stair.width, h, stair.treadDepth, stair.centerX, h / 2, stair.firstTreadZ - i * stair.treadDepth, stairMaterial)
    }
  }

  for (const point of project.points) {
    if (!visible(point.floor) || !options[kindSystems[point.kind]]) continue
    const mat = new THREE.MeshBasicMaterial({ color: point.id === selected ? 0xffffff : systemColor[kindSystems[point.kind]] })
    const geometry = point.kind === 'schalter' ? new THREE.BoxGeometry(0.25, 0.25, 0.25)
      : point.kind === 'leuchte' ? new THREE.OctahedronGeometry(0.2)
        : point.kind === 'abluft' ? new THREE.ConeGeometry(0.16, 0.3, 4)
          : new THREE.SphereGeometry(0.16, 12, 8)
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.position.set(point.x, floorElevation(project, point.floor) + (plan ? 0.35 : point.height), point.z)
    mesh.userData.selectionId = point.id
    group.add(mesh)
  }
  const addRoute = (points: Point3[], f: Floor, color: number, id?: string) => {
    if (points.length < 2) return
    const elevation = floorElevation(project, f)
    const material = new THREE.MeshBasicMaterial({ color })
    for (let i = 1; i < points.length; i++) {
      const start = new THREE.Vector3(points[i - 1].x, elevation + (plan ? 0.3 : points[i - 1].height), points[i - 1].z)
      const end = new THREE.Vector3(points[i].x, elevation + (plan ? 0.3 : points[i].height), points[i].z)
      const direction = end.clone().sub(start)
      if (direction.length() < 0.001) continue
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, direction.length(), 8), material)
      mesh.position.copy(start).add(end).multiplyScalar(0.5)
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
      if (id) mesh.userData.selectionId = id
      group.add(mesh)
    }
  }
  for (const route of project.routes) {
    if (visible(route.floor) && options[route.system]) addRoute(route.points, route.floor, route.id === selected ? 0xffffff : systemColor[route.system], route.id)
  }
  if (draft.length) {
    addRoute(draft, floor, 0xeb4279)
    for (const p of draft) {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xeb4279 }))
      marker.position.set(p.x, floorElevation(project, floor) + (plan ? 0.32 : p.height), p.z)
      group.add(marker)
    }
  }
  addMeasurement(group, props.measurement, plan, floorElevation(project, floor))
  if (!plan) {
    group.traverse((node) => {
      if (node instanceof THREE.Mesh && !node.userData.measurementOverlay) {
        node.castShadow = node.material !== glass
        node.receiveShadow = true
      }
    })
  }
}

function disposeGroup(group: THREE.Group) {
  const materials = new Set<THREE.Material>()
  group.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose()
      if (node instanceof THREE.InstancedMesh) node.dispose()
      const list = Array.isArray(node.material) ? node.material : [node.material]
      list.forEach((material) => materials.add(material))
    } else if (node instanceof THREE.Sprite) {
      node.material.map?.dispose()
      materials.add(node.material)
    }
  })
  materials.forEach((material) => material.dispose())
}

export default function Scene(props: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const groupRef = useRef<THREE.Group | null>(null)
  const cameraRef = useRef<THREE.Camera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const renderRef = useRef<(() => void) | null>(null)
  const surfacesRef = useRef<ReturnType<typeof createSurfaces> | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const walkRef = useRef<WalkthroughControls | null>(null)
  const walkerRef = useRef<Walker | null>(null)
  const propsRef = useRef(props)
  const { project, view, floor, options, selected, interiorFocus, draft, drawing, measuring, measurement, walkthrough, onPlace, onMeasure, onSelect, onWalkthroughEnd } = props

  useEffect(() => {
    propsRef.current = { project, view, floor, options, selected, interiorFocus, draft, drawing, measuring, measurement, walkthrough, onPlace, onMeasure, onSelect, onWalkthroughEnd }
  }, [project, view, floor, options, selected, interiorFocus, draft, drawing, measuring, measurement, walkthrough, onPlace, onMeasure, onSelect, onWalkthroughEnd])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(view === 'plan' ? 0xecefe9 : 0xc3d6e1)
    sceneRef.current = scene
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    let environment: THREE.WebGLRenderTarget | null = null
    let sky: THREE.DataTexture | null = null
    let disposed = false
    let site: THREE.Group | null = null
    let surfaces: ReturnType<typeof createSurfaces> | null = null
    if (view === '3d') {
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 0.88
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.VSMShadowMap
      environment = createDaylightEnvironment(renderer)
      scene.environment = environment.texture
      scene.environmentIntensity = 0.55
      scene.background = new THREE.Color(0xd2c8b8)
      scene.fog = new THREE.Fog(0xd2c8b8, 34, 115)
      surfaces = createSurfaces()
      surfacesRef.current = surfaces
      site = new THREE.Group()
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(960, 960), new THREE.MeshStandardMaterial({ color: 0xe8ece2, map: surfaces.grass, roughness: 1 }))
      ground.rotation.x = -Math.PI / 2
      ground.position.set(2, -0.13, 3)
      site.add(ground)
      addGarden(site)
      for (const tree of siteTrees) addTree(site, tree.x, tree.z, tree.seed)
      site.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = node !== ground
          node.receiveShadow = true
        }
      })
      scene.add(site)
    }
    scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x626b50, view === 'plan' ? 2.2 : 0.42))
    const sun = new THREE.DirectionalLight(0xffe7c2, view === 'plan' ? 2.1 : 2.8)
    if (view === 'plan') sun.position.set(6, 15, 8)
    else sun.position.set(-14, 18, 12)
    if (view === '3d') {
      sun.castShadow = true
      sun.shadow.mapSize.set(4096, 4096)
      sun.shadow.camera.left = -25; sun.shadow.camera.right = 25
      sun.shadow.camera.top = 25; sun.shadow.camera.bottom = -25
      sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 80
      sun.shadow.bias = -0.00008
      sun.shadow.normalBias = 0.025
      sun.shadow.radius = 3
      sun.shadow.blurSamples = 8
      sun.target.position.set(2, 0, 3)
      scene.add(sun.target)
    }
    scene.add(sun)
    container.appendChild(renderer.domElement)
    canvasRef.current = renderer.domElement
    const camera = view === 'plan'
      ? new THREE.OrthographicCamera(-12, 12, 12, -12, 0.1, 100)
      : new THREE.PerspectiveCamera(40, 1, 0.1, 300)
    if (view === 'plan') {
      camera.position.set(2, 35, 3.2)
      camera.up.set(0, 0, -1)
    } else camera.position.set(-28, 12, 31)
    const controls = new OrbitControls(camera, renderer.domElement)
    cameraRef.current = camera
    controlsRef.current = controls
    controls.target.set(0.8, view === 'plan' ? 0 : 3.1, 3.2)
    controls.enableDamping = true
    controls.enableRotate = view === '3d'
    controls.screenSpacePanning = true
    controls.mouseButtons.LEFT = view === 'plan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE
    controls.update()
    let frameId = 0
    const render = (now: number) => {
      frameId = 0
      const walk = walkRef.current
      if (walk) {
        if (walk.update(now)) requestRender()
      } else controls.update()
      renderer.render(scene, camera)
    }
    const requestRender = () => { if (!frameId) frameId = requestAnimationFrame(render) }
    renderRef.current = requestRender
    controls.addEventListener('change', requestRender)
    const resize = () => {
      const w = container.clientWidth || 1, h = container.clientHeight || 1
      renderer.setSize(w, h)
      if (camera instanceof THREE.OrthographicCamera) {
        const span = 11
        camera.left = -span * w / h; camera.right = span * w / h; camera.top = span; camera.bottom = -span
      } else camera.aspect = w / h
      camera.updateProjectionMatrix()
      requestRender()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    resize()
    const stopLoading = surfaces ? loadSurfacePhotos(surfaces, requestRender) : () => {}
    if (view === '3d') {
      new HDRLoader().load(skyUrl, (loaded) => {
        if (disposed) { loaded.dispose(); return }
        loaded.mapping = THREE.EquirectangularReflectionMapping
        const generator = new THREE.PMREMGenerator(renderer)
        const photographedEnvironment = generator.fromEquirectangular(loaded)
        generator.dispose()
        environment?.dispose()
        environment = photographedEnvironment
        sky = loaded
        scene.environment = photographedEnvironment.texture
        scene.environmentIntensity = 0.62
        scene.environmentRotation.y = 0.65
        scene.background = loaded
        scene.backgroundIntensity = 0.9
        scene.backgroundRotation.y = 0.65
        scene.backgroundBlurriness = 0.025
        requestRender()
      }, undefined, (error) => {
        if (!disposed) console.error('Die lokale Tageslichtumgebung konnte nicht geladen werden.', error)
      })
    }
    let startX = 0, startY = 0
    const down = (event: PointerEvent) => { startX = event.clientX; startY = event.clientY }
    const up = (event: PointerEvent) => {
      if (event.button !== 0 || Math.hypot(event.clientX - startX, event.clientY - startY) > 5) return
      const rect = renderer.domElement.getBoundingClientRect()
      const mouse = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1)
      const ray = new THREE.Raycaster()
      ray.setFromCamera(mouse, camera)
      const current = propsRef.current
      if (current.measuring) {
        const point = new THREE.Vector3()
        if (current.view === 'plan') {
          const elevation = floorElevation(current.project, current.floor)
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -elevation)
          if (ray.ray.intersectPlane(plane, point)) current.onMeasure({ x: Math.round(point.x * 100) / 100, y: elevation, z: Math.round(point.z * 100) / 100 })
        } else if (groupRef.current) {
          const hit = ray.intersectObjects(groupRef.current.children, true).find((item) => item.object instanceof THREE.Mesh && !item.object.userData.measurementOverlay)
          if (hit) current.onMeasure({ x: Math.round(hit.point.x * 100) / 100, y: Math.round(hit.point.y * 100) / 100, z: Math.round(hit.point.z * 100) / 100 })
        }
      } else if (current.drawing && current.view === 'plan') {
        const point = new THREE.Vector3()
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorElevation(current.project, current.floor))
        if (ray.ray.intersectPlane(plane, point)) current.onPlace({ x: Math.round(point.x * 100) / 100, z: Math.round(point.z * 100) / 100, height: 0 })
      } else if (groupRef.current) {
        const hit = ray.intersectObjects(groupRef.current.children, true).find((item) => typeof item.object.userData.selectionId === 'string')
        if (hit) current.onSelect(hit.object.userData.selectionId)
      }
    }
    renderer.domElement.addEventListener('pointerdown', down)
    renderer.domElement.addEventListener('pointerup', up)
    return () => {
      disposed = true; stopLoading()
      cancelAnimationFrame(frameId); observer.disconnect(); controls.removeEventListener('change', requestRender); controls.dispose()
      renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointerup', up)
      if (site) disposeGroup(site)
      surfaces?.dispose(); surfacesRef.current = null
      environment?.dispose(); sky?.dispose(); renderer.dispose(); renderer.domElement.remove(); sceneRef.current = null; renderRef.current = null
      cameraRef.current = null; controlsRef.current = null; canvasRef.current = null
    }
  }, [view, floor])

  useEffect(() => {
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (view !== '3d' || !interiorFocus.count || !(camera instanceof THREE.PerspectiveCamera) || !controls) return
    if (interiorFocus.room === 'kitchen') {
      // Looks from the dining area past the peninsula; narrow canvases need more distance to show the whole kitchen width.
      const target = new THREE.Vector3(7.3, 1.15, 1.3)
      const fit = 2.3 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)
      camera.position.copy(target).addScaledVector(new THREE.Vector3(0.2, 0.1, 1).normalize(), THREE.MathUtils.clamp(fit, 6, 9))
      controls.target.copy(target)
    } else {
      // From behind the hob across the dining table to the sofa, like the planning views.
      camera.position.set(8.05, 1.72, 1.5)
      controls.target.set(6.45, 0.95, 9.2)
    }
    controls.update()
    renderRef.current?.()
  }, [interiorFocus, view])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const group = new THREE.Group()
    groupRef.current = group
    addScene(group, { project, floor, view, options, selected, draft, drawing, measuring, measurement, onPlace, onMeasure, onSelect }, surfacesRef.current)
    scene.add(group)
    walkRef.current?.attach(group, project)
    renderRef.current?.()
    return () => {
      scene.remove(group)
      disposeGroup(group)
      groupRef.current = null
    }
  }, [project, options, selected, draft, view, floor, drawing, measuring, measurement, onPlace, onMeasure, onSelect])

  useEffect(() => {
    if (!walkthrough || view !== '3d') {
      walkerRef.current = null
      return
    }
    const camera = cameraRef.current
    const controls = controlsRef.current
    const canvas = canvasRef.current
    if (!(camera instanceof THREE.PerspectiveCamera) || !controls || !canvas) return
    const orbit = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), order: camera.rotation.order, fov: camera.fov, target: controls.target.clone() }
    controls.enabled = false
    camera.fov = 65
    camera.updateProjectionMatrix()
    // The walker survives a renderer rebuild (e.g. a storey switch) and only resets when a new tour starts.
    const walk = new WalkthroughControls(camera, canvas, walkerRef.current ?? startWalker(), () => renderRef.current?.(), () => propsRef.current.onWalkthroughEnd())
    walk.attach(groupRef.current, propsRef.current.project)
    walkRef.current = walk
    return () => {
      walkerRef.current = walk.walker
      walk.dispose()
      walkRef.current = null
      camera.fov = orbit.fov
      camera.rotation.order = orbit.order
      camera.position.copy(orbit.position)
      camera.quaternion.copy(orbit.quaternion)
      camera.updateProjectionMatrix()
      controls.target.copy(orbit.target)
      controls.enabled = true
      controls.update()
      renderRef.current?.()
    }
  }, [walkthrough, view, floor])

  const label = view === 'plan' ? 'Interaktiver Grundriss' : walkthrough ? 'Rundgang in Ich-Perspektive' : 'Dreidimensionale Hausansicht'
  return <div ref={containerRef} className={`scene ${props.drawing ? 'scene--drawing' : ''} ${props.measuring ? 'scene--measuring' : ''} ${walkthrough ? 'scene--walking' : ''}`} aria-label={label} />
}
