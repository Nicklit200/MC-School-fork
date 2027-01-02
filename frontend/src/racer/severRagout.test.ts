import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
import { onlyTaps } from './severTaps'
// @ts-ignore: plain JS game module
import * as R from '../../sever/dishes/ragout.js'
// @ts-ignore: plain JS game module
import * as W from '../../sever/dishes/swirl.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, DT = 1 / 60
type Way = { seed?: number; beat?: number; tap?: number; speed?: number; waits?: number; soft?: boolean; brief?: number; most?: number }
// He cuts every beat seconds, sweeps, and stirs with so many millimetres a second, after waiting for a while. Until it is ready or burnt.
function cuts(q: any, { beat = 0.4, tap = 0.1 }: Way = {}) {
  const h = R.hand(), thumb = { down: false, hit: false, x: 0, y: 200 }; let t = 0, n = 0
  for (; q.phase === 'cut' && t < 60; t += DT) { const at = (t + 1e-6) % beat; thumb.hit = !thumb.down && at < DT * 1.5; if (thumb.hit) n++; thumb.down = at < tap; if (R.saws(h, DT, thumb)) R.chops(q); R.creeps(q, DT, R.up(h)) }
  return { t, n }
}
function cooks(way: Way = {}) {
  const { seed = 5, speed = 520, waits = 0, soft = false, brief = 1, most = 60 } = way, q = R.begin({ dice: die(seed), soft, brief }), on: string[] = []; let { t } = cuts(q, way)
  q.slices.forEach((s: any) => { s.lies = 60 + s.x }); for (let x = 0; q.phase === 'sweep' && x < 900; x += 6) R.sweeps(q, x)
  const t0 = t; let p = [90, 60]
  for (; t - t0 < most && q.phase === 'stew'; t += DT) { const c = t - t0 > waits && speed ? R.pale(q) : null; if (c) { const d = Math.hypot(c[0] - p[0]!, c[1] - p[1]!) || 1, k = Math.min(1, (speed * DT) / d); p = [p[0]! + (c[0] - p[0]!) * k, p[1]! + (c[1] - p[1]!) * k] } on.push(...R.stews(q, DT, c ? p : null)) }
  return { q, t, stirs: t - t0, on, skill: R.worth(q), faults: R.faults(q) }
}
const fond = (q: any) => q.f.reduce((a: number, v: number) => a + v, 0)

describe('Sever: the ragout, the rules', () => {
  it('is brown and thick when he cuts in a beat and stirs everywhere', () => {
    for (const seed of [5, 77, 901, 4242]) { const { q, t, on, skill, faults } = cooks({ seed }); expect([seed, skill, faults, q.phase, on.at(-1)]).toEqual([seed, 1, { coarse: 0, burnt: 0 }, 'ready', 'ready']); expect(t).toBeGreaterThan(7); expect(t).toBeLessThan(18); for (let i = 0; i < 0.6; i += DT) R.stews(q, DT, null); for (const [n] of W.SQUARES.filter((_: unknown, i: number) => i % 97 === 0)) expect(R.shown(q, n)).toBeGreaterThan(0.6) }
  })
  it('cuts one slice with every stroke, and the sooner the next one comes the thinner it is', () => {
    const made = (beat: number) => { const q = R.begin({ dice: die(5) }), { n } = cuts(q, { beat }), own = q.slices.filter((s: any) => !s.last); expect([beat, own.length]).toEqual([beat, n]); expect(q.slices.reduce((a: number, s: any) => a + s.thick, 0)).toBeCloseTo(R.LONG, 5); expect(q.rest).toBe(0); return { q, thick: R.LONG / q.slices.length } }
    const list = [0.2, 0.33, 0.6, 1.4].map(made); for (let i = 1; i < list.length; i++) expect(list[i]!.thick).toBeGreaterThan(list[i - 1]!.thick)
    expect(list.map((v) => v.q.lumps)).toEqual([0, 0, 0, expect.closeTo(1, 0)]); expect(list.every((v) => v.q.slices.length <= R.MANY)).toBe(true); expect(cooks({ beat: 1.4 }).skill).toBeLessThan(0); expect(cooks({ beat: 0.75 }).skill).toBe(1)
    // However long he waits, the knife waits for him, and nothing is cut by itself.
    const q = R.begin({ dice: die(5) }); for (let t = 0; t < 20; t += DT) R.creeps(q, DT); expect([q.ahead, q.slices.length, q.phase]).toEqual([R.MOST, 0, 'cut'])
  })
  it('goes with his thumb: a touch is a stroke, and so is every way down without lifting it', () => {
    const h = R.hand(), t = { down: true, hit: true, x: 300, y: 200 }; let n = 0; const go = (dy: number, sec: number) => { for (let i = 0, m = Math.round(sec / DT); i < m; i++) { t.y += dy / m; if (R.saws(h, DT, t)) n++; t.hit = false } }
    go(0, 0.2); expect([n, h.u]).toEqual([1, 1]); go(30, 0.1); expect(n).toBe(1); go(-34, 0.18); expect(h.u).toBeCloseTo(0, 6); go(34, 0.14); expect([n, h.u]).toEqual([2, 1]); for (let i = 0; i < 6; i++) { go(-30, 0.1); go(30, 0.1) } expect(n).toBe(8)
    // A thumb that only lies there and trembles cuts nothing, and when it has gone the knife is up.
    for (let i = 0; i < 20; i++) go(i % 2 ? 7 : -7, 0.05); expect(n).toBe(8); t.down = false; go(0, 0.3); expect([n, Math.round(h.u * 1e6), R.up(h)]).toEqual([8, 0, true])
    // A tap that is over at once goes all the way down as well.
    Object.assign(t, { down: true, hit: true }); go(0, DT); t.down = false; go(0, 0.3); expect(n).toBe(9)
  })
  it('is swept into the pot, piece by piece and all of it, in one go or in several', () => {
    for (const steps of [[500], [90, 90, 90, 90, 90], [300, 20, 20, 20, 20, 20, 20, 20]]) { const q = R.begin({ dice: die(9) }); cuts(q); q.slices.forEach((s: any) => { s.lies = 60 + s.x }); let x = 0, fell = 0; for (const far of steps) for (let i = 0; i < far; i += 4) { x += 4; fell += R.sweeps(q, x).length; expect(q.slices.filter((s: any) => !s.gone).every((s: any) => s.lies >= Math.min(x, R.RIM) + 15.9)).toBe(true) } expect([fell, q.phase]).toEqual([q.slices.length, 'stew']) }
  })
  it('runs in streaks that stay in the pot, and what comes up from the bottom is not there any more', () => {
    const q = R.begin({ dice: die(5) }); q.phase = 'stew'; const all = fond(q); for (let t = 0; t < 1.5; t += DT) R.stews(q, DT, [70 * Math.cos(t * 5), 70 * Math.sin(t * 5)]); const left = fond(q); expect(left).toBeLessThan(all * 0.75)
    for (const a of [q.b, q.f, q.c, q.s]) expect(a.every((v: number, n: number) => Number.isFinite(v) && v >= 0 && (v === 0 || Math.hypot(W.at(n % W.N), W.at(Math.floor(n / W.N))) < W.WALL))).toBe(true)
    // Round and round turns all of it, and it comes to rest again.
    expect(Math.abs(q.pool.turn)).toBeGreaterThan(0.4); const [u, v] = W.runs(q.pool, 0, 60, [0, 0]); expect(Math.hypot(u, v)).toBeGreaterThan(20); for (let t = 0; t < 4; t += DT) R.stews(q, DT, null); expect(Math.abs(q.pool.turn)).toBeLessThan(0.1); expect(W.runs(q.pool, 142.9, 0, [0, 0]).every((w: number) => Math.abs(w) < 1)).toBe(true)
  })
  it('carries what swims along, and nothing leaves the pot', () => {
    const q = R.begin({ dice: die(3) }); q.phase = 'stew'; for (let i = 0; i < 15; i++) R.floats(q, { i }, 21, 33); const was = q.swims.map((c: any) => [c.x, c.z])
    for (let t = 0; t < 5; t += DT) { R.stews(q, DT, [110 * Math.cos(t * 9), 110 * Math.sin(t * 7)]); for (const c of q.swims) { expect(Number.isFinite(c.x + c.z)).toBe(true); expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(W.WALL - 33 + 0.01) } } expect(q.swims.filter((c: any, i: number) => Math.hypot(c.x - was[i][0], c.z - was[i][1]) > 25).length).toBeGreaterThan(8)
  })
  it('catches where he never goes, and is coal in the end when nobody stirs', () => {
    const none = cooks({ speed: 0 }); expect([none.q.phase, none.on[0], none.skill, none.q.burnt]).toEqual(['gone', 'catches', -0.6, 1]); expect(none.stirs).toBeGreaterThan(9); expect(none.stirs).toBeLessThan(20)
    // A few seconds he may look at it, after eleven it is not right any more.
    expect(cooks({ waits: 3 }).skill).toBe(1); expect(cooks({ waits: 11 }).skill).toBeLessThan(0)
    // A spoon that only stands there scrapes its own place, and whatever he does it comes to an end by itself.
    const still = R.begin({ dice: die(5) }); still.phase = 'stew'; for (let t = 0; t < 2; t += DT) R.stews(still, DT, [40, 0]); const under = W.SQUARES.filter(([, x, z]: number[]) => Math.hypot(x! - 40, z!) < 14); expect(under.every(([n]: number[]) => still.f[n!] < 0.15)).toBe(true); let t = 2; for (; t < 40 && still.phase === 'stew'; t += DT) R.stews(still, DT, [40, 0]); expect(t).toBeLessThan(20)
    const half = R.begin({ dice: die(5) }); half.phase = 'stew'; for (t = 0; t < 40 && half.phase === 'stew'; t += DT) R.stews(half, DT, t < 2.5 ? [80 * Math.cos(t * 6), 80 * Math.sin(t * 6)] : null); expect([half.phase === 'stew', R.worth(half) < 0, t < 20]).toEqual([false, true, true])
    // Slowly is a small mistake, or none.
    expect(cooks({ speed: 260 }).skill).toBeGreaterThanOrEqual(0)
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand, who has cut a part of it already', () => {
    for (const o of [{ speed: 0 }, { beat: 1.5 }, { waits: 11, beat: 1.5 }]) expect(cooks({ ...o, soft: true }).skill).toBeGreaterThanOrEqual(0)
    const a = cooks(), b = cooks({ brief: 0.45 }); expect(b.skill).toBe(1); expect(b.t).toBeLessThan(a.t * 0.72); const q = R.begin({ dice: die(5), brief: 0.45 }), had = q.slices.filter((s: any) => s.before); expect(had.length).toBeGreaterThan(2); expect(had.reduce((s: number, v: any) => s + v.thick, 0) + q.rest).toBeCloseTo(R.LONG, 5); expect(a.q.slices.some((s: any) => s.before)).toBe(false)
    // But it catches no sooner for him.
    const late = (brief: number) => cooks({ brief, speed: 0 }).stirs; expect(late(0.4)).toBeGreaterThan(late(1) - 0.2)
  })
})
inTheGame('ragout', { sec: [10, 27], lines: 6, more: ({ opens, play, good, idle, now, pan, put }) => {
  it('sweeps nothing as long as his thumb only lies there from cutting, and all of it as soon as he draws it aside', () => {
    opens(3); play(good, 40, () => pan()?.q.phase !== 'cut'); const { thumb } = now().k, off = () => pan().q.slices.filter((s: any) => s.gone).length; if (!thumb.down) put('pointerdown', [420, 220]); play(idle, 3); expect([pan().q.phase, off(), thumb.down]).toEqual(['sweep', 0, true])
    const [x, y] = [thumb.x, thumb.y]; for (let i = 1; i <= 40; i++) { put('pointermove', [x + Math.min(330, i * 11), y]); play(idle, 1 / 60) } play(idle, 0.6); expect(off()).toBeGreaterThan(4)
  })
  it('shows him the bowl of the spoon while he stirs', () => {
    opens(3); play(good, 40, () => pan()?.q.phase === 'stew'); play(good, 1); const { spoon, brew } = pan(), at = new (spoon.g.position.constructor)(); let low = 0
    play(good, 2, () => { const v = pan(); if (v?.q.phase === 'stew') low = Math.min(low, spoon.g.getWorldPosition(at).y - brew.m.getWorldPosition(at.clone()).y); return false }); expect(low).toBeLessThan(0); expect(low).toBeGreaterThan(-0.02)
  })
} })
// In the pot he taps where it is still pale.
onlyTaps('ragout', 28, ({ k }) => (k.cook.q.phase === 'stew' ? k.want?.next : null))
