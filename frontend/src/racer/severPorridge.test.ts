import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
// @ts-ignore: plain JS game module
import * as R from '../../sever/dishes/porridge.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
// Round and round: so many times a second, so far from the middle. leads: he also goes where it swells. rests: after so many seconds he does nothing any more. Until it is thick.
function stirs({ seed = 5, rounds = 1.25, wide = 92, leads = true, rests = 99, soft = false, brief = 1, most = 40 } = {}) {
  const q = R.begin({ dice: die(seed), soft, brief }), dt = 1 / 60, on: string[] = []; let t = 0, a = 0
  for (; t < most && !q.ready && !R.gone(q); t += dt) { a += dt * rounds * 2 * Math.PI; on.push(...R.stir(q, dt, t > rests ? null : leads ? R.leads(q, a) : [Math.cos(a) * wide, Math.sin(a) * wide])) }
  return { q, t, on, skill: R.worth(q), times: (e: string) => on.filter((v) => v === e).length }
}
// Honey along a way: at(u) says where, in so many seconds.
const pours = (at: (u: number) => number[], { soft = false, brief = 1, sec = R.HONEY.pours } = {}) => { const q = R.begin({ dice: die(5), soft, brief }); R.fill(q); for (let t = 0; t < 12 && q.honey.left > 0; t += 1 / 60) R.sweetens(q, 1 / 60, at(Math.min(1, t / sec))); for (let t = 0; t < 1; t += 1 / 60) R.sweetens(q, 1 / 60); return q }

describe('Sever: the porridge, the rules', () => {
  it('gets thick when he stirs and drives through what swells, slowly or quickly', () => {
    for (const seed of [5, 77, 901, 4242, 31]) for (const rounds of [0.7, 1.25, 2.2]) { const { q, t, times, skill } = stirs({ seed, rounds }); expect([seed, rounds, skill, q.burnt <= R.BURNT[0], times('all'), times('ready')]).toEqual([seed, rounds, 1, true, 1, 1]); expect(t).toBeGreaterThan(7); expect(t).toBeLessThan(13); expect(times('sighs')).toBeGreaterThan(0) }
  })
  it('catches where he never comes by: a little when he only goes round, much when he stays in the middle, and he cannot burn for ever', () => {
    for (const seed of [5, 77, 901]) { const round = stirs({ seed, leads: false }), middle = stirs({ seed, leads: false, wide: 35 }); expect(round.times('bursts')).toBeLessThan(middle.times('bursts')); expect([round.skill >= 0, middle.skill < 0]).toEqual([true, true]) }
    const left = stirs({ rests: 4.2, most: 90 }); expect(left.q.burnt).toBeGreaterThan(R.BURNT[1]); expect(left.skill).toBeLessThan(0); expect(left.t).toBeLessThan(60)
  })
  it('shows in every bowl what has caught, also when no spoon has scraped it up: nothing for a good hand, crumbs for a small mistake, and nearly all of it when he has left it alone', () => {
    const good = stirs(), some = stirs({ rests: 99, leads: false }), much = stirs({ leads: false, wide: 35 }), left = stirs({ rests: 4.2, most: 90 }), list = [good, some, much, left].map((v) => R.brown(v.q)); expect(list[0]).toBe(0); expect(list[1]).toBeGreaterThan(0.04)
    for (let i = 1; i < 4; i++) expect(list[i]).toBeGreaterThan(list[i - 1]! * 1.8); expect(R.gone(left.q)).toBe(true); expect(list[3]).toBeGreaterThan(0.6)
  })
  it('is done when it is done: bubbles that still swell as the spoon stands only sink, and spoil nothing any more', () => {
    // He goes round well, and rests shortly before the end: so some of them are still there when it is thick.
    let seen = 0; for (const [seed, rest] of [[5, 0.85], [901, 0.85], [4242, 0.85], [5, 0.92]] as const) {
      const q = R.begin({ dice: die(seed) }); let a = 0; for (let t = 0; t < 40 && !q.ready; t += 1 / 60) { a += 0.13; R.stir(q, 1 / 60, q.thick > rest ? [Math.cos(a) * 40, Math.sin(a) * 40] : R.leads(q, a)) }
      const had = q.burnt, left = q.domes.filter((o: any) => !(o.gone > 0)).length, on: string[] = []; for (let t = 0; t < 4; t += 1 / 60) on.push(...R.stir(q, 1 / 60)); seen += left; expect([seed, rest, q.ready, on.includes('bursts'), q.burnt, q.domes.length]).toEqual([seed, rest, true, false, had, 0])
    }
    expect(seen).toBeGreaterThan(4)
  })
  it('leaves him time for every bubble: more than a second from the first sign until it bursts', () => {
    const q = R.begin({ dice: die(5) }), born = new Map<any, number>(), ages: number[] = []; for (let t = 0, a = 0; t < 14; t += 1 / 60) { a += 0.13; R.stir(q, 1 / 60, [Math.cos(a) * 30, Math.sin(a) * 30]); for (const o of q.domes) { if (!born.has(o)) born.set(o, t); if (o.u > 1 && !o.hit && !o.told) { o.told = true; ages.push(t - born.get(o)!) } } }
    expect(ages.length).toBeGreaterThan(2); expect(Math.min(...ages)).toBeGreaterThan(1.2)
  })
  it('splashes over the rim as long as it is thin and he is much too wild, and never any more when it is thick', () => {
    const wild = stirs({ rounds: 3.4, wide: 114, leads: false }); expect(wild.on).toContain('slops'); expect(wild.q.slopped).toBeGreaterThan(R.SLOPPED[1]); expect(wild.skill).toBeLessThan(0); expect(stirs({ rounds: 1.5, wide: 100 }).on).not.toContain('slops')
    const q = R.begin({ dice: die(5) }); let a = 0; for (let t = 0; t < 6.5; t += 1 / 60) { a += 0.12; R.stir(q, 1 / 60, [Math.cos(a) * 90, Math.sin(a) * 90]) } const had = q.slopped; for (let t = 0; t < 1.5; t += 1 / 60) { a += 0.36; R.stir(q, 1 / 60, [Math.cos(a) * 114, Math.sin(a) * 114]) } expect(q.slopped).toBe(had)
  })
  it('gets heavier: the same thumb moves the spoon the later the thicker it is', () => {
    const lags = (thick: number) => { const q = R.begin({ dice: die(5) }); q.thick = thick; q.spoon.x = q.spoon.z = 0; const [x] = R.follow(q, 1 / 60, [60, 0]); return x as number }, list = [0, 0.3, 0.6, 1].map(lags); for (let i = 1; i < 4; i++) expect(list[i]).toBeLessThan(list[i - 1]!)
  })
  it('keeps what is in the pot, and every number is one', () => {
    const { q } = stirs({ rounds: 2.6, wide: 110, leads: false }); for (const a of [q.u, q.v, q.c, q.h, q.s, q.b, q.f]) expect([...R.IN].every((n: number) => Number.isFinite(a[n]))).toBe(true)
    const mean = (a: Float32Array) => [...R.IN].reduce((t: number, n: number) => t + a[n]!, 0) / R.IN.length; expect(mean(q.h)).toBeCloseTo(0, 1); expect(mean(q.c)).toBeCloseTo(1, 1); expect(Math.hypot(q.spoon.x, q.spoon.z)).toBeLessThan(R.WIDE)
  })
  it('does nothing as long as he does nothing: no corn falls, nothing burns', () => { const q = R.begin({ dice: die(5) }); for (let t = 0; t < 30; t += 1 / 30) R.stir(q, 1 / 30, null); expect([q.corn, q.thick, q.burnt, q.ready]).toEqual([0, 0, 0, false]) })
  it('has honey all over it after a spiral, and only a puddle when he holds still; what falls beside the bowl is lost', () => {
    const good = pours(R.spiral), still = pours(() => [0, 0]), beside = pours(() => [150, 0]); expect(good.honey.bare).toBeLessThan(R.BARE[0]); expect(still.honey.bare).toBeGreaterThan(R.BARE[1]); expect([good.honey.left, good.honey.lost, +beside.honey.lost.toFixed(3)]).toEqual([0, 0, 1])
    expect([R.worth(good), R.worth(still) < 1, R.worth(beside) < 1]).toEqual([1, true, true])
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand', () => {
    for (const o of [{ leads: false, wide: 20 }, { rounds: 3.4, wide: 114, leads: false }, { rests: 4.2, most: 90 }]) expect(stirs({ ...o, soft: true }).skill).toBeGreaterThanOrEqual(0)
    const a = stirs(), b = stirs({ brief: 0.45 }); expect(b.skill).toBe(1); expect(b.t).toBeLessThan(a.t * 0.75)
  })
})
inTheGame('porridge', { sec: [13, 27], lines: 6 })
