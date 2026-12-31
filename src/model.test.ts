import { describe, expect, it } from 'vitest'
import { formatMeasurement, measurementDistance, newProject, normalizeRal, parseProject, ralToHex, sectionDimensions, siteLayout, walls } from './model'

describe('Längenmessung', () => {
  it('berechnet horizontale und räumliche Abstände', () => {
    expect(measurementDistance({ x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 4 })).toBe(5)
    expect(measurementDistance({ x: 1, y: 2, z: 3 }, { x: 4, y: 6, z: 3 })).toBe(5)
  })

  it('formatiert Meter mit zwei Nachkommastellen', () => {
    expect(formatMeasurement(5)).toBe('5,00 m')
    expect(formatMeasurement(1.234)).toBe('1,23 m')
  })
})

describe('Projektdatei', () => {
  it('normalisiert RAL-Codes und liefert bekannte Vorschaufarben', () => {
    expect(normalizeRal('9010')).toBe('RAL 9010')
    expect(normalizeRal('RAL 7016')).toBe('RAL 7016')
    expect(ralToHex('9010')).toBe('#E9E7DF')
  })
  it('verwendet die Gebäudehöhen aus Schnitt A-A als Ausgangswerte', () => {
    expect(newProject().dimensions).toEqual(sectionDimensions)
  })

  it('aktualisiert unveränderte Altwerte und erhält individuelle Höhen', () => {
    const legacy = newProject()
    legacy.dimensions = { egHeight: 2.8, ogHeight: 2.8, garageHeight: 2.8, roofRise: 2.1, ridge: 'lengthwise' }
    expect(parseProject(JSON.stringify(legacy)).dimensions).toEqual(sectionDimensions)

    legacy.dimensions.roofRise = 2.2
    expect(parseProject(JSON.stringify(legacy)).dimensions).toEqual(legacy.dimensions)
  })

  it('erhält Farben, Höhen und Haustechnik beim Export und Import', () => {
    const project = newProject()
    project.colors.facade = '#123456'
    project.dimensions.ridge = 'crosswise'
    project.points.push({ id: 'p1', floor: 'og', kind: 'zuluft', label: 'Zuluft Kind', x: 7.5, z: 2, height: 2.4 })
    project.routes.push({ id: 'r1', floor: 'og', system: 'lueftung', label: 'Kanal', points: [{ x: 4, z: 5, height: 2.4 }, { x: 7.5, z: 2, height: 2.3 }] })
    expect(parseProject(JSON.stringify(project))).toEqual(project)
  })

  it('lehnt ungültiges JSON und unbekannte Projektversionen ab', () => {
    expect(() => parseProject('{')).toThrow('gültiges JSON')
    expect(() => parseProject(JSON.stringify({ ...newProject(), version: 2 }))).toThrow('unbekanntes Format')
  })

  it('lehnt fehlende oder ungültige Gebäudeparameter ab', () => {
    expect(() => parseProject(JSON.stringify({ ...newProject(), dimensions: { ...newProject().dimensions, roofRise: -1 } }))).toThrow('Gebäudeangaben')
    expect(() => parseProject(JSON.stringify({ ...newProject(), colors: { facade: 'rot', windows: '#123456' } }))).toThrow('Gebäudeangaben')
  })

  it('lehnt ungültige Punkte, doppelte IDs und unvollständige Leitungen ab', () => {
    const project = newProject()
    project.points.push({ id: 'p1', floor: 'eg', kind: 'schalter', label: 'Schalter', x: 1, z: 2, height: 1.05 })
    project.routes.push({ id: 'p1', floor: 'eg', system: 'elektro', label: 'Leitung', points: [{ x: 1, z: 2, height: 0 }, { x: 2, z: 3, height: 0 }] })
    expect(() => parseProject(JSON.stringify(project))).toThrow('Leitungsverlauf')
    project.routes[0].id = 'r1'
    project.routes[0].points.pop()
    expect(() => parseProject(JSON.stringify(project))).toThrow('Leitungsverlauf')
    project.points[0].height = -1
    expect(() => parseProject(JSON.stringify(project))).toThrow('Planungspunkt')
  })
})

describe('übertragenes Gebäudemodell', () => {
  it('übernimmt Garagenbreite und Abstand zur Nachbargrenze aus dem Schnitt', () => {
    const leftWall = walls.find((wall) => wall.floor === 'garage' && wall.from[0] === siteLayout.garageLeftX && wall.to[0] === siteLayout.garageLeftX)
    expect(leftWall).toBeDefined()
    expect(siteLayout.garageRightX - siteLayout.garageLeftX).toBe(6.25)
    expect(siteLayout.garageLeftX - siteLayout.neighbourBoundaryX).toBe(1.5)
  })

  it('übernimmt Brüstungs- und Fensterhöhen der Giebel aus dem Schnitt', () => {
    for (const [floor, bottom, height] of [['eg', 1.575, 1.01], ['og', 0.96, 1.01]] as const) {
      const gableWalls = walls.filter((wall) => wall.floor === floor && wall.from[0] === 0 && wall.to[0] === 9.49)
      expect(gableWalls).toHaveLength(2)
      for (const wall of gableWalls) {
        for (const opening of wall.openings ?? []) {
          expect(opening.bottom).toBe(bottom)
          expect(opening.height).toBe(height)
        }
      }
    }
  })

  it('setzt alle Fenster mit Brüstung auf 1,01 m inklusive Rahmen', () => {
    const raisedWindows = walls.flatMap((wall) => wall.openings ?? []).filter((opening) => opening.kind === 'window' && opening.bottom > 0)
    expect(raisedWindows.length).toBeGreaterThan(0)
    for (const opening of raisedWindows) expect(opening.height).toBe(1.01)
  })

  it('hat in beiden Geschossen die angegebene Hausbreite', () => {
    for (const floor of ['eg', 'og'] as const) {
      expect(walls.find((wall) => wall.floor === floor && wall.from[0] === 0 && wall.from[1] === 0 && wall.to[1] === 0)?.to[0]).toBe(9.49)
    }
  })

  it('enthält nur Öffnungen innerhalb ihrer Wand und ohne Überlappungen', () => {
    for (const wall of walls) {
      const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1])
      let end = 0
      for (const opening of [...(wall.openings ?? [])].sort((a, b) => a.at - b.at)) {
        expect(opening.at).toBeGreaterThanOrEqual(end - 0.00001)
        expect(opening.at + opening.width).toBeLessThanOrEqual(length + 0.00001)
        expect(opening.width).toBeGreaterThan(0)
        end = opening.at + opening.width
      }
    }
  })
})
