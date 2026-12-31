// A building site in the yard: the walls of new rooms, frames, scaffolding and heaps. On every one of the 35 levels he can get to
// everything he had before, to the trestle where he takes a hand in it, to all beds and out of both gates.
import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import { Group, Scene } from 'three'
// @ts-ignore: plain JS game module
import { createWorld } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import * as inv from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import * as E from '../../sever/estate.js'
// @ts-ignore: plain JS game module
import { GATES, WINGS } from '../../sever/plot.js'
// @ts-ignore: plain JS game module
import { FOLK } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import * as site from '../../sever/site.js'
// @ts-ignore: plain JS game module
import { createScaffold, frameOf, phases, stateAt } from '../../sever/scaffold.js'
// @ts-ignore: plain JS game module
import { U } from '../../sever/batch.js'

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})
// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const ALL = Object.keys(FOLK), TOP = Object.fromEntries(E.IDS.map((id: string) => [id, E.topOf(id)])), HOME = { x: 4.6, z: 4.4 }
const LEVELS: [string, number][] = E.IDS.flatMap((id: string) => Array.from({ length: E.topOf(id) }, (_, i) => [id, i + 1]))
// The yard with a site in it that is p done. levels: how far everything else is.
function yard(id: string, to: number, p: number, levels: object) {
  const s = Object.assign(inv.fresh(), { zone: 0, x: HOME.x, z: HOME.z, folk: Object.fromEntries(ALL.map((k) => [k, { x: 0, z: 9, t: 0 }])), town: { at: 1 }, estate: { ...E.START, workshop: 1, ...levels, [id]: to - 1 } }) as any
  const all = site.secsOf(id, to)
  s.site = { id, to, t: all * p, all, hand: 0, at: s.time }
  E.sync(s)
  const scene = new Scene(), w = createWorld(new Group(), s, true) as any
  const sc = createScaffold({ s, scene, play() {}, burst() {}, puff() {}, near: () => 0, cost: (i: string, l: number) => E.PARTS[i].levels[l - 1].cost, get world() { return w } }) as any
  sc.enter()
  // Whoever lives here is no hindrance, see life.js.
  for (const o of w.objects) if (o.rig) o.r = 0
  return { s, w, sc, scene }
}
const before = (w: any, o: any) => { const q = o.desk || o, hw = q.hw ?? q.r ?? 0.3, hd = q.hd ?? q.r ?? 0.3; for (let d = 0.3; d < 1.1; d += 0.15) for (let a = 0; a < 6.28; a += 0.26) { const at = { x: q.x + Math.cos(a) * (hw + d), z: q.z + Math.sin(a) * (hd + d) }; if (!w.blocked(at.x, at.z, 0.26, 'hero') && w.joined(HOME, at, 'hero')) return at } return null }
const USED = ['bench', 'gunbench', 'saw', 'furnace', 'smithy', 'smeltery', 'sawmill', 'barn', 'garage', 'carbay', 'pot', 'coop', 'siren', 'radio', 'mine', 'chest', 'smallbox', 'box', 'wardrobe', 'cabinet', 'stove', 'sofa', 'board', 'well', 'fire', 'truck', 'field', 'site']

describe.each([['while nearly everything else is still to come', {}], ['while everything else stands', TOP]] as [string, object][])('Sever scaffold: the ways %s', (_, levels) => {
  it.each(LEVELS)('%s, level %i', (id, to) => {
    const { s, w, sc } = yard(id, to, 0.4, levels), name = id + to
    expect(sc.work, name).toBeTruthy()
    // As near to the site as it can be.
    const r = sc.state.r, off = Math.hypot(Math.max(r[0] - sc.work.x, 0, sc.work.x - r[2]), Math.max(r[1] - sc.work.z, 0, sc.work.z - r[3]))
    expect([name, off < 7]).toEqual([name, true])
    const shut = w.objects.filter((o: any) => USED.includes(o.t) && !before(w, o)).map((o: any) => o.t + ' ' + [o.x, o.z])
    expect([name, shut]).toEqual([name, []])
    for (const k of ALL) { const h = E.homeOf(s, k).spot, near = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => ({ x: h[0] + x, z: h[1] + z })).find((q) => !w.blocked(q.x, q.z, 0.24, 'hero') && w.joined(HOME, q, 'hero')); expect([name, k, !!near]).toEqual([name, k, true]) }
    for (const x of [GATES.path.x, GATES.drive.x]) expect(w.joined(HOME, { x, z: 20.3 }, 'hero'), name).toBe(true)
    // Somebody finds a place there to hammer.
    if (id !== 'store' || to > 1) expect([name, sc.places().some((q: any) => !w.blocked(q.x, q.z, 0.26) && w.joined(HOME, q, 'hero'))]).toEqual([name, true])
    sc.leave()
  })
})

describe('Sever scaffold: how far it is', () => {
  it('has a frame for every level, whole numbers of pieces, and nothing that goes back', () => {
    for (const [id, to] of LEVELS) {
      const list = frameOf(id, to, { ...TOP, [id]: to - 1 })
      expect([id, to, list.length > 5 && list.length < 160]).toEqual([id, to, true])
      for (const o of list) expect([...o.at, ...o.size].every(Number.isFinite) && o.size.every((v: number) => v > 0 && v < 14), id + to).toBe(true)
      let last = stateAt(id, to, to - 1, 0, list.length)
      expect([id, last.pieces, last.roof]).toEqual([id, 0, 0])
      for (let p = 0.01; p <= 1.001; p += 0.01) { const q = stateAt(id, to, to - 1, p, list.length); expect([id, to, q.wall >= last.wall && q.pieces >= last.pieces && q.roof >= last.roof]).toEqual([id, to, true]); last = q }
      expect([id, to, last.wall, last.pieces, last.roof]).toEqual([id, to, 99, list.length, E.roomy(id, to) ? 1 : 0])
    }
    // Rooms that had walls before keep them, new ones begin at the ground.
    expect([phases('workshop', 3, 2).walls, phases('workshop', 2, 1).walls, phases('kitchen', 1, 0).walls]).toEqual([undefined, [0.03, 0.5], [0.03, 0.5]])
  })

  it('lets new walls grow course by course, and the roof at the end from the eaves up', () => {
    const { s, w, sc } = yard('smeltery', 2, 0, { house: 1 }), lines = sc.state.lines, top = sc.state.top, at = (p: number) => { s.site.t = s.site.all * p; sc.update(1) }
    expect(lines.length).toBeGreaterThan(3)
    expect([lines[0].top, top.wait, U.lift.value]).toEqual([0.25, true, 99])
    at(0.3)
    expect([lines.every((l: any) => l.top > 1 && l.top < 2), top.wait]).toEqual([true, true])
    at(0.6)
    expect([lines[0].top, top.wait, sc.state.mesh.count > 5]).toEqual([99, true, true])
    at(0.85)
    expect([top.wait, U.lift.value > 2.4 && U.lift.value < 7, U.rise.value.x < WINGS.smeltery[0]]).toEqual([false, true, true])
    // The old house keeps its walls.
    expect(w.place.W.houses.find((h: any) => h.id === 'manor').lines.filter((l: any) => !l.fresh).every((l: any) => l.top === undefined)).toBe(true)
    // Nothing of it is left when it is over.
    delete s.site
    sc.enter()
    expect([sc.on, U.lift.value, U.rise.value.w]).toEqual([false, 99, 0])
  })

  it('uses up its heaps, and sets nothing up out there', () => {
    const { s, sc, scene } = yard('house', 2, 0, { workshop: 2, carpentry: 2 }), many = () => sc.heaps.map((h: any) => h.n)
    expect(many().length).toBeGreaterThan(1)
    expect(many().every((n: number) => n === 3)).toBe(true)
    s.site.t = s.site.all * 0.8; sc.update(1)
    expect(many().every((n: number) => n === 1)).toBe(true)
    s.zone = 2
    sc.enter()
    expect([sc.on, scene.children.length]).toEqual([false, 0])
  })
})
