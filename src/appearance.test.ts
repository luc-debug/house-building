import * as THREE from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { loadSurfacePhotos } from './appearance'

afterEach(() => vi.restoreAllMocks())

it('replaces loaded textures and ignores callbacks after the scene is closed', () => {
  const pending: ((texture: THREE.Texture<HTMLImageElement>) => void)[] = []
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((_url, onLoad) => {
    if (!onLoad) throw new Error('Texture callback missing')
    pending.push(onLoad)
    return new THREE.Texture()
  })
  const surfaces = {
    roof: new THREE.CanvasTexture(),
    roofNormal: new THREE.CanvasTexture(),
    plaster: new THREE.CanvasTexture(),
    plasterNormal: new THREE.CanvasTexture(),
    paving: new THREE.CanvasTexture(),
    grass: new THREE.CanvasTexture(),
    dispose: () => {},
  }
  const render = vi.fn()
  const release = vi.spyOn(surfaces.roof, 'dispose')
  const cancel = loadSurfacePhotos(surfaces, render)
  const image = new THREE.Texture<HTMLImageElement>()
  const version = surfaces.roof.version
  pending[0](image)
  expect(surfaces.roof.version).toBeGreaterThan(version)
  expect(release).toHaveBeenCalledOnce()
  expect(render).toHaveBeenCalledOnce()

  pending[3](new THREE.Texture<HTMLImageElement>())
  expect(surfaces.paving.repeat.toArray()).toEqual([0.5, 0.865])

  const previous = surfaces.roofNormal.image
  cancel()
  pending[1](new THREE.Texture<HTMLImageElement>())
  expect(surfaces.roofNormal.image).toBe(previous)
  expect(render).toHaveBeenCalledTimes(2)
})
