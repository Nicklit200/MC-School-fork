import { describe, expect, it } from 'vitest'
import { sportsCar, type CarPart } from './coachwork.js'

const modes = [
  { name: 'garage', studio: true, traffic: false, triangleLimit: 280_000 },
  { name: 'race', studio: false, traffic: false, triangleLimit: 55_000 },
  { name: 'traffic', studio: false, traffic: true, triangleLimit: 13_000 },
]

describe.each(modes)('$name car geometry', ({ studio, traffic, triangleLimit }) => {
  it.each([0, 1, 2])('has finite geometry for model %i within its budget', kind => {
    const car = sportsCar(kind, '#cb1029', true, true, true, studio, traffic)
    const wheels = new Set<CarPart>()
    let triangles = 0

    car.traverse(object => {
      if (!object.isMesh) return
      const { geometry } = object
      const position = geometry.getAttribute('position')
      const normal = geometry.getAttribute('normal')
      expect(position.array.every(Number.isFinite), object.name).toBe(true)
      expect(normal.array.every(Number.isFinite), object.name).toBe(true)
      triangles += (geometry.index?.count ?? position.count) / 3
      for (let part = object.parent; part && part !== car; part = part.parent) {
        if (part.name === 'Wheel') {
          wheels.add(part)
          break
        }
      }
    })

    expect(triangles).toBeGreaterThan(0)
    expect(triangles).toBeLessThan(triangleLimit)
    if (!traffic) {
      expect(wheels.size).toBe(4)
      car.userData.animate(2, 0, false)
      for (const wheel of wheels) expect(wheel.rotation.x).not.toBe(0)
    }
  })
})
