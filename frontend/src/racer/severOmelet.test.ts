import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
// @ts-ignore: plain JS game module
import * as O from '../../sever/dishes/omelet.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
// All three eggs are in the pan one after the other, and then he tilts it: way: how, by the seconds that have gone by. off: takes it off as soon as it may come, or after so many seconds.
function fries(way: (t: number) => number[], { seed = 5, off = 'ripe' as 'ripe' | number, soft = false, brief = 1, most = 40 } = {}) {
  const q = O.begin({ dice: die(seed), soft, brief }); let t = 0, n = 0, loose = 0
  for (; t < most; t += 1 / 60) { if (n < 3 && t >= n * 0.42) O.crack(q, O.SPOTS[n++]); O.fry(q, 1 / 60, t > 1.2 ? way(t) : [0, 0]); if (q.loose && !loose) loose = t; if (off === 'ripe' ? q.loose && q.raw < 0.03 : t >= off) break; if (O.gone(q)) break }
  return { q, t, loose, skill: O.worth(q) }
}
const round = (t: number) => [Math.cos(t * 4.5), Math.sin(t * 4.5)], still = () => [0, 0]

describe('Sever: eggs with potatoes, the rules', () => {
  it('runs round and sets: whoever turns the pan gets it clean, and has time enough to take it off', () => {
    for (const seed of [5, 77, 901, 4242, 31]) {
      const a = fries(round, { seed }); expect([seed, a.skill, O.faults(a.q)]).toEqual([seed, 1, { raw: 0, burnt: 0 }]); expect(a.t).toBeGreaterThan(4); expect(a.t).toBeLessThan(10)
      // Two seconds later it is still right, six seconds later it is not.
      expect([seed, fries(round, { seed, off: a.t + 2 }).skill]).toEqual([seed, 1]); expect(fries(round, { seed, off: a.t + 7 }).skill).toBeLessThan(1)
    }
  })
  it('stays raw in its middle while its edge gets dark when nobody tilts it', () => {
    for (const seed of [5, 77, 901]) { for (let t = 4; t < 20; t += 1) expect([seed, t, fries(still, { seed, off: t }).skill]).not.toEqual([seed, t, 1]); const q = fries(still, { seed }); expect(q.skill).toBeLessThan(0); expect(q.q.burnt).toBeGreaterThan(0.2) }
  })
  it('lets go of the iron only when nearly nothing runs any more: before that no pull takes it out of the pan', () => {
    const { q } = fries(round, { off: 3 }), h = Object.assign(O.grip(), { pull: 300 }); expect([q.loose, O.pulls(q, h)]).toEqual([false, false]); const r = fries(round).q; expect([r.loose, O.pulls(r, h), O.pulls(r, { ...h, far: 200 }), O.pulls(r, { ...h, pull: O.OUT - 1 })]).toEqual([true, true, false, false])
  })
  it('keeps every drop: what was in the shells is in the pan, runs or set', () => {
    const { q } = fries(round, { off: 5 }), sum = (a: Float32Array) => a.reduce((t, v) => t + v, 0) * O.CELL * O.CELL; expect(sum(q.w) + sum(q.f)).toBeCloseTo(3 * O.EGG.white, -3); for (const a of [q.w, q.f, q.b]) expect(a.every((v: number) => Number.isFinite(v) && v >= 0)).toBe(true)
    for (const y of q.yolks) expect(Math.hypot(y.x, y.z)).toBeLessThanOrEqual(O.FLOOR - O.YOLK + 0.01)
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand', () => {
    for (const w of [still, round, () => [1, 0]]) expect(fries(w, { soft: true }).skill).toBeGreaterThanOrEqual(0)
    const a = fries(round), b = fries(round, { brief: 0.45 }); expect(b.skill).toBe(1); expect(b.t).toBeLessThan(a.t * 0.75)
  })
  it('lays the slices of potato between the eggs, never over the wall and never under a yolk', () => {
    for (let seed = 1; seed < 60; seed++) { const list = O.slices(die(seed * 7919)); expect(list.length).toBeGreaterThan(5); for (const [x, z, r] of list) { expect(Math.hypot(x, z) + r).toBeLessThan(O.FLOOR); for (const [u, v] of O.SPOTS) expect(Math.hypot(u - x, v - z)).toBeGreaterThan(r + 10) } }
  })
  it('goes with his thumb wherever that lies: round and round without lifting, and only a straight pull to himself means the plate', () => {
    const h = O.grip(), t = { down: true, hit: true, x: 500, y: 200 }; O.hold(h, t); t.hit = false; expect(h.lean).toEqual([0, 0])
    t.x += 27; O.hold(h, t); expect(h.lean[0]).toBeCloseTo(0.5, 2); t.x += 200; O.hold(h, t); expect(h.lean[0]).toBeCloseTo(1, 5); t.x -= 54; O.hold(h, t); expect(Math.abs(h.lean[0])).toBeLessThan(0.02)
    // A turn is as far down as a pull, and is none.
    const turn = O.grip(); let max = 0; for (let a = 0; a < 20; a += 0.1) { O.hold(turn, { down: true, hit: a === 0, x: 400 + 60 * Math.cos(a), y: 200 + 60 * Math.sin(a) }); if (turn.far <= turn.pull * O.STRAY) max = Math.max(max, turn.pull) } expect(max).toBeLessThan(O.OUT)
    const pull = O.grip(); for (let y = 150; y <= 260; y += 6) O.hold(pull, { down: true, hit: y === 150, x: 400 + (y - 150) * 0.1, y }); expect(pull.pull).toBeGreaterThan(O.OUT); expect(pull.far).toBeLessThan(pull.pull * O.STRAY)
    O.hold(pull, { down: false }); expect([pull.pull, pull.lean]).toEqual([0, [0, 0]])
  })
})
inTheGame('omelet', { sec: [9, 24], lines: 5 })
