import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
// @ts-ignore: plain JS game module
import * as I from '../../sever/dishes/pie.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, dt = 1 / 60
// Up and down, so far to both sides of its middle, so many strokes in a second, until the dough is as wide as the iron.
function rolls(far: number | ((r: number) => number), { seed = 5, beat = 1.1, mid = 0, soft = false, brief = 1, most = 30 } = {}) {
  const q = I.begin({ dice: die(seed), soft, brief }), on: string[] = [], had = q.vol.reduce((a: number, v: number) => a + v, 0); let t = 0, thick = 99
  for (; t < most && !q.done; t += dt) { on.push(...I.roll(q, dt, mid + Math.cos(t * beat * 2 * Math.PI) * (typeof far === 'number' ? far : far(I.wide(q))))); thick = Math.min(thick, ...q.h) }
  return { q, t, on, thick, had, times: (e: string) => on.filter((v) => v === e).length }
}
// In the oven: turns: how he turns it, by the seconds that have gone by, or nothing. late: so many seconds after it is golden he takes it out.
function bakes(turns: (q: any, t: number) => number | null, { late = 0.5, soft = false, brief = 1, holes = 0 } = {}) {
  const q = I.begin({ soft, brief }); q.holes = holes; I.bakes(q); let t = 0, gold = 0; for (; t < 40 && !I.gone(q); t += dt) { if (I.bake(q, dt, turns(q, t)).includes('golden')) gold = t; if (gold && t > gold + late) break } return { q, t, gold, skill: I.worth(q) }
}
const spin = (v: number) => () => v * dt, never = () => null

describe('Sever: the apple pie, the rules', () => {
  it('grows round under the pin: a few strokes from edge to edge, each of them a turn, and it is as wide as the iron', () => {
    for (const seed of [5, 77, 901]) for (const beat of [0.8, 1.1, 1.7]) { const { q, t, times, thick } = rolls((r) => r * 1.1, { seed, beat }); expect([seed, beat, q.done, q.holes, times('done')]).toEqual([seed, beat, true, 0, 1]); expect(times('turns')).toBeGreaterThan(2); expect(times('turns')).toBeLessThan(9); expect(t).toBeGreaterThan(2); expect(t).toBeLessThan(9); expect(thick).toBeGreaterThan(I.TORN) }
    const { q } = rolls((r) => r * 1.1); I.rounds(q, 1); for (let j = 0; j < I.ROUND; j++) expect(Math.abs(I.edge(q, j) - I.GOAL)).toBeLessThan(4)
  })
  it('lies in the middle of the iron at last, wherever he has rolled: every piece of it has its point there', () => {
    for (const [seed, mid, beat] of [[5, 0, 1.1], [77, 22, 1.5], [901, -25, 0.9]] as const) { const { q } = rolls((r) => r * 1.1, { seed, mid, beat }); for (let i = 1; i <= 20; i++) I.rounds(q, i / 20); expect([seed, Math.hypot(q.x[0], q.z[0]) < 0.01]).toEqual([seed, true]); for (let j = 0; j < I.ROUND; j++) expect(Math.abs(I.edge(q, j) - I.GOAL)).toBeLessThan(4) }
  })
  it('is one sheet: what it gets wider it gets thinner, and nothing of it vanishes', () => {
    const q = I.begin({ dice: die(5) }), all = () => q.h.reduce((a: number, v: number, n: number) => a + v * q.area[n], 0), had = all(), high = q.h[0]; for (let t = 0; t < 1.4; t += dt) { I.roll(q, dt, 90 * Math.cos(t * 7)); expect(all() / had).toBeGreaterThan(0.97); expect(all() / had).toBeLessThan(1.03) }
    expect(I.wide(q)).toBeGreaterThan(I.LUMP.r * 1.15); expect(q.h[0]).toBeLessThan(high * 0.75); for (const a of [q.x, q.z, q.h]) expect(a.every(Number.isFinite)).toBe(true)
  })
  it('does not mind a shorter stroke, but tears where he only rolls to and fro in the middle', () => {
    for (const far of [72, 90, 120]) for (const mid of far > 80 ? [-30, 0, 30] : [0]) { const { q } = rolls(far, { mid }); expect([far, mid, q.done, q.holes <= I.HOLES[0]]).toEqual([far, mid, true, true]) }
    const { q } = rolls(40); expect(q.holes).toBeGreaterThan(I.HOLES[0]); expect(I.worth(Object.assign(q, { oven: bakes(spin(2)).q.oven }))).toBeLessThan(1)
  })
  it('waits for him: nothing moves as long as he does not roll, and when he lets go it is turned and lies', () => {
    const q = I.begin({ dice: die(5) }); for (let t = 0; t < 20; t += 1 / 30) expect(I.roll(q, 1 / 30, null)).toEqual([]); expect([q.turns, I.wide(q) < I.LUMP.r * 1.01]).toEqual([0, true])
    const on: string[] = []; for (let t = 0; t < 1; t += dt) on.push(...I.roll(q, dt, t < 0.6 ? 110 - 360 * t : null)); expect(on.filter((e) => e !== 'meets')).toEqual(['takes', 'lets', 'turns', 'lies'])
  })
  it('lays one slice after the other around the rim, in the way he goes, and waits where he waits', () => {
    for (const way of [1, -1]) for (const a0 of [0, 2.2, -2.9]) {
      const q = I.begin({ dice: die(5) }), on: string[] = []; I.fans(q); let t = 0; for (; t < 9 && !q.fan.ready; t += dt) { const a = a0 + way * t * 3; on.push(...I.lays(q, dt, Math.atan2(Math.sin(a), Math.cos(a)))) }
      expect([way, a0, q.fan.way, q.fan.ready, q.fan.laid, on.filter((e) => e === 'lays').length, on.at(-1)]).toEqual([way, a0, way, true, I.FAN.outer, I.FAN.outer, 'round']); expect(t).toBeLessThan(2.6)
    }
    const q = I.begin({ dice: die(5) }); I.fans(q); for (let t = 0; t < 1; t += dt) I.lays(q, dt, Math.min(1.5, t * 3)); const had = q.fan.laid; expect(had).toBeGreaterThan(4); for (let t = 0; t < 2; t += dt) { I.lays(q, dt, 1.5); I.lays(q, dt, null); I.lays(q, dt, 0.4) } expect(q.fan.laid - had).toBeLessThan(2)
    // However wild he is: they fall one after the other, and it gets ready.
    const w = I.begin({ dice: die(5) }); I.fans(w); let n = 0; const d = die(9); for (; n < 2000 && !w.fan.ready; n++) expect(I.lays(w, dt, d() * 7 - 3.5).filter((e: string) => e === 'lays').length).toBeLessThan(3); expect(w.fan.ready).toBe(true)
  })
  it('browns at the back first: whoever turns it gets it golden all around, in any way he likes, and has time to take it out', () => {
    const ways = { slow: spin(1.2), quick: spin(4), back: spin(-2), swipes: (_: any, t: number) => (t % 0.8 < 0.25 ? 4 * dt : null), pale: (q: any) => { const a = -(I.palest(q) + q.oven.a); return Math.max(-3, Math.min(3, Math.atan2(Math.sin(a), Math.cos(a)) * 4)) * dt } }
    for (const [name, way] of Object.entries(ways)) { const a = bakes(way); expect([name, a.skill, I.faults(a.q)]).toEqual([name, 1, { holes: 0, pale: 0, dark: 0 }]); expect(a.gold).toBeGreaterThan(2.5); expect(a.gold).toBeLessThan(7) }
    for (const way of [ways.quick, ways.back, ways.pale]) expect(bakes(way, { late: 1.5 }).skill).toBe(1); expect(bakes(ways.quick, { late: 6 }).skill).toBeLessThan(0)
  })
  it('burns at the back when nobody turns it, and is pale in front when he takes it out too early', () => {
    const left = bakes(never, { late: 0 }); expect(left.q.oven.dark).toBeGreaterThan(I.DARK[1]); expect(left.skill).toBeLessThan(0); const q = I.begin(); I.bakes(q); for (let t = 0; t < 2.6; t += dt) I.bake(q, dt, 2 * dt); expect(I.faults(q).pale).toBe(1); expect(I.worth(q)).toBeLessThan(0)
    // Before it is golden he only tugs at it; as soon as something smokes he may save what there is.
    const early = I.begin(); I.bakes(early); for (let t = 0; t < 2.6; t += dt) I.bake(early, dt, 2 * dt); expect([early.oven.all, I.lets(early)]).toEqual([false, false]); const smokes = I.begin(); I.bakes(smokes); for (let t = 0; t < 4.6; t += dt) I.bake(smokes, dt, null); expect([smokes.oven.all, smokes.oven.dark > 0, I.lets(smokes)]).toEqual([false, true, true]); expect(bakes(spin(2)).q.oven.all).toBe(true)
    // Nobody can leave it in there for ever.
    const p = I.begin(); I.bakes(p); let t = 0; for (; t < 60 && !I.gone(p); t += dt) I.bake(p, dt, null); expect(t).toBeLessThan(25)
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand, with no less time to see it', () => {
    expect([bakes(never, { soft: true }).skill, bakes(spin(2), { soft: true, holes: 0.5 }).skill, bakes(spin(4), { soft: true, late: 9 }).skill]).toEqual([0, 0, 0])
    const a = rolls((r) => r * 1.1), b = rolls((r) => r * 1.1, { brief: 0.45 }); expect(b.q.holes).toBe(0); expect(b.t).toBeLessThan(a.t * 0.75); const c = bakes(spin(3)), d = bakes(spin(3), { brief: 0.45 }); expect(d.skill).toBe(1); expect(d.gold).toBeLessThan(c.gold * 0.9); expect(bakes(spin(3), { brief: 0.45, late: 1.3 }).skill).toBe(1)
  })
})
inTheGame('pie', { sec: [11, 26], lines: 6, more: ({ opens, play, good, idle, now, pan, read }) => {
  it('does not call a pie golden that is black at the back', () => {
    opens(3); play(good, 60, () => now()?.want?.kind === 'spin'); const said = new Set<string>(); play(idle, 14, () => { if (now()?.line) said.add(now().line); return !now()?.want }); const all = [...said].join(' ')
    expect(all).toContain('Дымит'); expect(all).toMatch(/Горит! Тяните|Тяните скорее/); expect(all).not.toContain('Золотистый'); expect(read.size).toBeGreaterThan(0)
  })
  it('takes out a whole piece: its crust reaches past both cuts of the knife, and every slice on it is one of the pie', () => {
    opens(3, 1); play(good, 60, () => pan()?.phase === 'table'); play(idle, 1); const { slab, bits, slices, rest, crust } = pan(), { x: w0, y: step } = crust.userData.uni.piece.value, p = slab.attributes.position, both = p.count + 1 - slab.index.count / 6, cols = (both - Math.sqrt(both * both - 4 * p.count)) / 2; let rows = 0
    const turn = (x: number, z: number) => { const a = Math.atan2(x, z) - w0 - step / 2; return Math.atan2(Math.sin(a), Math.cos(a)) }
    expect(Number.isInteger(cols)).toBe(true); for (let r = 0; r * cols < p.count; r++) { const a = r * cols, b = a + cols - 1; if (Math.hypot(p.getX(a), p.getZ(a)) < 0.02) continue; rows++; expect(turn(p.getX(a), p.getZ(a))).toBeLessThanOrEqual(-step / 2 + 1e-3); expect(turn(p.getX(b), p.getZ(b))).toBeGreaterThanOrEqual(step / 2 - 1e-3) } expect(rows).toBeGreaterThan(20)
    // The knife is told where a slice has lain in the whole pie: so it is cut there, and not left over the edge.
    const M = bits.matrix.clone(), homes = slices.geometry.attributes, mine = rest.parts[3].geometry.attributes, key = (a: any, i: number) => [a.home0, a.home1].flatMap((h: any) => [h.getX(i), h.getY(i), h.getZ(i), h.getW(i)]).map((v) => v.toFixed(5)).join(), all = new Set(Array.from({ length: slices.count }, (_, i) => key(homes, i))); let seen = 0
    for (let i = 0; i < bits.count; i++) { bits.getMatrixAt(i, M); if (Math.abs(M.determinant()) < 1e-16) continue; seen++; expect(all.has(key(mine, i))).toBe(true) } expect(seen).toBeGreaterThan(5)
  })
} })
