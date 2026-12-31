import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ways } from '../../sever/ways.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

type Wall = [x: number, z: number, halfWidth: number, halfDepth: number]
type Point = { x: number; z: number }

const touching = (walls: Wall[]) => (x: number, z: number, r: number) =>
  walls.some(([wx, wz, hw, hd]) => Math.abs(wx - x) < hw + r && Math.abs(wz - z) < hd + r)

// Follows the way in small steps and checks that the hero (radius 0.27) never touches a wall.
function walk(from: Point, way: Point[], blocked: ReturnType<typeof touching>) {
  let at = from
  for (const next of way) {
    const n = Math.ceil(Math.hypot(next.x - at.x, next.z - at.z) / 0.05)
    for (let i = 1; i <= n; i++) {
      if (blocked(at.x + ((next.x - at.x) * i) / n, at.z + ((next.z - at.z) * i) / n, 0.25)) return null
    }
    at = next
  }
  return at
}

describe('Sever ways for a crowd', () => {
  it('leads everybody through the door to the same goal, a little at a time', () => {
    // A wall with a door at x = 5, and a closed box in the corner.
    const blocked = touching([[-3.75, 0, 8.25, 0.1], [8.75, 0, 3.25, 0.1], [-9, -8, 2, 0.1], [-9, -10, 2, 0.1], [-7, -9, 0.1, 1.1], [-11, -9, 0.1, 1.1]])
    const map = ways(12, blocked).flow(0), work = map.spread([{ x: 0, z: 6, c: 0 }], 60, 'foe')
    let stops = 0
    while (!work.next().done) stops++
    expect(stops).toBeGreaterThan(10)
    expect(map.cost({ x: 0, z: -6 })).toBeGreaterThan(15)
    expect(map.cost({ x: -9, z: -9 })).toBe(Infinity)
    let at: Point = { x: 0, z: -6 }
    for (let i = 0; i < 400 && Math.hypot(at.x, at.z - 6) > 0.8; i++) {
      const next = map.step(at)
      const l = Math.hypot(next.x - at.x, next.z - at.z)
      const q = { x: at.x + ((next.x - at.x) / l) * Math.min(l, 0.1), z: at.z + ((next.z - at.z) / l) * Math.min(l, 0.1) }
      expect(blocked(q.x, q.z, 0.2)).toBe(false)
      at = q
    }
    expect(Math.hypot(at.x, at.z - 6)).toBeLessThan(0.9)
  })
})

describe('Sever ways through houses', () => {
  it.each([0, 0.07, 0.13, 0.21, 0.28, 0.36, 0.43])('passes a one-unit door wherever it stands (%s)', (shift) => {
    // A wall across the whole field with a door around x = 1 + shift.
    const door = 1 + shift
    const blocked = touching([
      [(door - 0.5 - 12) / 2, 0, (door - 0.5 + 12) / 2, 0.1],
      [(door + 0.5 + 12) / 2, 0, (12 - door - 0.5) / 2, 0.1],
    ])
    const from = { x: -6, z: 5 }
    const to = { x: -5.75, z: -5.25 }
    const end = walk(from, ways(12, blocked).path(from, to), blocked)
    expect(end).not.toBeNull()
    expect(Math.hypot(end!.x - to.x, end!.z - to.z)).toBeLessThan(0.4)
  })

  it('walks straight where nothing is in the way', () => {
    const blocked = touching([])
    expect(ways(12, blocked).path({ x: -5, z: -5 }, { x: 4.75, z: 2.25 })).toHaveLength(1)
  })

  it('comes as close as possible to a closed room and does not enter it', () => {
    const blocked = touching([[0, -2, 2, 0.1], [0, 2, 2, 0.1], [-2, 0, 0.1, 2], [2, 0, 0.1, 2]])
    const from = { x: -8, z: 0 }
    const end = walk(from, ways(12, blocked).path(from, { x: 0.25, z: 0.25 }), blocked)
    expect(end).not.toBeNull()
    expect(Math.max(Math.abs(end!.x), Math.abs(end!.z))).toBeGreaterThan(2)
  })

  it('notices a change after it was told to look again', () => {
    const walls: Wall[] = [[0, 0, 12, 0.1]]
    const route = ways(12, touching(walls))
    const to = { x: 0.25, z: -4.75 }
    expect(route.path({ x: 0, z: 5 }, to).at(-1).z).toBeGreaterThan(0)
    walls[0] = [-7, 0, 5, 0.1]
    route.forget()
    expect(route.path({ x: 0, z: 5 }, to).at(-1).z).toBeCloseTo(-4.75)
  })
})
