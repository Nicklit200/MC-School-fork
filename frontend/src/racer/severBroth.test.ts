import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
// @ts-ignore: plain JS game module
import * as B from '../../sever/dishes/broth.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
// He draws the foam off: fast: how quick his ladle is, in millimetres a second, react: so long until he pushes the pot off the flame, skims: does he at all. Until it is clear.
function boils({ seed = 5, fast = 420, react = 0.6, skims = true, soft = false, brief = 1, most = 60 } = {}) {
  const q = B.begin({ dice: die(seed), soft, brief }), dt = 1 / 60, on: string[] = []; let t = 0, p = [0, 0], off = 0, since = 0, brings = false
  for (; t < most && !q.ready; t += dt) {
    const c = B.thick(q); let l: number[] | null = null
    if (q.rage > 0) { since += dt; if (since > react) off = Math.min(1, off + dt * 4) } else { since = 0; off = Math.max(0, off - dt * 2.6) }
    brings = q.ladle.load > 0 && (brings || q.ladle.load > 11 || !c)
    if (skims && c && !brings && q.rage <= 0 && !off) { const d = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1, k = Math.min(1, (fast * dt) / d); p = [p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k]; l = p }
    on.push(...B.simmer(q, dt, l, off))
  }
  return { q, t, on, skill: B.worth(q) }
}
// One ladle from the pot to the bowl in so many seconds, as his hand goes: slow at both ends.
const carries = (sec: number, soft = false) => { const q = B.begin({ dice: die(5), soft }); B.fill(q); for (let t = 0; t < sec + 0.6; t += 1 / 60) { const u = Math.min(1, t / sec), e = u * u * (3 - 2 * u); B.carries(q, 1 / 60, e * 0.46, e * 0.1) } return q.spilt as number }

describe('Sever: the broth, the rules', () => {
  it('gets clear when he draws off the foam and takes the pot off the flame in time', () => {
    for (const seed of [5, 77, 901, 4242, 31]) { const { q, t, on, skill } = boils({ seed }); expect([seed, skill, q.over, on.filter((e) => e === 'rises').length, on.filter((e) => e === 'calm').length]).toEqual([seed, 1, 0, 1, 1]); expect(q.dull).toBeLessThan(B.DULL[0]); expect(t).toBeGreaterThan(7); expect(t).toBeLessThan(16) }
  })
  it('gets dull when the foam sinks: a little is a small mistake, and doing nothing spoils it', () => {
    for (const seed of [5, 77, 901]) { const none = boils({ seed, skims: false, react: 99 }); expect(none.q.dull).toBeGreaterThan(0.8); expect(none.skill).toBe(-1); expect(boils({ seed, fast: 60 }).q.dull).toBeGreaterThan(boils({ seed }).q.dull) }
  })
  it('runs over when the pot stays on the flame, and is quiet again as soon as it is off it', () => {
    const late = boils({ react: 99 }); expect(late.on).toContain('over'); expect(late.on).toContain('lost'); expect(late.q.over).toBeGreaterThan(B.OVER[1]); expect(late.skill).toBeLessThan(0)
    const soon = boils({ react: 0.2 }); expect(soon.on).not.toContain('over'); expect(soon.q.level).toBe(0)
    // He has time to see it: a second and a half at least, from the first bubble to the rim.
    const q = B.begin({ dice: die(5) }); let t0 = 0, t = 0; for (; t < 30 && !q.over; t += 1 / 60) { const on = B.simmer(q, 1 / 60); if (on.includes('rises')) t0 = t } expect(t - t0).toBeGreaterThan(1.5)
  })
  it('takes everything its way has touched, however quick the ladle is, and when it is full it only pushes', () => {
    const q = B.begin({ dice: die(5) }); for (let t = 0; t < 2.6; t += 1 / 60) B.simmer(q, 1 / 60); const n = q.clots.length; expect(n).toBeGreaterThan(10)
    B.simmer(q, 1 / 60, [-120, 0]); B.simmer(q, 1 / 60, [120, 0]); expect(q.ladle.load).toBeGreaterThan(2); for (let i = 0; i < 90; i++) B.simmer(q, 1 / 60, [100 * Math.cos(i / 6), 100 * Math.sin(i / 6)]); expect(q.ladle.load).toBeLessThanOrEqual(B.LOAD)
    const had = q.ladle.load, on = B.simmer(q, 1 / 60, null); expect(on).toEqual(expect.arrayContaining(['out', 'empties'])); expect([q.ladle.load, q.emptied, q.taken > 0]).toEqual([0, had, true]); expect(q.clots.every((c: any) => !c.held)).toBe(true)
  })
  it('keeps the foam in the pot', () => {
    const q = B.begin({ dice: die(9) }); for (let t = 0; t < 12; t += 1 / 60) { B.simmer(q, 1 / 60, [130 * Math.sin(t * 9), 60 * Math.cos(t * 7)]); for (const c of q.clots) { expect(Number.isFinite(c.x + c.z)).toBe(true); if (!c.held) expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(B.WIDE) } }
  })
  it('spills when he hurries with the full ladle, and not a drop when he takes his time', () => {
    expect([carries(1.1), carries(1.6)]).toEqual([0, 0]); expect(carries(0.3)).toBeGreaterThan(B.SPILT[0]); expect(carries(0.3)).toBeGreaterThan(carries(0.5)); expect(carries(0.4, true)).toBeLessThan(carries(0.4))
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand', () => {
    expect(boils({ skims: false, react: 99, soft: true }).skill).toBe(0); const a = boils(), b = boils({ brief: 0.45 }); expect(b.skill).toBe(1); expect(b.t).toBeLessThan(a.t * 0.75)
  })
})
inTheGame('broth', { sec: [11, 27], lines: 4 })
