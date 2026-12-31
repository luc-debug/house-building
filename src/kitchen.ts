import * as THREE from 'three'

type KitchenMaterials = {
  front: THREE.MeshStandardMaterial
  carcass: THREE.MeshStandardMaterial
  stone: THREE.MeshStandardMaterial
  stoneSide: THREE.MeshStandardMaterial
  shadow: THREE.MeshStandardMaterial
  blackGlass: THREE.MeshPhysicalMaterial
  blackMetal: THREE.MeshStandardMaterial
  steel: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  light: THREE.MeshStandardMaterial
}

function box(group: THREE.Group, width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

function cylinder(group: THREE.Group, radius: number, height: number, x: number, y: number, z: number, material: THREE.Material, segments = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

function addKitchenFloor(group: THREE.Group, plan: boolean) {
  const floorMaterials = [0xb58a59, 0xc09664, 0xa97e50, 0xbd905e, 0xb38758].map((color) =>
    new THREE.MeshStandardMaterial({ color: plan ? 0xd7c4a5 : color, roughness: 0.78 }),
  )
  if (plan) {
    box(group, 5.78, 0.012, 11.23, 6.41, -0.005, 5.8, floorMaterials[0])
    return
  }
  const rowWidth = 0.2
  const lengths = [2.15, 1.65, 2.45]
  for (let row = 0; row < 29; row++) {
    const x = 3.51 + row * rowWidth
    let z = 0.18 - (row % 3) * 0.71
    let segment = 0
    while (z < 11.42) {
      const length = lengths[(row + segment) % lengths.length]
      const start = Math.max(0.18, z)
      const end = Math.min(11.42, z + length)
      if (end - start > 0.025) {
        box(group, rowWidth - 0.008, 0.018, end - start - 0.008, x + rowWidth / 2, -0.005, (start + end) / 2, floorMaterials[(row * 3 + segment) % floorMaterials.length])
      }
      z += length
      segment++
    }
  }
}

function addBaseRun(group: THREE.Group, length: number, materials: KitchenMaterials, peninsula = false) {
  const depth = peninsula ? 0.9 : 0.64
  box(group, length - 0.05, 0.11, depth - 0.1, 0, 0.075, -0.025, materials.shadow)
  box(group, length, 0.73, depth, 0, 0.49, 0, materials.carcass)

  const cabinetCount = Math.max(2, Math.round(length / (peninsula ? 0.75 : 0.58)))
  const cabinetWidth = length / cabinetCount
  for (let cabinet = 0; cabinet < cabinetCount; cabinet++) {
    const x = -length / 2 + cabinetWidth * (cabinet + 0.5)
    const fronts = peninsula
      ? [{ y: 0.305, height: 0.31 }, { y: 0.665, height: 0.395 }]
      : [{ y: 0.255, height: 0.22 }, { y: 0.51, height: 0.275 }, { y: 0.76, height: 0.205 }]
    for (const front of fronts) {
      box(group, cabinetWidth - 0.012, front.height, 0.022, x, front.y, depth / 2 + 0.012, materials.front)
    }
    box(group, cabinetWidth - 0.035, 0.014, 0.025, x, 0.854, depth / 2 + 0.005, materials.shadow)
  }
  box(group, length + 0.045, 0.042, depth + 0.075, 0, peninsula ? 0.895 : 0.893, 0.018, materials.stone)
  box(group, length + 0.045, 0.018, 0.025, 0, 0.878, depth / 2 + 0.05, materials.stoneSide)
}

function addUpperRun(group: THREE.Group, length: number, materials: KitchenMaterials) {
  box(group, length, 0.565, 0.36, 0, 1.775, -0.14, materials.carcass)
  box(group, length, 0.625, 0.36, 0, 2.39, -0.14, materials.carcass)
  const count = Math.max(2, Math.round(length / 0.55))
  const width = length / count
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + width * (i + 0.5)
    box(group, width - 0.012, 0.55, 0.022, x, 1.775, 0.051, materials.front)
    box(group, width - 0.012, 0.61, 0.022, x, 2.39, 0.051, materials.front)
  }
  box(group, length - 0.04, 0.018, 0.2, 0, 1.485, -0.04, materials.light)
  const light = new THREE.PointLight(0xffd19a, 2.4, 2.3, 2)
  light.position.set(0, 1.42, 0.24)
  group.add(light)
}

function addBacksplash(group: THREE.Group, length: number, materials: KitchenMaterials) {
  const panels = Math.max(2, Math.round(length / 0.8))
  const width = length / panels
  for (let i = 0; i < panels; i++) {
    const material = materials.stone.clone()
    material.color.offsetHSL(0, 0, i % 2 === 0 ? 0.018 : -0.012)
    box(group, width - 0.004, 0.565, 0.018, -length / 2 + width * (i + 0.5), 1.2, -0.327, material)
  }
}

function addSink(group: THREE.Group, materials: KitchenMaterials) {
  box(group, 0.75, 0.014, 0.49, 0, 0.922, 0.015, materials.blackMetal)
  box(group, 0.665, 0.016, 0.405, 0, 0.932, 0.015, materials.blackGlass)
  box(group, 0.54, 0.008, 0.285, 0, 0.941, 0.03, materials.shadow)
  const drain = cylinder(group, 0.035, 0.008, 0, 0.947, 0.03, materials.blackMetal)
  drain.scale.z = 0.75

  cylinder(group, 0.047, 0.025, 0, 0.94, -0.205, materials.blackMetal)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.94, -0.205),
    new THREE.Vector3(0, 1.22, -0.205),
    new THREE.Vector3(0.025, 1.36, -0.205),
    new THREE.Vector3(0.13, 1.405, -0.205),
    new THREE.Vector3(0.225, 1.355, -0.205),
    new THREE.Vector3(0.235, 1.225, -0.205),
  ])
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.022, 10, false), materials.blackMetal))
  cylinder(group, 0.013, 0.13, -0.065, 1.02, -0.205, materials.blackMetal, 12)
}

function addHob(group: THREE.Group, materials: KitchenMaterials) {
  box(group, 0.88, 0.014, 0.59, 0.05, 0.925, -0.02, materials.blackGlass)
  cylinder(group, 0.105, 0.017, 0.05, 0.94, -0.02, materials.blackMetal, 32)
  for (const radius of [0.04, 0.066, 0.09]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.003, 6, 28), materials.shadow)
    ring.rotation.x = Math.PI / 2
    ring.position.set(0.05, 0.951, -0.02)
    group.add(ring)
  }
  for (const x of [-0.255, 0.355]) {
    for (const z of [-0.155, 0.115]) {
      const zone = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.0025, 6, 32), materials.blackMetal)
      zone.rotation.x = Math.PI / 2
      zone.scale.set(1.2, 0.82, 1)
      zone.position.set(x, 0.937, z)
      group.add(zone)
    }
  }
  for (let i = 0; i < 4; i++) box(group, 0.009, 0.004, 0.009, 0.19 + i * 0.025, 0.937, 0.235, materials.steel)
}

function addTallOven(group: THREE.Group, materials: KitchenMaterials) {
  box(group, 0.625, 2.58, 0.64, 0, 1.41, 0, materials.carcass)
  box(group, 0.6, 0.47, 0.022, 0, 0.365, 0.332, materials.front)
  box(group, 0.6, 0.69, 0.022, 0, 1.625, 0.332, materials.front)
  box(group, 0.6, 0.7, 0.022, 0, 2.335, 0.332, materials.front)
  box(group, 0.58, 0.68, 0.035, 0, 0.955, 0.342, materials.blackMetal)
  box(group, 0.52, 0.46, 0.018, 0, 0.885, 0.366, materials.blackGlass)
  box(group, 0.47, 0.025, 0.045, 0, 1.17, 0.385, materials.steel)
  box(group, 0.18, 0.038, 0.012, 0, 1.245, 0.367, materials.blackGlass)
  for (const x of [-0.205, 0.205]) {
    const knob = cylinder(group, 0.026, 0.025, x, 1.245, 0.375, materials.steel, 20)
    knob.rotation.x = Math.PI / 2
  }
  box(group, 0.018, 2.58, 0.65, -0.316, 1.41, 0, materials.front)
}

function addDecor(group: THREE.Group, materials: KitchenMaterials) {
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.115, 0.065, 28), materials.wood)
  bowl.position.set(-1.05, 0.955, 0.03)
  group.add(bowl)
  const fruitColors = [0xc88b36, 0x9d4333, 0xa7a148, 0xd2a044, 0x8c3c2d]
  fruitColors.forEach((color, index) => {
    const angle = index * Math.PI * 2 / fruitColors.length
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.72 }))
    fruit.position.set(-1.05 + Math.cos(angle) * 0.09, 1.015 + (index % 2) * 0.025, 0.03 + Math.sin(angle) * 0.065)
    group.add(fruit)
  })
}

export function addKitchen(parent: THREE.Group, plan: boolean) {
  const group = new THREE.Group()
  group.name = 'Küche'
  parent.add(group)
  addKitchenFloor(group, plan)

  const materials: KitchenMaterials = {
    front: new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 0.36, metalness: 0.02 }),
    carcass: new THREE.MeshStandardMaterial({ color: 0xe4e3de, roughness: 0.62 }),
    stone: new THREE.MeshStandardMaterial({ color: 0xa99b87, roughness: 0.73 }),
    stoneSide: new THREE.MeshStandardMaterial({ color: 0x928574, roughness: 0.8 }),
    shadow: new THREE.MeshStandardMaterial({ color: 0x242524, roughness: 0.66 }),
    blackGlass: new THREE.MeshPhysicalMaterial({ color: 0x111313, roughness: 0.12, metalness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x191b1a, roughness: 0.28, metalness: 0.68 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xaeb1ae, roughness: 0.24, metalness: 0.88 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x936337, roughness: 0.75 }),
    light: new THREE.MeshStandardMaterial({ color: 0xffe3b1, emissive: 0xffc46b, emissiveIntensity: 3 }),
  }

  if (plan) {
    box(group, 0.64, 0.16, 1.65, 4.79, 0.1, 9.95, materials.stone)
    box(group, 3, 0.16, 0.96, 6.4, 0.1, 8.65, materials.stone)
    box(group, 0.64, 0.16, 0.625, 4.79, 0.1, 11.0875, materials.front)
    return
  }

  const wallRun = new THREE.Group()
  wallRun.position.set(4.79, 0, 9.95)
  wallRun.rotation.y = Math.PI / 2
  group.add(wallRun)
  addBaseRun(wallRun, 1.65, materials)

  const peninsula = new THREE.Group()
  peninsula.position.set(6.4, 0, 8.65)
  peninsula.rotation.y = Math.PI
  group.add(peninsula)
  addBaseRun(peninsula, 3, materials, true)

  const oven = new THREE.Group()
  oven.position.set(4.79, 0, 11.0875)
  oven.rotation.y = Math.PI / 2
  group.add(oven)

  addBacksplash(wallRun, 1.65, materials)
  addUpperRun(wallRun, 1.65, materials)
  addSink(wallRun, materials)
  addHob(peninsula, materials)
  addDecor(peninsula, materials)
  addTallOven(oven, materials)

  for (const [x, z] of [[6.1, 9.8], [7.9, 9.8], [6.1, 7.4], [7.9, 7.4]]) {
    const rim = cylinder(group, 0.065, 0.018, x, 2.715, z, materials.front)
    const light = cylinder(group, 0.042, 0.02, x, 2.703, z, materials.light)
    rim.rotation.y = 0
    light.rotation.y = 0
  }
}
