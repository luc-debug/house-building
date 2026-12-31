import * as THREE from 'three'
import roofUrl from './assets/photoreal/roof.jpg'
import roofNormalUrl from './assets/photoreal/roof-normal.jpg'
import plasterNormalUrl from './assets/photoreal/plaster-normal.jpg'
import pavingUrl from './assets/photoreal/paving.jpg'
import grassUrl from './assets/photoreal/lawn.jpg'
import { siteLayout } from './model'

const pavingRepeat: [number, number] = [0.5, 0.865]

function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Die Oberfläche konnte nicht erzeugt werden.')
  return { canvas, context }
}

function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function texture(canvas: HTMLCanvasElement) {
  const result = new THREE.CanvasTexture(canvas)
  result.colorSpace = THREE.SRGBColorSpace
  result.wrapS = THREE.RepeatWrapping
  result.wrapT = THREE.RepeatWrapping
  result.anisotropy = 8
  return result
}

function makePlaster() {
  const { canvas, context } = canvas2d(512, 512)
  const image = context.createImageData(512, 512)
  const random = randomSource(21)
  for (let i = 0; i < image.data.length; i += 4) {
    const fineNoise = random() * 7
    const grain = random() > 0.985 ? random() * 14 : 0
    const value = 236 + Math.floor(fineNoise - grain)
    image.data[i] = value
    image.data[i + 1] = value - 1
    image.data[i + 2] = value - 3
    image.data[i + 3] = 255
  }
  context.putImageData(image, 0, 0)

  for (let i = 0; i < 18000; i++) {
    const size = 0.35 + random() * 0.9
    const shade = random() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(110,108,102,0.10)'
    context.fillStyle = shade
    context.beginPath()
    context.arc(random() * 512, random() * 512, size, 0, Math.PI * 2)
    context.fill()
  }
  return texture(canvas)
}

function makeNeutralNormal() {
  const { canvas, context } = canvas2d(1, 1)
  context.fillStyle = '#8080ff'
  context.fillRect(0, 0, 1, 1)
  const result = texture(canvas)
  result.colorSpace = THREE.NoColorSpace
  return result
}

function makeRoofTiles() {
  const { canvas, context } = canvas2d(512, 512)
  const random = randomSource(47)
  context.fillStyle = '#303638'
  context.fillRect(0, 0, 512, 512)
  const columns = 4, rows = 6, w = 512 / columns, h = 512 / rows
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col <= columns; col++) {
      const x = col * w + (row % 2) * w / 2
      const y = row * h
      const shade = Math.floor(52 + random() * 15)
      context.fillStyle = `rgb(${shade},${shade + 4},${shade + 5})`
      context.fillRect(x + 2, y + 2, w - 4, h - 4)
      const gradient = context.createLinearGradient(0, y, 0, y + h)
      gradient.addColorStop(0, 'rgba(255,255,255,0.07)')
      gradient.addColorStop(0.75, 'rgba(255,255,255,0)')
      gradient.addColorStop(1, 'rgba(0,0,0,0.25)')
      context.fillStyle = gradient
      context.fillRect(x + 2, y + 2, w - 4, h - 4)
    }
  }
  return texture(canvas)
}

function makePaving() {
  const { canvas, context } = canvas2d(512, 512)
  const random = randomSource(53)
  context.fillStyle = '#b3b0a7'
  context.fillRect(0, 0, 512, 512)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const shade = Math.floor(187 + random() * 18)
      context.fillStyle = `rgb(${shade},${shade - 2},${shade - 8})`
      context.fillRect(col * 128 + 2, row * 128 + 2, 124, 124)
    }
  }
  for (let i = 0; i < 10000; i++) {
    const shade = random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(50,45,38,0.05)'
    context.fillStyle = shade
    context.fillRect(random() * 512, random() * 512, 1, 1)
  }
  const result = texture(canvas)
  result.repeat.set(...pavingRepeat)
  return result
}

function makeGrass() {
  const { canvas, context } = canvas2d(512, 512)
  const random = randomSource(79)
  context.fillStyle = '#77865b'
  context.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 38000; i++) {
    const shade = Math.floor(78 + random() * 65)
    context.fillStyle = `rgba(${shade},${shade + 19},${Math.floor(shade * 0.62)},0.3)`
    const x = random() * 512, y = random() * 512
    context.fillRect(x, y, 1 + random() * 2, 1 + random() * 4)
  }
  const result = texture(canvas)
  result.repeat.set(160, 160)
  return result
}

export function createSurfaces() {
  const plaster = makePlaster()
  plaster.repeat.set(7, 4)
  const roof = makeRoofTiles()
  const paving = makePaving()
  const grass = makeGrass()
  const plasterNormal = makeNeutralNormal()
  const roofNormal = makeNeutralNormal()
  return {
    plaster, roof, paving, grass, plasterNormal, roofNormal,
    dispose: () => { plaster.dispose(); roof.dispose(); paving.dispose(); grass.dispose(); plasterNormal.dispose(); roofNormal.dispose() },
  }
}

export function loadSurfacePhotos(surfaces: ReturnType<typeof createSurfaces>, onChange: () => void) {
  let active = true
  const loader = new THREE.TextureLoader()
  const maps: { target: THREE.Texture; url: string; repeat?: [number, number] }[] = [
    { target: surfaces.roof, url: roofUrl, repeat: [0.25, 0.25] },
    { target: surfaces.roofNormal, url: roofNormalUrl, repeat: [0.25, 0.25] },
    { target: surfaces.plasterNormal, url: plasterNormalUrl, repeat: [7, 4] },
    { target: surfaces.paving, url: pavingUrl, repeat: pavingRepeat },
    { target: surfaces.grass, url: grassUrl, repeat: [960 / 1.4, 960 / 1.4] },
  ]
  for (const { target, url, repeat } of maps) {
    loader.load(url, (loaded) => {
      if (active) {
        target.dispose()
        target.image = loaded.image
        if (repeat !== undefined) target.repeat.set(...repeat)
        target.needsUpdate = true
        onChange()
      }
      loaded.dispose()
    }, undefined, (error) => {
      if (active) console.error(`Die lokale Oberflächentextur ${url} konnte nicht geladen werden.`, error)
    })
  }
  return () => { active = false }
}

function addShrub(group: THREE.Group, x: number, z: number, seed: number, radius: number) {
  const random = randomSource(seed)
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.075)
  shape.quadraticCurveTo(0.065, -0.025, 0.035, 0.045)
  shape.lineTo(0, 0.085)
  shape.quadraticCurveTo(-0.065, 0.005, 0, -0.075)
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, side: THREE.DoubleSide })
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 3), material, 900)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  for (let i = 0; i < leaves.count; i++) {
    const angle = random() * Math.PI * 2
    const vertical = random() * 2 - 1
    const volume = Math.cbrt(random())
    const spread = Math.sqrt(1 - vertical * vertical) * volume
    transform.position.set(x + Math.cos(angle) * spread * radius, 0.02 + radius * 0.72 + vertical * volume * radius * 0.65, z + Math.sin(angle) * spread * radius)
    transform.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI)
    const scale = 0.8 + random() * 0.85
    transform.scale.set(scale, scale, scale)
    transform.updateMatrix()
    leaves.setMatrixAt(i, transform.matrix)
    color.setHSL(0.23 + random() * 0.075, 0.38 + random() * 0.22, 0.14 + random() * 0.13)
    leaves.setColorAt(i, color)
  }
  leaves.computeBoundingSphere()
  group.add(leaves)
}

function addHydrangea(group: THREE.Group, x: number, z: number, seed: number) {
  const random = randomSource(seed)
  addShrub(group, x, z, seed, 0.3)
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 })
  const blossoms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 1), material, 28)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  const palette = ['#dca8c7', '#b6c5e3', '#c5addd', '#ead6e3']
  for (let i = 0; i < blossoms.count; i++) {
    const angle = random() * Math.PI * 2
    const vertical = 0.25 + random() * 0.75
    const spread = Math.sqrt(1 - vertical * vertical)
    transform.position.set(x + Math.cos(angle) * spread * 0.28, 0.4 + vertical * 0.24, z + Math.sin(angle) * spread * 0.28)
    transform.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI)
    const scale = 0.8 + random() * 0.45
    transform.scale.set(scale, scale, scale)
    transform.updateMatrix()
    blossoms.setMatrixAt(i, transform.matrix)
    color.set(palette[Math.floor(random() * palette.length)]).offsetHSL(0, 0, (random() - 0.5) * 0.08)
    blossoms.setColorAt(i, color)
  }
  blossoms.computeBoundingSphere()
  group.add(blossoms)
}

function addGrassClump(group: THREE.Group, x: number, z: number, seed: number) {
  const random = randomSource(seed)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.025, 0, 0, 0.025, 0, 0, 0, 1, 0], 3))
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide })
  const blades = new THREE.InstancedMesh(geometry, material, 110)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  for (let i = 0; i < blades.count; i++) {
    const angle = random() * Math.PI * 2
    const distance = Math.sqrt(random()) * 0.3
    transform.position.set(x + Math.cos(angle) * distance, -0.06, z + Math.sin(angle) * distance)
    transform.rotation.set((random() - 0.5) * 0.22, random() * Math.PI * 2, (random() - 0.5) * 0.4)
    transform.scale.set(0.7 + random() * 0.6, 0.35 + random() * 0.48, 1)
    transform.updateMatrix()
    blades.setMatrixAt(i, transform.matrix)
    color.setHSL(0.18 + random() * 0.09, 0.34 + random() * 0.2, 0.22 + random() * 0.16)
    blades.setColorAt(i, color)
  }
  blades.computeBoundingSphere()
  group.add(blades)
}

export function addGarden(group: THREE.Group) {
  const soil = new THREE.MeshStandardMaterial({ color: 0x4c4739, roughness: 1 })
  const edging = new THREE.MeshStandardMaterial({ color: 0xa5a298, roughness: 0.93 })
  const frontWidth = siteLayout.frontFlowerStripWidth
  const frontCornerZ = siteLayout.houseFrontZ + frontWidth
  const beds: [number, number, number, number][] = [
    [(9.49 - frontWidth) / 2, siteLayout.houseFrontZ + frontWidth / 2, 9.49 + frontWidth, frontWidth],
    [-frontWidth / 2, (siteLayout.frontStripEndZ + frontCornerZ) / 2, frontWidth, frontCornerZ - siteLayout.frontStripEndZ],
    [10.15, 10.15, 1.25, 2.65], [10.45, -1.6, 1.8, 3.6],
  ]
  for (const [x, z, width, depth] of beds) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, depth), soil)
    bed.position.set(x, -0.095, z)
    group.add(bed)
    for (const side of [-1, 1]) {
      const longEdge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.075, 0.055), edging)
      longEdge.position.set(x, -0.075, z + side * depth / 2)
      group.add(longEdge)
      const shortEdge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, depth), edging)
      shortEdge.position.set(x + side * width / 2, -0.075, z)
      group.add(shortEdge)
    }
  }
  const stripWidth = siteLayout.flowerStripWidth
  const stripLength = siteLayout.streetZ - siteLayout.garageFrontZ
  const stripX = siteLayout.garageLeftX - stripWidth / 2
  const stripZ = (siteLayout.garageFrontZ + siteLayout.streetZ) / 2
  const groundCover = new THREE.MeshStandardMaterial({ color: 0x58713f, roughness: 1 })
  const strip = new THREE.Mesh(new THREE.BoxGeometry(stripWidth, 0.08, stripLength), groundCover)
  strip.position.set(stripX, -0.09, stripZ)
  group.add(strip)
  for (const side of [-1, 1]) {
    const longEdge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, stripLength), edging)
    longEdge.position.set(stripX + side * stripWidth / 2, -0.07, stripZ)
    group.add(longEdge)
    const endEdge = new THREE.Mesh(new THREE.BoxGeometry(stripWidth, 0.09, 0.045), edging)
    endEdge.position.set(stripX, -0.07, stripZ + side * stripLength / 2)
    group.add(endEdge)
  }
  for (let i = 0; i < 10; i++) {
    const z = siteLayout.garageFrontZ + 0.42 + i * (stripLength - 0.84) / 9
    addHydrangea(group, stripX, z, 503 + i * 11)
  }

  const frontPlantsZ = siteLayout.houseFrontZ + frontWidth / 2
  for (let i = 0; i < 9; i++) addHydrangea(group, 0.35 + i * 1.08, frontPlantsZ, 601 + i * 11)
  for (let i = 0; i < 4; i++) addHydrangea(group, -frontWidth / 2, siteLayout.frontStripEndZ + 0.43 + i, 701 + i * 11)

  const shrubs: [number, number, number, number][] = [[10.15, 10.55, 431, 0.55], [10.45, -0.5, 433, 0.58]]
  for (const [x, z, seed, radius] of shrubs) addShrub(group, x, z, seed, radius)
  const grasses: [number, number, number][] = [[10.15, 9.45, 457], [10.45, -2.1, 461]]
  for (const [x, z, seed] of grasses) addGrassClump(group, x, z, seed)
}

export function addTree(group: THREE.Group, x: number, z: number, seed: number) {
  const random = randomSource(seed)
  const bark = new THREE.MeshStandardMaterial({ color: 0x665848, roughness: 1 })
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 3.4, 9), bark)
  trunk.position.set(x, 1.57, z)
  group.add(trunk)
  for (let i = 0; i < 10; i++) {
    const angle = i * 2.4 + random() * 0.4
    const start = new THREE.Vector3(x, 1.8 + random() * 1.2, z)
    const end = new THREE.Vector3(x + Math.cos(angle) * (0.7 + random() * 0.7), 3.7 + random() * 1.2, z + Math.sin(angle) * (0.7 + random() * 0.7))
    const direction = end.clone().sub(start)
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, direction.length(), 6), bark)
    branch.position.copy(start).add(end).multiplyScalar(0.5)
    branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    group.add(branch)
  }
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide })
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, -0.09)
  leafShape.quadraticCurveTo(0.07, -0.035, 0.04, 0.045)
  leafShape.lineTo(0, 0.1)
  leafShape.quadraticCurveTo(-0.09, 0.01, 0, -0.09)
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(leafShape, 4), material, 5000)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  const clusters = [
    [0, 4.25, 0], [0.65, 4.35, 0.5], [-0.7, 4.1, 0.55],
    [0.5, 4.65, -0.65], [-0.65, 4.6, -0.5], [0, 3.65, -0.65], [0.7, 3.7, -0.1],
  ]
  for (let i = 0; i < leaves.count; i++) {
    const cluster = clusters[Math.floor(random() * clusters.length)]
    const angle = random() * Math.PI * 2
    const height = random() * 2 - 1
    const radius = Math.cbrt(random())
    const spread = Math.sqrt(1 - height * height) * radius
    transform.position.set(x + cluster[0] + Math.cos(angle) * spread * 0.9, cluster[1] + height * radius * 0.9, z + cluster[2] + Math.sin(angle) * spread * 0.9)
    transform.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI)
    const size = 0.65 + random() * 0.8
    transform.scale.set(size, size, size)
    transform.updateMatrix()
    leaves.setMatrixAt(i, transform.matrix)
    color.setHSL(0.24 + random() * 0.06, 0.42 + random() * 0.18, 0.16 + random() * 0.15)
    leaves.setColorAt(i, color)
  }
  leaves.computeBoundingSphere()
  group.add(leaves)
}

export function createDaylightEnvironment(renderer: THREE.WebGLRenderer) {
  const { canvas, context } = canvas2d(1024, 512)
  const gradient = context.createLinearGradient(0, 0, 0, 512)
  gradient.addColorStop(0, '#779cba')
  gradient.addColorStop(0.35, '#c6d9e3')
  gradient.addColorStop(0.5, '#eef0e9')
  gradient.addColorStop(0.52, '#a9b39a')
  gradient.addColorStop(1, '#71805f')
  context.fillStyle = gradient
  context.fillRect(0, 0, 1024, 512)
  const random = randomSource(91)
  for (let i = 0; i < 35; i++) {
    const x = random() * 1024, y = 55 + random() * 160
    const radius = 25 + random() * 65
    const cloud = context.createRadialGradient(x, y, 0, x, y, radius)
    cloud.addColorStop(0, 'rgba(255,255,255,0.2)')
    cloud.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = cloud
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  const glow = context.createRadialGradient(700, 160, 4, 700, 160, 140)
  glow.addColorStop(0, 'rgba(255,250,231,0.95)')
  glow.addColorStop(0.25, 'rgba(255,250,231,0.35)')
  glow.addColorStop(1, 'rgba(255,250,231,0)')
  context.fillStyle = glow
  context.fillRect(540, 20, 320, 280)
  const source = new THREE.CanvasTexture(canvas)
  source.colorSpace = THREE.SRGBColorSpace
  source.mapping = THREE.EquirectangularReflectionMapping
  const generator = new THREE.PMREMGenerator(renderer)
  const environment = generator.fromEquirectangular(source)
  source.dispose()
  generator.dispose()
  return environment
}
