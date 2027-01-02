import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
// @ts-ignore: plain JS game module
import * as S from '../../sever/dishes/skewer.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, DT = 1 / 60
// He throws them react seconds after their lower side is golden, crushes the berries one after the other, and throws them once more wait seconds after the juice has become a sauce.
// fast: how quick his flick is. Until all of it is ready, or he has given up.
function cooks({ seed = 5, react = 0.2, wait = 0.2, fast = 1200, soft = false, brief = 1, crushes = true, most = 60 } = {}) {
  const q = S.begin({ dice: die(seed), soft, brief }), on: string[] = []; let t = 0, since = 0, good = 0, pause = 0.5, last = false
  for (; t < most; t += DT) {
    const now = S.fry(q, DT); on.push(...now.map((e: any) => e[0])); if (last && !q.flying) break; if (q.phase === 'gone') break
    if (q.phase === 'meat' && !q.flying) { since = S.below(q) >= S.RIPE ? since + DT : 0; if (since > react) { S.toss(q, fast); since = 0 } }
    if (q.phase === 'brown') S.pour(q)
    if (q.phase === 'berries' && crushes && (pause -= DT) < 0) { const b = S.whole(q)[0]; if (b) { S.press(q, [b.x, b.z]); S.press(q, null); pause = 0.2 } }
    if (S.clings(q) && !q.flying && !last && (good += DT) > wait) { S.toss(q, fast); last = true }
  }
  return { q, t, on, skill: S.worth(q), faults: S.faults(q) }
}
const volume = (q: any) => q.s.reduce((a: number, v: number) => a + v, 0) * S.CELL * S.CELL

describe('Sever: meat with berries, the rules', () => {
  it('is brown from all sides when he throws it in time, and he has time enough for that', () => {
    for (const seed of [5, 77, 901, 4242, 31]) {
      const a = cooks({ seed }); expect([seed, a.skill, a.faults]).toEqual([seed, 1, { black: 0, bitter: 0, raw: 0 }]); expect(a.t).toBeGreaterThan(8); expect(a.t).toBeLessThan(16)
      for (const p of a.q.meat) expect(p.sides.every((v: number) => v > 0.5)).toBe(true)
      // A second and a half too late is still right, four seconds are not.
      expect([seed, cooks({ seed, react: 1.5, wait: 1.5 }).skill]).toEqual([seed, 1]); expect(cooks({ seed, react: 4 }).skill).toBeLessThan(0)
    }
  })
  it('comes down on the palest side it has left, every piece of it, and no flick is lost', () => {
    const q = S.begin({ dice: die(77) }); let n = 0
    for (let t = 0; t < 12 && q.phase === 'meat'; t += DT) { S.fry(q, DT); if (q.flying || S.below(q) < S.RIPE) continue; const had = q.meat.map((p: any) => [...p.sides]); expect(S.toss(q, 1500)).toBe(true); expect(S.toss(q, 1500)).toBe(false); n++; q.meat.forEach((p: any, i: number) => { const least = Math.min(...had[i].filter((_: number, k: number) => k !== p.down)); expect(p.air.next).not.toBe(p.down); expect(had[i][p.air.next]).toBeLessThan(least + 0.12) }) }
    expect([n, q.phase]).toEqual([3, 'brown'])
  })
  it('only hops when his flick is too soft: it lies on the same side as before', () => {
    const q = S.begin({ dice: die(5) }); for (let t = 0; t < 1.5; t += DT) S.fry(q, DT); const down = q.meat.map((p: any) => p.down)
    expect(S.toss(q, 260)).toBe(true); expect(Math.max(...q.meat.map((p: any) => p.air.high))).toBeLessThan(0.03); for (let t = 0; t < 0.6; t += DT) S.fry(q, DT); expect([q.flying, q.meat.map((p: any) => p.down)]).toEqual([0, down])
    // The quicker he is the higher they fly, and none of them as high as his lamp.
    const high = [700, 1300, 2400, 9000].map((v) => { const r = S.begin({ dice: die(9) }); S.toss(r, v); return Math.max(...r.meat.map((p: any) => p.air.high)) }); expect(high[0]).toBeGreaterThan(0.08); expect(high[1]).toBeGreaterThan(high[0]!); expect(high[3]).toBe(high[2]); expect(high[3]).toBeLessThan(0.25)
  })
  it('stays in the pan, and no piece lies in another one', () => {
    for (const seed of [5, 901, 31]) {
      const q = S.begin({ dice: die(seed) }); let n = 0
      for (let t = 0; t < 14; t += DT) { S.fry(q, DT, [Math.cos(t * 2), Math.sin(t * 3)]); if (!q.flying && t > n * 1.4) { n++; S.toss(q, 900 + 300 * (n % 3)) } if (q.flying) continue; for (const p of q.meat) { expect(Math.hypot(p.x, p.z)).toBeLessThan(S.FLOOR - 18); for (const v of q.meat) if (v !== p) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeGreaterThan(S.ROOM * 0.55) } }
    }
  })
  it('smokes, burns and is taken off the fire when nobody throws it', () => {
    const { q, t, on, skill } = cooks({ react: 99 }); expect([q.phase, on.at(-1), skill, q.throws]).toEqual(['gone', 'gone', -1, 0]); expect(t).toBeLessThan(20); expect(q.black).toBeGreaterThan(S.BLACK[1])
  })
  it('crushes every berry his spoon has touched, however quick it is, and the heat does what he leaves', () => {
    const made = () => { const r = S.begin({ dice: die(5) }); S.pour(r); for (let t = 0; t < 2.2; t += DT) S.fry(r, DT); return r }
    const q = made(); expect(S.whole(q).length).toBe(S.BERRY.many); for (const b of q.berries) expect(Math.hypot(b.x, b.z)).toBeLessThanOrEqual(S.FLOOR)
    S.press(q, [-130, 0]); S.press(q, [130, 0]); expect(S.whole(q).every((b: any) => Math.abs(b.z) >= S.BERRY.press)).toBe(true); expect(S.whole(q).length).toBeLessThan(S.BERRY.many)
    // He taps the glass once and nothing else: within ten seconds all of them have given way.
    const none = cooks({ crushes: false }); expect(none.on.filter((e) => e === 'bursts').length).toBe(S.BERRY.many); expect(none.on).toContain('thick'); expect(none.t).toBeGreaterThan(cooks().t + 3)
  })
  it('keeps the juice in the pan: it runs around the meat and boils down to what it has to be', () => {
    const q = S.begin({ dice: die(5) }); S.pour(q); for (let t = 0; t < 2; t += DT) S.fry(q, DT); q.on = false; for (const b of S.whole(q)) S.press(q, [b.x, b.z]); for (let t = 0; t < 2; t += DT) S.fry(q, DT, [Math.sin(t * 5), 0])
    expect(volume(q) / (S.BERRY.many * S.BERRY.juice)).toBeCloseTo(1, 2); expect(q.s.every((v: number) => Number.isFinite(v) && v >= -1e-5)).toBe(true); for (let n = 0; n < S.N * S.N; n++) if (q.wall[n]) expect(q.s[n]).toBe(0)
    q.on = true; for (let t = 0; t < 4 && q.thick < 1; t += DT) S.fry(q, DT); expect([q.phase, q.thick]).toEqual(['sauce', 1]); expect(volume(q) / (S.BERRY.many * S.BERRY.juice)).toBeCloseTo(S.SAUCE.left, 1)
  })
  it('gets bitter when the sauce boils on for too long, and in the end it is black', () => {
    expect(cooks({ wait: 3 }).skill).toBe(1); const late = cooks({ wait: 5.4 }); expect(late.q.bitter).toBeGreaterThan(S.BITTER[0]); expect(late.skill).toBeLessThan(1); const never = cooks({ wait: 99 }); expect([never.q.phase, never.skill < 0]).toEqual(['gone', true])
    // The meat has its sauce only after that last throw.
    expect(cooks().q.meat.every((p: any) => p.coat === 1)).toBe(true); expect(never.q.meat.some((p: any) => p.coat)).toBe(false)
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand', () => {
    for (const o of [{ react: 99 }, { react: 5 }, { wait: 99 }, { fast: 100 }]) expect(cooks({ ...o, soft: true }).skill).toBeGreaterThanOrEqual(0)
    const a = cooks(), b = cooks({ brief: 0.45 }); expect(b.skill).toBe(1); expect(b.t).toBeLessThan(a.t * 0.72)
    // But he has as long as before to see that it is time: from golden to dark.
    const late = (brief: number) => { let r = 0; while (cooks({ brief, react: r }).skill === 1 && r < 9) r += 0.25; return r }; expect(late(0.4)).toBeGreaterThanOrEqual(late(1) - 0.3); expect(late(1)).toBeGreaterThan(1.5)
  })
  it('knows a flick from everything else his thumb does: one flick, one throw', () => {
    const h = S.grip(), t = { down: true, hit: true, x: 400, y: 300 }, moves = (dx: number, dy: number, sec: number) => { const n = Math.round(sec / DT); let fast = 0, times = 0; for (let i = 0; i < n; i++) { t.x += dx / n; t.y += dy / n; S.hold(h, DT, t); t.hit = false; if (h.fast) { fast = h.fast; times++ } } return [times, Math.round(fast)] }
    S.hold(h, DT, t); t.hit = false
    // Up within a tenth of a second, and his thumb goes on a long way after that.
    const [n, fast] = moves(0, -170, 0.16); expect(n).toBe(1); expect(fast).toBeGreaterThan(S.GOOD); expect(moves(0, -60, 0.1)[0]).toBe(0)
    // Down again and up: the next one. Aside or slowly up only leans the pan.
    moves(0, 120, 0.2); expect(moves(0, -150, 0.15)[0]).toBe(1); moves(0, 130, 0.3); expect(moves(200, -30, 0.15)[0]).toBe(0); expect(h.lean[0]).toBeGreaterThan(0.8); expect(moves(0, -60, 1.2)[0]).toBe(0)
    expect(Math.hypot(...(h.lean as [number, number]))).toBeLessThanOrEqual(1.001); S.hold(h, DT, { down: false }); expect([h.held, h.lean]).toEqual([false, [0, 0]])
  })
})
inTheGame('skewer', { sec: [10, 26], lines: 6, more: ({ opens, play, good, idle, now, pan, put }) => {
  it('tells him before every throw why he throws, and the line is gone as soon as they fly', () => {
    opens(3); const said: string[] = []; let late = 0
    play(good, 40, () => { const q = pan()?.q, bar = now()?.el.querySelector('.line'), l = bar?.classList.contains('on') ? bar.textContent : ''; if (q?.phase !== 'meat') return true; if (l && /росьте|раз/.test(l) && said.at(-1) !== l) said.push(l); if (q.flying && q.throws && l) late++; return false })
    expect(said.slice(0, 2)).toEqual(['Пора! Подбросьте: смахните вверх', 'Ещё раз: бока пока сырые']); expect(said.length).toBeGreaterThanOrEqual(pan().q.throws); expect(new Set(said).size).toBe(said.length); expect(late).toBeLessThan(4)
  })
  it('crushes the berry that lies right under his thumb, and one tap is enough for each', () => {
    opens(3); play(good, 40, () => pan()?.q.phase === 'berries'); play(idle, 1.3); let taps = 0; const left = () => pan()?.q.berries.filter((b: any) => b.whole).length, all = left()
    while (pan()?.q.phase === 'berries' && left() && taps < 14) { const { k } = now(), q = pan().q, b = q.berries.find((v: any) => v.whole), c = pan().pan, was = left(), [x, y] = k.pixels(c.localToWorld(c.position.clone().set(b.x / 1000, 0.013, b.z / 1000))); put('pointerdown', [x, y]); play(idle, 0.07); put('pointerup', [x, y]); play(idle, 0.2); taps++; expect([b.i, b.whole, left() < was]).toEqual([b.i, false, true]) }
    expect(all).toBeGreaterThan(8); expect(taps).toBeLessThanOrEqual(all); expect(left() || 0).toBe(0)
  })
} })
