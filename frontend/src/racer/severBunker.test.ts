import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { SPOTS, GUARDS, MINES } from '../../sever/bunker.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// There is no picture in these tests: a canvas that accepts everything is enough to build the places.
// The game paints some of its textures while it loads, so this has to be there first.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const build = (o: object = {}, arrive = true) => {
  const s = Object.assign(fresh(), { zone: 7 }, o), world = createWorld(new Group(), s, arrive)
  return { s, world, P: world.place, W: world.place.W }
}
const everything = () => { const all = build(); for (const d of all.P.doors) if (!d.free) all.W.openDoor(d, 1, true); all.world.changed(); return all }

describe('Sever bunker: the place', () => {
  it('starts free, in the open and away from everybody who could see the hero', () => {
    const { s, world, P, W } = build()
    console.log('parts', W.parts, 'faces', P.faces, 'rooms', W.rooms.length, 'doors', P.doors.length, 'finds', P.finds.length, 'spawns', world.spawns.length)
    expect([s.x, s.z]).toEqual(world.start)
    expect(world.blocked(s.x, s.z, 0.3, 'hero', 0)).toBe(false)
    for (const f of world.spawns) {
      expect(FOES[f.kind], f.kind).toBeTruthy()
      if (!f.l && !P.roomAt(f.x, f.z, 0)) expect(Math.hypot(f.x - s.x, f.z - s.z), f.id).toBeGreaterThan(8)
    }
  })

  it('lets the hero reach every shelf and the zombies every corner once the doors are open', () => {
    const { world, P } = everything()
    const job = world.chase({ x: P.start[0], z: P.start[1], l: 0 }, 900)
    expect(job.work(60000)).toBe(true)
    const free = (x: number, z: number, l: number) => job.maps[l]?.cost({ x, z }) < 1e8 && !world.blocked(x, z, 0.24, 'foe', l)
    const near = (f: any) => {
      for (let i = -f.hw - 0.9; i <= f.hw + 0.9; i += 0.15) for (let j = -f.hd - 0.9; j <= f.hd + 0.9; j += 0.15) {
        const R = P.roomAt(f.x + i, f.z + j, f.l)
        if (Math.hypot(Math.max(0, Math.abs(i) - f.hw), Math.max(0, Math.abs(j) - f.hd)) < 0.85 && (R === f.R || (!f.R && R?.bare)) && free(f.x + i, f.z + j, f.l)) return true
      }
      return false
    }
    expect(P.finds.filter((f: any) => !near(f)).map((f: any) => `${f.name} ${f.R?.name} ${f.l}`)).toEqual([])
    const stands = ({ x, z, l = 0 }: any) => { for (let r = 0; r < 1.3; r += 0.2) for (let a = 0; a < 6.2; a += 0.5) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (free(X, Z, l) && P.roomAt(X, Z, l) === P.roomAt(x, z, l)) return true } return false }
    expect(world.spawns.filter((f: any) => !stands(f)).map((f: any) => f.id)).toEqual([])
    for (const f of P.stairs) for (const l of [f.a, f.b]) { const [end] = world.ends(f, l); expect(free(end.x, end.z, l), `stairs ${l}`).toBe(true) }
    // Every room has a corner somebody can stand in.
    for (const R of P.W.rooms) { let ok = false; for (let x = R.r[0] + 0.4; x < R.r[2] && !ok; x += 0.4) for (let z = R.r[1] + 0.4; z < R.r[3] && !ok; z += 0.4) ok = free(x, z, R.l); expect(ok, `${R.name} ${R.l}`).toBe(true) }
    // And everything he has to find.
    for (const [k, p] of Object.entries(SPOTS) as [string, any][]) expect(stands(p), k).toBe(true)
    for (const p of GUARDS) expect(stands(p)).toBe(true)
    for (const [x, z] of MINES) expect(free(x, z, 0), `mine ${x} ${z}`).toBe(true)
  }, 60000)

  it('never lets two things share a memory', () => {
    const { world, P } = build()
    for (const list of [P.finds, P.doors, world.spawns]) { const ids = list.map((o: any) => o.id); expect(new Set(ids).size).toBe(ids.length); expect(ids.every(Boolean)).toBe(true) }
  })
})
