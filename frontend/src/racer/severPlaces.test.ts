import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { fresh } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { FOES } from '../../sever/data.js'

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

const build = (zone: number, o: object = {}, arrive = true) => {
  const s = Object.assign(fresh(), { zone }, o), world = createWorld(new Group(), s, arrive)
  return { s, world, P: world.place }
}

describe.each([[4, 'farm'], [5, 'town'], [6, 'hospital']])('Sever big places: %i %s', (zone) => {
  it('starts free, in the open and away from everybody who could see the hero', () => {
    const { s, world, P } = build(zone)
    expect([s.x, s.z]).toEqual(world.start)
    expect(world.blocked(s.x, s.z, 0.3, 'hero', 0)).toBe(false)
    expect(P.roomAt(s.x, s.z, 0)).toBeNull()
    for (const f of world.spawns) {
      expect(FOES[f.kind], f.kind).toBeTruthy()
      if (!f.l && !P.roomAt(f.x, f.z, 0)) expect(Math.hypot(f.x - s.x, f.z - s.z), f.id).toBeGreaterThan(8)
    }
  })

  it('keeps most doors open, some behind boards and few behind a grille', () => {
    const { P } = build(zone), share = (lock?: string) => P.doors.filter((d: any) => (d.lock || undefined) === lock).length / P.doors.length
    expect(share()).toBeGreaterThan(0.5)
    expect(share()).toBeLessThan(0.75)
    expect(share('bar')).toBeGreaterThan(0.2)
    expect(share('saw')).toBeGreaterThan(0)
    expect(share('saw')).toBeLessThan(0.13)
  })

  it('never lets two things share a memory', () => {
    const { world, P } = build(zone)
    for (const list of [P.finds, P.doors, world.spawns]) {
      const ids = list.map((o: any) => o.id)
      expect(new Set(ids).size).toBe(ids.length)
      expect(ids.every(Boolean)).toBe(true)
    }
  })

  it('lets the hero reach every shelf and the zombies every corner once the doors are open', () => {
    const { world, P } = build(zone), W = P.W
    for (const d of P.doors) if (!d.free) W.openDoor(d, 1, true)
    world.changed()
    const job = world.chase({ x: P.start[0], z: P.start[1], l: 0 }, 700)
    expect(job.work(60000)).toBe(true)
    const free = (x: number, z: number, l: number) => job.maps[l]?.cost({ x, z }) < 1e8 && !world.blocked(x, z, 0.24, 'foe', l)
    const near = (f: any) => {
      for (let i = -f.hw - 0.9; i <= f.hw + 0.9; i += 0.15) for (let j = -f.hd - 0.9; j <= f.hd + 0.9; j += 0.15) {
        const R = P.roomAt(f.x + i, f.z + j, f.l)
        if (Math.hypot(Math.max(0, Math.abs(i) - f.hw), Math.max(0, Math.abs(j) - f.hd)) < 0.85 && (R === f.R || (!f.R && R?.bare)) && free(f.x + i, f.z + j, f.l)) return true
      }
      return false
    }
    expect(P.finds.filter((f: any) => !near(f)).map((f: any) => `${f.name} ${f.R?.name}`)).toEqual([])
    // The game moves whoever stands inside a table to the nearest free spot of the same room.
    const stands = ({ x, z, l = 0 }: any) => { for (let r = 0; r < 1.3; r += 0.2) for (let a = 0; a < 6.2; a += 0.5) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (free(X, Z, l) && P.roomAt(X, Z, l) === P.roomAt(x, z, l)) return true } return false }
    expect(world.spawns.filter((f: any) => !stands(f)).map((f: any) => f.id)).toEqual([])
    for (const f of P.stairs) for (const l of [f.a, f.b]) { const [end] = world.ends(f, l); expect(free(end.x, end.z, l), `stairs ${l}`).toBe(true) }
  }, 60000)

  it('shows a storey when the hero comes to it', () => {
    const { s, world, P } = build(zone)
    for (const f of P.stairs) for (const l of [f.a, f.b]) {
      const [end] = world.ends(f, l), R = P.roomAt(end.x, end.z, l)
      Object.assign(s, { x: end.x, z: end.z, l })
      P.update(1, 0.05, [s])
      if (R) expect(R.open, R.name).toBe(true)
    }
  })

  it('does not lock in a save from before the locks, and leaves the hero in a room he has opened', () => {
    const { P } = build(zone), R = P.W.rooms.find((r: any) => r.sealed && !r.l), [x, z] = [(R.r[0] + R.r[2]) / 2, (R.r[1] + R.r[3]) / 2]
    const old = build(zone, { x, z }, false)
    expect([old.s.x, old.s.z]).toEqual(old.world.start)
    const open = P.W.rooms.find((r: any) => !r.sealed && !r.l && !r.bare), [a, b] = [(open.r[0] + open.r[2]) / 2, (open.r[1] + open.r[3]) / 2]
    const now = build(zone, { x: a, z: b }, false)
    expect([now.s.x, now.s.z]).toEqual([a, b])
    expect(now.P.roomAt(a, b, 0).open).toBe(true)
  })
})
