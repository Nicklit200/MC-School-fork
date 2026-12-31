import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { createWorld, footprint } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { item, rand, reseed, scenery } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { SHELVES, shelf, things } from '../../sever/shelves.js'
// @ts-ignore: plain JS game module
import { BUILDS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { fresh } from '../../sever/inventory.js'
// @ts-ignore: plain JS game module
import { fillOf, isShelf } from '../../sever/stock.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
})

const Q = Math.PI / 2, KINDS = Object.keys(SHELVES), STAGES = [0, 1, 2, 3, 4], SEEDS = Array.from({ length: 30 }, (_, i) => 1 + i * 977)
// Every corner of a model, material by material.
const corners = (g: any) => g.children.map((m: any) => [m.material.uuid, [...m.geometry.attributes.position.array], [...m.geometry.attributes.color.array]])
const faces = (g: any) => g.children.reduce((a: number, m: any) => a + m.geometry.index.count / 3, 0)
const drawn = (t: string, stage: number, seed: number) => { const { b, ends } = shelf(t, stage, seed), q = b.squares.get('shelf').solid; return { ends, pos: [...q.pos.slice(0, q.v * 3)] } }
const yard = (more: object = {}) => { const s = Object.assign(fresh(), more), scene = new T.Scene(); return { s, scene, world: createWorld(scene, s, true) } }
const stands = (...list: [string, number, number, number?][]) => list.map(([t, x, z, rot = 0]) => ({ t, x, z, rot }))
const row = () => stands(['box', -5, 12], ['box', -3.5, 12], ['wardrobe', -1, 12, Q], ['smallbox', 1, 12])
const logs = (n: number) => Array.from({ length: n }, () => ({ k: 'log', n: 20 }))
// What the game does after every change, see changed() in game.js.
const refresh = ({ s, world }: any) => { for (const o of world.objects) if (o.store === 'chest') { const n = fillOf(s, o.built || null), was = o.fill || 0; if (n !== was) { o.fill = n; world.restyle(o, was) } } }

describe('Sever shelves', () => {
  it('has a model for every shelf of the storehouse', () => {
    // The big storehouse of a settlement is a house of its own, see hallview.js and severWorks.test.ts.
    expect(KINDS.sort()).toEqual(['chest', ...Object.keys(BUILDS).filter((t) => isShelf({ t }) && !BUILDS[t].town)].sort())
    expect(KINDS.filter((t) => BUILDS[t]).map((t) => BUILDS[t].cost)).toEqual([{ plank: 4, ingot: 2 }, { log: 4, nails: 2 }, { ingot: 6, mapleplank: 4, bolts: 4 }])
  })

  it('shows more with every stage and leaves what was there where it was', () => {
    // The lowest corner of a thing, and how many stand higher than the board on top.
    const foot = (pos: number[], from: number, to: number) => { let y = 9; for (let i = from * 3 + 1; i < to * 3; i += 3) y = Math.min(y, pos[i]); return y }
    for (const t of KINDS) for (const seed of SEEDS.slice(0, 12)) {
      let before = drawn(t, 0, seed)
      const all = things(t, 4), board = before.pos.reduce((a, v, i) => (i % 3 === 1 ? Math.max(a, v) : a), 0) - 0.04
      const top = ({ ends, pos }: any) => ends.slice(1).filter((e: number, i: number) => foot(pos, ends[i], e) > board).length
      expect(before.ends.length, t).toBe(1)
      for (const stage of STAGES.slice(1)) {
        const now = drawn(t, stage, seed), n = now.ends.length - 1, name = [t, stage, seed].join()
        // A quarter, half, three quarters, and in the end some more on top of the others.
        if (stage < 4) expect(n, name).toBe(Math.ceil((all * stage) / 4))
        else expect(n, name).toBeGreaterThan(all)
        expect(before.pos.every((v, i) => v === now.pos[i]), name).toBe(true)
        // From above he sees the board on top best: something is added there every time.
        expect(top(now), name).toBeGreaterThan(top(before))
        before = now
      }
    }
  })

  it('stays inside its room on the ground, however it is turned', () => {
    for (const t of KINDS) for (const seed of SEEDS) {
      const { hw, hd } = footprint(t), side = footprint(t, Q), g = scenery(t, 4, seed), box = new T.Box3().setFromObject(g)
      expect([box.max.x <= hw, -box.min.x <= hw, box.max.z <= hd, -box.min.z <= hd, box.min.y >= 0, box.max.y < 2.75], t + ' ' + seed + JSON.stringify(box)).toEqual(Array(6).fill(true))
      expect([side.hw, side.hd]).toEqual([hd, hw].map((v) => expect.closeTo(v, 6)))
    }
  })

  it('needs few pictures, and none of the big places', () => {
    for (const t of KINDS) for (const stage of STAGES) {
      const g = scenery(t, stage, 5), black = [0, 0, 0]
      expect(g.children.length, t).toBeLessThanOrEqual(3)
      expect(faces(g), t).toBeLessThan(6500)
      for (const m of g.children) {
        const { position, normal, uv, color } = m.geometry.attributes
        expect([m.castShadow, m.receiveShadow, m.material.vertexColors, position.count === normal.count && normal.count === uv.count && uv.count === color.count]).toEqual([true, true, true, true])
        expect([...position.array, ...normal.array, ...uv.array, ...color.array].every(Number.isFinite)).toBe(true)
        expect([...m.geometry.index.array].every((i: number) => i < position.count)).toBe(true)
        expect([...color.array].slice(0, 3)).not.toEqual(black)
      }
    }
  })

  it('looks the same after every change and every start, and never like the one beside it', () => {
    const a = yard({ built: row(), chest: logs(60) }), b = yard({ built: row(), chest: logs(60) }), of = ({ world }: any) => world.objects.filter((o: any) => o.store === 'chest')
    expect(of(a).map((o: any) => o.t)).toEqual(['chest', 'box', 'box', 'wardrobe', 'smallbox'])
    expect(of(a).map((o: any) => corners(o.g))).toEqual(of(b).map((o: any) => corners(o.g)))
    const [, left, right] = of(a)
    expect([left.fill, right.fill]).toEqual([4, 4])
    expect(corners(left.g)).not.toEqual(corners(right.g))
    const old = corners(left.g)
    a.world.restyle(left)
    expect(corners(left.g)).toEqual(old)
    // Empty and full again.
    a.s.chest = []; refresh(a); expect(faces(left.g)).toBeLessThan(300)
    a.s.chest = logs(60); refresh(a); for (let i = 0; i < 60; i++) a.world.settle(0.05)
    expect(corners(left.g)).toEqual(old)
    // Also when he puts it elsewhere: the things on it go with it.
    a.world.set(left, 5, 12, Q); a.world.restyle(left)
    expect(corners(left.g)).toEqual(old)
  })

  it('moves no tree in the yard and takes nothing from the dice around it', () => {
    const plan = ({ world }: any) => world.objects.filter((o: any) => o.store !== 'chest').map((o: any) => [o.t, o.x, o.z, o.rot, o.size])
    expect(plan(yard({ chest: logs(15) }))).toEqual(plan(yard({ chest: [] })))
    reseed(5); const [first, second] = [rand(), rand()]
    reseed(5); rand(); scenery('wardrobe', 4, 9)
    expect([rand(), first]).toEqual([second, first])
  })

  it('throws the old model away with everything it took', () => {
    const g = yard({ built: row(), chest: logs(20) }), o = g.world.objects.find((v: any) => v.t === 'box'), old = o.g, gone = old.children.map((m: any) => vi.spyOn(m.geometry, 'dispose')), n = old.parent.children.length
    g.s.chest = logs(29); refresh(g)
    expect([o.g === old, old.parent, o.g.parent.children.length]).toEqual([false, null, n])
    expect(gone.map((f: any) => f.mock.calls.length)).toEqual(old.children.map(() => 1))
    const last = g.world.objects.filter((v: any) => v.store === 'chest').flatMap((v: any) => v.g.children.map((m: any) => vi.spyOn(m.geometry, 'dispose')))
    g.world.clear()
    expect(last.every((f: any) => f.mock.calls.length === 1)).toBe(true)
  })

  it('lets new things fall onto the shelf that got them, and on no other', () => {
    const g = yard({ built: row(), chest: logs(19) }), [chest, box] = g.world.objects.filter((v: any) => v.store === 'chest'), low = (o: any) => Math.min(...o.g.children.map((m: any) => Math.min(...[...m.geometry.attributes.position.array].filter((_: number, i: number) => i % 3 === 1))))
    // Nothing moves when he comes home: it lies there.
    expect([chest.fill, box.fill, low(chest) >= 0, low(box) >= 0, g.world.settle(0.05)]).toEqual([4, 1, true, true, false])
    const still = chest.g
    g.s.chest = logs(23); refresh(g)
    expect([box.fill, chest.g === still, low(box) < -1]).toEqual([2, true, true])
    let t = 0
    while (!g.world.settle(0.05)) expect((t += 0.05)).toBeLessThan(1.2)
    expect([low(box), g.world.settle(0.05)]).toEqual([0, false])
    // Two changes behind an open window: all that is new since then falls.
    g.s.chest = logs(27); refresh(g); g.s.chest = logs(30); refresh(g)
    const parts = box.g.children.map((m: any) => [m.geometry.attributes.position, m.geometry.userData.ends]), under = (i: number) => parts.every(([p, e]: any) => { for (let c = e[i - 1]; c < e[i]; c++) if (p.getY(c) > -1) return false; return true })
    expect([box.fill, under(things('box', 2)), under(things('box', 2) + 2), under(things('box', 3) + 1)]).toEqual([4, false, true, true])
    // Something is taken out: the rest stays where it is.
    for (let i = 0; i < 60; i++) g.world.settle(0.05)
    g.s.chest = logs(19); refresh(g)
    expect([box.fill, low(box) >= 0, g.world.settle(0.05)]).toEqual([1, true, false])
  })

  it('is a picture of its own in the windows, half full, and what he searches keeps the box', () => {
    for (const t of KINDS) { const at = new T.Group(), m = item(t).mesh(at); expect([m.parent === at, faces(m)]).toEqual([true, faces(scenery(t, 2, 5))]) }
    expect(item('crate').mesh().children.length).toBeGreaterThan(0)
  })
})
