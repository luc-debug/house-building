export type Floor = 'eg' | 'og'
export type System = 'elektro' | 'lueftung'
export type PointKind = 'steckdose' | 'schalter' | 'leuchte' | 'zuluft' | 'abluft'
export type Point3 = { x: number; z: number; height: number }
export type MeasurementPoint = { x: number; y: number; z: number }
export type InstallationPoint = Point3 & { id: string; floor: Floor; kind: PointKind; label: string }
export type Route = { id: string; floor: Floor; system: System; label: string; points: Point3[] }
export type Project = {
  version: 1
  colors: { facade: string; windows: string; facadeRal: string; windowsRal: string }
  dimensions: { egHeight: number; ogHeight: number; garageHeight: number; roofRise: number; ridge: 'lengthwise' | 'crosswise' }
  points: InstallationPoint[]
  routes: Route[]
}

export const sectionDimensions: Project['dimensions'] = {
  egHeight: 2.76,
  ogHeight: 2.76,
  garageHeight: 2.5,
  roofRise: 2.49,
  ridge: 'lengthwise',
}

export const floorNames: Record<Floor, string> = { eg: 'Erdgeschoss', og: 'Obergeschoss' }
export const kindNames: Record<PointKind, string> = {
  steckdose: 'Steckdose', schalter: 'Schalter', leuchte: 'Leuchte', zuluft: 'Zuluft', abluft: 'Abluft',
}
export const kindSystems: Record<PointKind, System> = {
  steckdose: 'elektro', schalter: 'elektro', leuchte: 'elektro', zuluft: 'lueftung', abluft: 'lueftung',
}
export const defaultHeights: Record<PointKind, number> = {
  steckdose: 0.3, schalter: 1.05, leuchte: 2.4, zuluft: 2.4, abluft: 2.4,
}

export function newProject(): Project {
  return {
    version: 1,
    colors: { facade: '#e9e7df', windows: '#383e42', facadeRal: 'RAL 9010', windowsRal: 'RAL 7016' },
    dimensions: { ...sectionDimensions },
    points: [], routes: [],
  }
}

export type Opening = {
  at: number; width: number; bottom: number; height: number; kind: 'window' | 'door' | 'garage'
  // Door leaf in the look of a cabinet front, hung this far from the wall centre line towards (dirZ, −dirX).
  cabinetFront?: number
}
export type Wall = { floor: Floor | 'garage'; from: [number, number]; to: [number, number]; thickness: number; exterior?: boolean; openings?: Opening[] }
const win = (at: number, width: number, bottom: number, height: number): Opening => ({ at, width, bottom, height, kind: 'window' })
const door = (at: number, width = 1): Opening => ({ at, width, bottom: 0, height: 2.13, kind: 'door' })

// Coordinates in metres: x increases to the right, z downwards on the supplied plans.
// Envelope and opening dimensions follow the floor plans and section A-A; interior locations are approximate.
export const siteLayout = {
  neighbourBoundaryX: -7.75,
  garageLeftX: -6.25,
  garageRightX: 0,
  garageFrontZ: 5.88,
  streetZ: 15.5,
  flowerStripWidth: 0.8,
  houseFrontZ: 11.615,
  frontStripEndZ: 8.12,
  frontFlowerStripWidth: 0.5,
} as const

// Straight cantilevered flight: open oak treads are anchored in the face of the inner wall (x = 3.50).
// The first tread is at the south end, the top tread reaches the OG floor.
export const stair = { centerX: 4.025, width: 1.05, firstTreadZ: 6.95, treadDepth: 0.235, treadThickness: 0.08, steps: 16 } as const
export const stairOpening: [number, number][] = [[3.52, 3.25], [4.85, 3.25], [4.85, 7.05], [3.52, 7.05]]
export const siteTrees: { x: number; z: number; seed: number }[] = [{ x: 16, z: -3, seed: 117 }, { x: 19, z: 9, seed: 231 }, { x: -15, z: -13, seed: 349 }]

// Kitchen planning: tall cabinets stand in front of the pantry wall, flush with the end of the pantry's south wall.
// The pantry is entered through one of them – a door leaf that looks like a cabinet front.
export const pantry = { wallX: 5.18, frontX: 5.9, doorFrom: 1.64, doorTo: 2.3925 } as const

// The entrance opening holds a door leaf and a fixed glazed side panel.
export const frontDoorLeafWidth = 1.07
export function isFrontDoor(wall: Wall, opening: Opening): boolean {
  return opening.kind === 'door' && wall.exterior === true && wall.floor === 'eg' && Math.abs(opening.at - 7.05) < 0.01
}

export const walls: Wall[] = [
  { floor: 'eg', from: [0, 0], to: [9.49, 0], thickness: 0.365, exterior: true, openings: [win(0.99, 2.135, 1.575, 1.01)] },
  // The kitchen window is floor-length; its head lines up with the terrace window.
  { floor: 'eg', from: [9.49, 0], to: [9.49, 11.615], thickness: 0.365, exterior: true, openings: [win(1.115, 1.01, 0, 2.22), win(4.35, 3.89, 0, 2.22)] },
  { floor: 'eg', from: [0, 11.615], to: [9.49, 11.615], thickness: 0.365, exterior: true, openings: [win(2.04, 1.135, 1.575, 1.01), win(5.615, 2.26, 1.575, 1.01)] },
  { floor: 'eg', from: [0, 0], to: [0, 11.615], thickness: 0.365, exterior: true, openings: [door(7.05, 1.62)] },
  { floor: 'eg', from: [3.38, 0], to: [3.38, 7], thickness: 0.24, openings: [door(3.35, 1)] },
  { floor: 'eg', from: [0, 3.9], to: [3.38, 3.9], thickness: 0.115 },
  { floor: 'eg', from: [0, 7], to: [3.38, 7], thickness: 0.115, openings: [door(1.25, 0.9)] },
  { floor: 'eg', from: [3.38, 2.45], to: [5.9, 2.45], thickness: 0.115 },
  {
    floor: 'eg', from: [pantry.wallX, 0], to: [pantry.wallX, 2.45], thickness: 0.115,
    openings: [{ at: pantry.doorFrom, width: pantry.doorTo - pantry.doorFrom, bottom: 0, height: 2.7, kind: 'door', cabinetFront: pantry.frontX - pantry.wallX }],
  },
  { floor: 'eg', from: [0, 8.65], to: [4.35, 8.65], thickness: 0.115, openings: [door(0.75, 0.9), door(3.05, 0.9)] },
  { floor: 'eg', from: [1.75, 8.65], to: [1.75, 11.615], thickness: 0.115 },
  { floor: 'eg', from: [4.35, 8.3], to: [4.35, 11.615], thickness: 0.24 },

  { floor: 'og', from: [0, 0], to: [9.49, 0], thickness: 0.365, exterior: true, openings: [win(0.99, 2.135, 0.96, 1.01), win(6.365, 2.135, 0.96, 1.01)] },
  { floor: 'og', from: [9.49, 0], to: [9.49, 11.615], thickness: 0.365, exterior: true, openings: [win(1.115, 1.01, 0, 2.1), win(5.5, 1.635, 0, 2.1), win(9.5, 1.01, 0, 2.1)] },
  { floor: 'og', from: [0, 11.615], to: [9.49, 11.615], thickness: 0.365, exterior: true, openings: [win(0.915, 2.26, 0.96, 1.01), win(5.615, 2.26, 0.96, 1.01)] },
  { floor: 'og', from: [0, 0], to: [0, 11.615], thickness: 0.365, exterior: true, openings: [win(1.3, 1.885, 1.09, 1.01), win(9.865, 1.01, 1.09, 1.01)] },
  { floor: 'og', from: [3.38, 1.9], to: [3.38, 11.615], thickness: 0.24, openings: [door(5.2, 0.9)] },
  { floor: 'og', from: [0, 4.15], to: [3.38, 4.15], thickness: 0.115, openings: [door(2.48, 0.88)] },
  { floor: 'og', from: [0, 6.9], to: [3.38, 6.9], thickness: 0.115 },
  { floor: 'og', from: [6.15, 1.9], to: [6.15, 8.45], thickness: 0.115, openings: [door(0, 0.95), door(2.7, 0.95)] },
  { floor: 'og', from: [6.15, 4.55], to: [9.49, 4.55], thickness: 0.115 },
  { floor: 'og', from: [6.15, 8.45], to: [9.49, 8.45], thickness: 0.115 },
  { floor: 'og', from: [3.38, 8.45], to: [6.15, 8.45], thickness: 0.115, openings: [door(1.25, 0.95)] },
  { floor: 'og', from: [4.75, 0], to: [4.75, 1.9], thickness: 0.115 },
  { floor: 'og', from: [3.38, 1.9], to: [6.15, 1.9], thickness: 0.115, openings: [door(0.25, 0.9), door(1.65, 0.9)] },

  { floor: 'garage', from: [siteLayout.garageLeftX, 0.15], to: [siteLayout.garageRightX, -4.92], thickness: 0.24, exterior: true },
  { floor: 'garage', from: [siteLayout.garageRightX, -4.92], to: [siteLayout.garageRightX, 0], thickness: 0.24, exterior: true, openings: [door(3, 0.99)] },
  { floor: 'garage', from: [siteLayout.garageLeftX, 0.15], to: [siteLayout.garageLeftX, siteLayout.garageFrontZ], thickness: 0.24, exterior: true },
  { floor: 'garage', from: [siteLayout.garageLeftX, siteLayout.garageFrontZ], to: [siteLayout.garageRightX, siteLayout.garageFrontZ], thickness: 0.24, exterior: true, openings: [{ at: 0.625, width: 5, bottom: 0, height: 2.25, kind: 'garage' }] },
]

const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const finite = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 120
const point3 = (p: unknown): p is Record<string, unknown> & Point3 => object(p) && finite(p.x, -100, 100) && finite(p.z, -100, 100) && finite(p.height, 0, 20)
const floor = (value: unknown): value is Floor => value === 'eg' || value === 'og'
const system = (value: unknown): value is System => value === 'elektro' || value === 'lueftung'
const pointKind = (value: unknown): value is PointKind => typeof value === 'string' && Object.hasOwn(kindNames, value)
const color = (value: unknown): value is string => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
const ral = (value: unknown): value is string => value === undefined || (typeof value === 'string' && (value === '' || /^RAL\s*\d{4}$/i.test(value.trim())))

const ralColors: Record<string, string> = {
  'RAL 1000': '#BEBD7F', 'RAL 1001': '#C2B078', 'RAL 1013': '#EAE6CA', 'RAL 1015': '#E6D2B5',
  'RAL 3009': '#6D3F40', 'RAL 6005': '#114232', 'RAL 6009': '#27352A', 'RAL 6024': '#05785F',
  'RAL 7001': '#8F9999', 'RAL 7016': '#383E42', 'RAL 7021': '#2F3234', 'RAL 7024': '#45494E',
  'RAL 7035': '#D7D7D7', 'RAL 7032': '#B5B0A1', 'RAL 7040': '#9DA3A1', 'RAL 7047': '#CFD0CF',
  'RAL 8001': '#9D5B35', 'RAL 8017': '#2F1D1A', 'RAL 9005': '#0E0E10', 'RAL 9006': '#A5A5A5',
  'RAL 9007': '#858687', 'RAL 9010': '#E9E7DF', 'RAL 9016': '#F1F1F1',
}

export function normalizeRal(value: string): string {
  const compact = value.trim().toUpperCase().replace(/^RAL\s*/, '')
  return /^\d{4}$/.test(compact) ? `RAL ${compact}` : ''
}

export function ralToHex(value: string): string | null {
  return ralColors[normalizeRal(value)] ?? null
}

export function parseProject(raw: string): Project {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new Error('Die Datei enthält kein gültiges JSON.') }
  if (!object(value) || value.version !== 1 || !object(value.colors) || !object(value.dimensions) ||
      !color(value.colors.facade) || !color(value.colors.windows) ||
      !ral(value.colors.facadeRal) || !ral(value.colors.windowsRal) ||
      !finite(value.dimensions.egHeight, 2.2, 5) || !finite(value.dimensions.ogHeight, 2.2, 5) ||
      !finite(value.dimensions.garageHeight, 2, 5) || !finite(value.dimensions.roofRise, 0.2, 5) ||
      (value.dimensions.ridge !== 'lengthwise' && value.dimensions.ridge !== 'crosswise') ||
      !Array.isArray(value.points) || !Array.isArray(value.routes) || value.points.length > 5000 || value.routes.length > 5000) {
    throw new Error('Die Projektdatei hat ein unbekanntes Format oder ungültige Gebäudeangaben.')
  }
  const points: InstallationPoint[] = []
  const routes: Route[] = []
  const ids = new Set<string>()
  for (const p of value.points) {
    if (!object(p) || !point3(p) || !text(p.id) || ids.has(p.id) || !floor(p.floor) || !pointKind(p.kind) || !text(p.label)) {
      throw new Error('Die Projektdatei enthält einen ungültigen Planungspunkt.')
    }
    ids.add(p.id)
    points.push({ id: p.id, floor: p.floor, kind: p.kind, label: p.label, x: p.x, z: p.z, height: p.height })
  }
  for (const r of value.routes) {
    if (!object(r) || !text(r.id) || ids.has(r.id) || !floor(r.floor) || !system(r.system) || !text(r.label) ||
        !Array.isArray(r.points) || r.points.length < 2 || r.points.length > 1000 || !r.points.every(point3)) {
      throw new Error('Die Projektdatei enthält einen ungültigen Leitungsverlauf.')
    }
    ids.add(r.id)
    routes.push({ id: r.id, floor: r.floor, system: r.system, label: r.label, points: r.points.map((p: Point3) => ({ x: p.x, z: p.z, height: p.height })) })
  }
  const dimensions: Project['dimensions'] = {
    egHeight: value.dimensions.egHeight,
    ogHeight: value.dimensions.ogHeight,
    garageHeight: value.dimensions.garageHeight,
    roofRise: value.dimensions.roofRise,
    ridge: value.dimensions.ridge,
  }
  const usesLegacyDefaults = dimensions.egHeight === 2.8 && dimensions.ogHeight === 2.8 &&
    dimensions.garageHeight === 2.8 && dimensions.roofRise === 2.1 && dimensions.ridge === 'lengthwise'
  return {
    version: 1,
    colors: {
      facade: value.colors.facade,
      windows: value.colors.windows,
      facadeRal: typeof value.colors.facadeRal === 'string' ? normalizeRal(value.colors.facadeRal) : '',
      windowsRal: typeof value.colors.windowsRal === 'string' ? normalizeRal(value.colors.windowsRal) : '',
    },
    dimensions: usesLegacyDefaults ? { ...sectionDimensions } : dimensions,
    points, routes,
  }
}

export function floorElevation(project: Project, floor: Floor): number {
  return floor === 'eg' ? 0 : project.dimensions.egHeight
}

export function measurementDistance(start: MeasurementPoint, end: MeasurementPoint): number {
  return Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z)
}

export function formatMeasurement(distance: number): string {
  return `${distance.toFixed(2).replace('.', ',')} m`
}
