import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { addKitchen } from './kitchen'
import { addLivingRoom } from './livingRoom'
import { newProject, pantry } from './model'
import { createWalkModel, doorSwing, doorways, moveWalker, obstaclesFromScene, settleWalker } from './walkthrough'
import type { Walker } from './walkthrough'

const at = (x: number, y: number, z: number): Walker => ({ x, y, z, yaw: 0, pitch: 0 })

describe('Rundgang', () => {
  const project = newProject()
  const { egHeight } = project.dimensions
  const model = createWalkModel(project)
  const home = new THREE.Group()
  addKitchen(home, false, egHeight - 0.035)
  addLivingRoom(home, false, egHeight - 0.035)
  const furnished = createWalkModel(project, obstaclesFromScene(home))

  it('betritt das Haus durch die Haustür, aber nicht durch Wände oder Fenster', () => {
    expect(moveWalker(model, at(-1.5, 0, 7.6), 3, 0).x).toBeGreaterThan(1)
    expect(moveWalker(model, at(-1.5, 0, 10), 3, 0).x).toBeLessThan(-0.4)
    expect(moveWalker(model, at(8.5, 0, 6), 3, 0).x).toBeLessThan(9.1)
  })

  it('führt über die Treppe ins Obergeschoss und wieder hinunter', () => {
    const upstairs = moveWalker(model, at(4.05, 0, 7.8), 0, -5)
    expect(upstairs.y).toBe(egHeight)
    expect(upstairs.z).toBeLessThan(3.25)
    const downstairs = moveWalker(model, upstairs, 0, 5)
    expect(downstairs.y).toBe(0)
    expect(downstairs.z).toBeGreaterThan(7.1)
  })

  it('lässt im Obergeschoss nicht ins Treppenauge fallen', () => {
    const walker = moveWalker(model, at(5.4, egHeight, 5.2), -3, 0)
    expect(walker.y).toBe(egHeight)
    expect(walker.x).toBeGreaterThan(4.7)
  })

  it('lässt unter dem oberen Lauf der Kragarmtreppe hindurchgehen, aber nicht unter die niedrigen Stufen', () => {
    const walker = moveWalker(model, at(4.05, 0, 3), 0, 3)
    expect(walker.y).toBe(0)
    expect(walker.z).toBeGreaterThan(4)
    expect(walker.z).toBeLessThan(4.5)
  })

  it('lässt Küchenmöbel nicht durchqueren', () => {
    expect(moveWalker(model, at(8.6, 0, 5), 0, -3).z).toBeCloseTo(2)
    expect(moveWalker(furnished, at(8.6, 0, 5), 0, -3).z).toBeGreaterThan(3.3)
  })

  it('hält im möblierten Wohn- und Essbereich die Wege frei', () => {
    // From the hall between dining and living area to the terrace window, and up the stairs beside the slats …
    expect(moveWalker(furnished, at(3.9, 0, 7.75), 5.5, 0).x).toBeGreaterThan(9)
    expect(moveWalker(furnished, at(4.05, 0, 7.8), 0, -5).y).toBe(egHeight)
    // … but not through the dining chairs or the sofa.
    expect(moveWalker(furnished, at(6.85, 0, 7.9), 0, -3).z).toBeGreaterThan(7.3)
    expect(moveWalker(furnished, at(8.8, 0, 7.9), 0, 3).z).toBeLessThan(8.25)
  })

  it('erreicht die Speisekammer nur durch die Tür in Schrankoptik', () => {
    const door = doorways(project).find((candidate) => Math.abs(candidate.hingeX - pantry.frontX) < 1e-6 && Math.abs(candidate.hingeZ - pantry.doorFrom) < 1e-6)
    if (!door) throw new Error('Keine Speisekammertür in der Schrankfront')
    expect(doorSwing(furnished, door, 6.95, 2.02)).toBeLessThan(0)
    expect(moveWalker(furnished, at(6.95, 0, 2.02), -2.6, 0).x).toBeLessThan(4.6)
    expect(moveWalker(furnished, at(6.95, 0, 1.25), -2.6, 0).x).toBeGreaterThan(pantry.frontX)
  })

  it('bleibt nach geänderten Geschosshöhen auf derselben Ebene', () => {
    const taller = newProject()
    taller.dimensions.egHeight = 3.2
    expect(settleWalker(createWalkModel(taller), at(5.5, egHeight, 6)).y).toBe(3.2)
  })

  it('öffnet Türen vom Gehenden weg, sofern das Türblatt dort Platz hat', () => {
    const doorAt = (x: number, z: number, elevation = 0) => {
      const door = doorways(project).find((candidate) => Math.abs(candidate.hingeX - x) < 1e-6 && Math.abs(candidate.hingeZ - z) < 1e-6 && candidate.elevation === elevation)
      if (!door) throw new Error(`Keine Tür bei ${x}/${z}`)
      return door
    }
    const front = doorAt(0, 7.05)
    expect(doorSwing(model, front, -1.5, 7.6)).toBeGreaterThan(0)
    expect(doorSwing(model, front, 1.5, 7.6)).toBeLessThan(0)
    const bedroom = doorAt(6.15, 4.6, egHeight)
    expect(doorSwing(model, bedroom, 5.5, 5.1)).toBeGreaterThan(0)
    expect(doorSwing(model, bedroom, 7, 5.1)).toBeLessThan(0)
    // The leaf would catch the floating treads while swinging towards the stairs, so it always opens into the room.
    expect(doorSwing(model, doorAt(3.38, 3.35), 2.5, 3.85)).toBeLessThan(0)
  })
})
