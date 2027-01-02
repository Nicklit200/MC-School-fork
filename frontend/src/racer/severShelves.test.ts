import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: three comes without types
import * as T from 'three'
// @ts-ignore: plain JS game module
import { footprint } from '../../sever/world.js'
// @ts-ignore: plain JS game module
import { item, rand, reseed, scenery } from '../../sever/models.js'
// @ts-ignore: plain JS game module
import { SHELVES, shelf, things } from '../../sever/shelves.js'
// @ts-ignore: plain JS game module
import { BUILDS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { isShelf } from '../../sever/stock.js'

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
const faces = (g: any) => g.children.reduce((a: number, m: any) => a + m.geometry.index.count / 3, 0)
const drawn = (t: string, stage: number, seed: number) => { const { b, ends } = shelf(t, stage, seed), q = b.squares.get('shelf').solid; return { ends, pos: [...q.pos.slice(0, q.v * 3)] } }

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

  it('takes nothing from the dice around it', () => {
    reseed(5); const [first, second] = [rand(), rand()]
    reseed(5); rand(); scenery('wardrobe', 4, 9)
    expect([rand(), first]).toEqual([second, first])
  })

  // It is the same drawing, but before his eyes it keeps the corners that nobody sees in the yard, see severLight.test.ts.
  it('is a picture of its own in the windows, half full, and what he searches keeps the box', () => {
    for (const t of KINDS) { const at = new T.Group(), m = item(t).mesh(at); expect([m.parent === at, faces(m) >= faces(scenery(t, 2, 5)), m.children.length]).toEqual([true, true, scenery(t, 2, 5).children.length]) }
    expect(item('crate').mesh().children.length).toBeGreaterThan(0)
  })
})
