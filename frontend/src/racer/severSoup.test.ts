import { describe, expect, it, vi } from 'vitest'
import { inTheGame } from './severCook'
import { onlyTaps } from './severTaps'
// @ts-ignore: plain JS game module
import * as S from '../../sever/dishes/soup.js'
// @ts-ignore: plain JS game module
import * as W from '../../sever/dishes/swirl.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 90000, hookTimeout: 60000 })

const die = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, DT = 1 / 60
// All of them are in the pot. He goes for the soft ones with so many millimetres a second, after waiting for a while. Until none is left.
function presses({ seed = 5, speed = 520, waits = 0, soft = false, brief = 1, most = 60 } = {}) {
  const q = S.begin({ dice: die(seed), soft, brief }), on: any[] = []; for (const c of q.cubes) S.falls(q, c); let t = 0, p = [70, 50]
  for (; t < most && q.phase === 'crush'; t += DT) { const g = t > waits && speed ? S.next(q, p) : null; if (g) { const d = Math.hypot(g[0] - p[0]!, g[1] - p[1]!) || 1, k = Math.min(1, (speed * DT) / d); p = [p[0]! + (g[0] - p[0]!) * k, p[1]! + (g[1] - p[1]!) * k] } on.push(...S.crushes(q, DT, speed ? p : null)); if (q.spoon) p = [p[0]! * 0.9 + q.spoon.x * 0.1, p[1]! * 0.9 + q.spoon.z * 0.1] }
  return { q, t, on, skill: S.worth(q), count: (e: string) => on.filter((v) => v[0] === e).length }
}
// One cube alone in the pot, soft or hard, somewhere.
const alone = (x: number, z: number, done: number) => { const q = S.begin({ dice: die(5) }); q.cubes.splice(1); S.falls(q, q.cubes[0]); Object.assign(q.cubes[0], { x, z, done, takes: 999 }); return { q, c: q.cubes[0] } }
const goes = (q: any, from: number[], to: number[], sec: number) => { const on: any[] = []; for (let t = 0; t <= sec; t += DT) { const u = Math.min(1, t / sec); on.push(...S.crushes(q, DT, [from[0]! + (to[0]! - from[0]!) * u, from[1]! + (to[1]! - from[1]!) * u])) } return on }

describe('Sever: the pumpkin soup, the rules', () => {
  it('is smooth when he squashes every cube as soon as it is soft', () => {
    for (const seed of [5, 77, 901, 4242, 31]) { const { q, t, skill, count } = presses({ seed }); expect([seed, skill, count('bursts'), count('falls'), q.phase, q.lost]).toEqual([seed, 1, q.cubes.length, 0, 'smooth', 0]); expect(t).toBeGreaterThan(3.5); expect(t).toBeLessThan(11) }
    // Slowly as well, and he may look at it for three seconds.
    expect(presses({ speed: 220 }).skill).toBe(1); expect(presses({ waits: 3 }).skill).toBe(1)
  })
  it('splits the pumpkin with one strong pull, and with a weak one bit by bit', () => {
    const pull = (px: number, far: number) => { const h = S.wedge(), t = { down: true, hit: true, x: 300, y: 100 }, on: string[] = []; let sec = 0; for (; t.y < 100 + far && !h.split; sec += DT) { on.push(...S.splits(h, DT, t)); t.hit = false; t.y += px * DT } for (let i = 0; i < 12; i++) on.push(...S.splits(h, DT, t)); return { h, on, sec } }
    const strong = pull(1500, 130), slow = pull(260, 170); expect([strong.on, slow.on]).toEqual([['bites', 'splits'], ['bites', 'splits']]); expect(strong.sec).toBeLessThan(0.15); expect(slow.sec).toBeGreaterThan(0.45); expect(pull(260, 80).h.split).toBe(false)
    // One stroke as a thumb makes it without thinking: a third of the glass in a fifth of a second.
    expect(pull(700, 140).h.split).toBe(true)
    // It stays where it is when he lets go, and goes on from there. Nothing happens without his thumb, and nothing when he goes up.
    const { h } = pull(260, 80), was = h.u; expect(was).toBeGreaterThan(0.4); for (let i = 0; i < 60; i++) expect(S.splits(h, DT, { down: false })).toEqual([]); expect(h.u).toBe(was); const t = { down: true, hit: true, x: 300, y: 250 }; for (let i = 0; i < 20; i++) { S.splits(h, DT, t); t.hit = false; t.y -= 6 } expect(h.u).toBe(was); const on: string[] = []; for (let i = 0; i < 60; i++) { t.y += 5; on.push(...S.splits(h, DT, t)) } expect([on, h.split]).toEqual([['splits'], true]); expect(S.splits(h, DT, t)).toEqual([])
    // Whoever only taps on it gets through as well, with the third tap. To hold the thumb there does nothing.
    const tap = (w: any, sec: number, had: string[] = []) => { for (let t2 = 0; t2 < sec; t2 += DT) had.push(...S.splits(w, DT, { down: true, hit: !t2, x: 300, y: 200 })); for (let i = 0; i < 20; i++) had.push(...S.splits(w, DT, { down: false })); return had }, w = S.wedge(); expect([tap(w, 0.1), tap(w, 0.1), w.split, tap(w, 0.1), w.split]).toEqual([['bites'], [], false, ['splits'], true]); const held = S.wedge(); expect([tap(held, 1), held.u]).toEqual([[], 0])
  })
  it('pushes before it whatever the spoon meets, and a soft one gives way at the wall, on whichever side', () => {
    for (let a = 0; a < 6.2; a += 0.7) { const { q, c } = alone(40 * Math.cos(a), 40 * Math.sin(a), 1.1), on = goes(q, [0, 0], [170 * Math.cos(a + 0.15), 170 * Math.sin(a + 0.15)], 0.6).map((e) => e[0]); expect([a, on.includes('meets'), on.includes('bursts'), c.gone, q.phase]).toEqual([a, true, true, true, 'smooth']) }
    // In the middle of the pot nothing squeezes it: it only goes along.
    const { q, c } = alone(0, 0, 1.1); goes(q, [-60, 0], [20, 0], 0.5); expect([c.gone, c.press]).toEqual([false, 0]); expect(c.x).toBeGreaterThan(40)
  })
  it('withstands him as long as it is hard: it knocks at the wall and is gone from under his spoon', () => {
    const { q, c } = alone(70, 0, 0.3), on = goes(q, [0, 0], [170, 4], 1.2).map((e) => e[0]); expect([on.includes('knocks'), on.includes('slips'), on.includes('bursts'), c.gone]).toEqual([true, true, false, false]); expect(c.press).toBeLessThanOrEqual(S.PRESS.hard + 1e-6); expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(W.WALL)
  })
  it('squashes one after the other when he runs along the wall, and neighbours go with it', () => {
    const q = S.begin({ dice: die(5) }); q.cubes.splice(6); for (const c of q.cubes) S.falls(q, c); q.cubes.forEach((c: any, i: number) => Object.assign(c, { x: 124 * Math.cos(i * 0.62), z: 124 * Math.sin(i * 0.62), done: 1.1, takes: 999 })); const on: any[] = []; for (let a = -0.5; a < 3.6; a += 0.05) on.push(...S.crushes(q, DT, [126 * Math.cos(a), 126 * Math.sin(a)])); const rows = on.filter((e) => e[0] === 'bursts').map((e) => e[2]); expect(rows).toEqual([1, 2, 3, 4, 5, 6]); expect(q.phase).toBe('smooth')
    const two = S.begin({ dice: die(5) }); two.cubes.splice(2); for (const c of two.cubes) S.falls(two, c); two.cubes.forEach((c: any, i: number) => Object.assign(c, { x: 124 * Math.cos(i * 0.28), z: 124 * Math.sin(i * 0.28), done: 1.1, takes: 999 })); const first = goes(two, [60, 0], [170, -3], 0.5).filter((e) => e[0] === 'bursts'); expect(first.length).toBe(2)
  })
  it('gives way in a whole heap as well, and when he has squeezed it half way and stays there', () => {
    const heap = (to: number[], hold: number) => { const q = S.begin({ dice: die(5) }), at = [[-122, 0], [-118, -36], [-118, 36], [-86, -18], [-86, 18], [-52, 0]]; q.cubes.splice(6); for (const c of q.cubes) S.falls(q, c); q.cubes.forEach((c: any, i: number) => Object.assign(c, { x: at[i]![0], z: at[i]![1], done: 1.1, takes: 999 })); return [...goes(q, [40, 0], to, 0.35), ...goes(q, to, to, hold)].filter((e) => e[0] === 'bursts').length }
    // They lie before the wall, one before the other, and his spoon does not come to the last row at all.
    for (const to of [[-100, 0], [-130, 0]]) expect(heap(to, 1), 'to ' + to).toBeGreaterThanOrEqual(3)
    const { q, c } = alone(100, 0, 1.1); goes(q, [20, 0], [95, 0], 0.3); expect(c.press).toBeGreaterThan(0); goes(q, [95, 0], [95, 0], 0.6); expect(c.gone).toBe(true)
    // A hard one does not, however long he stays, and in the middle of the pot not even a soft one: there it only goes along.
    const hard = alone(100, 0, 0.3); goes(hard.q, [20, 0], [95, 0], 0.3); goes(hard.q, [95, 0], [95, 0], 2); expect(hard.c.gone).toBe(false)
    const free = alone(30, 0, 1.1); for (let t = 0; t < 4; t += DT) S.crushes(free.q, DT, [50 * Math.cos(t * 4), 50 * Math.sin(t * 4)]); expect(free.c.gone).toBe(false)
  })
  it('falls apart by itself when it has been in there for too long, and one or two of them are no great harm', () => {
    const none = presses({ speed: 0 }); expect([none.q.phase, none.count('falls'), none.count('bursts'), none.skill]).toEqual(['smooth', none.q.cubes.length, 0, -1]); expect(none.t).toBeGreaterThan(9); expect(none.t).toBeLessThan(18)
    const late = presses({ waits: 9.8 }); expect(late.q.lost).toBeGreaterThan(0); expect(late.q.lost).toBeLessThan(late.q.cubes.length); const q = S.begin({ dice: die(5) }); q.lost = 1; expect(S.worth(q)).toBe(1); q.lost = 3; expect(S.worth(q)).toBe(0); q.lost = 6; expect(S.worth(q)).toBeLessThan(0)
  })
  it('colours the pot with what has run out of them, no more and no less, and nothing leaves it', () => {
    const q = S.begin({ dice: die(77) }); for (const c of q.cubes) S.falls(q, c); for (const c of q.cubes) expect(Math.hypot(c.x, c.z)).toBeLessThan(W.WALL - 40)
    for (let t = 0; t < 14 && q.phase === 'crush'; t += DT) { S.crushes(q, DT, [150 * Math.cos(t * 7), 150 * Math.sin(t * 5.3)]); const sum = q.b.reduce((a: number, v: number) => a + v, 0); expect(sum).toBeLessThanOrEqual(q.ran * 1.001 + 1e-3); for (const c of S.left(q)) { expect(Number.isFinite(c.x + c.z + c.yaw)).toBe(true); expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(W.WALL) } if (q.spoon) expect(Math.hypot(q.spoon.x, q.spoon.z)).toBeLessThanOrEqual(W.WALL) }
    expect(q.crushed).toBeGreaterThan(8); for (let t = 0; t < 2; t += DT) S.crushes(q, DT, null); expect(W.SQUARES.every(([n]: number[]) => Number.isFinite(q.b[n!]) && q.b[n!] >= 0)).toBe(true)
  })
  it('costs nothing the first time, whatever he does, and goes faster for a trained hand', () => {
    for (const o of [{ speed: 0 }, { waits: 12 }]) expect(presses({ ...o, soft: true }).skill).toBeGreaterThanOrEqual(0)
    const a = presses(), b = presses({ brief: 0.45 }); expect(b.skill).toBe(1); expect(b.t).toBeLessThan(a.t * 0.82); expect(b.q.cubes.length).toBeLessThan(a.q.cubes.length)
    // Every one of them is good for as long as before.
    const until = (brief: number) => { const r = presses({ brief, speed: 0 }); return r.on.filter((e) => e[0] === 'falls').length && r.t }; expect(until(0.4)).toBeGreaterThan(S.SOFT.holds)
  })
})
inTheGame('soup', { sec: [9, 26], lines: 5, more: ({ opens, play, good, now, pan, quit }) => {
  it('shows him the bowl of the spoon while he presses: what he sees of it is where it is', () => {
    opens(3); play(good, 30, () => pan()?.q.phase === 'crush' && pan().q.crushed > 0); const { spoon, brew } = pan(), at = new (spoon.g.position.constructor)(); let low = 0
    play(good, 3, () => { const v = pan(); if (v?.q.phase === 'crush' && v.q.spoon) low = Math.min(low, spoon.g.getWorldPosition(at).y - brew.m.getWorldPosition(at.clone()).y); return false }); expect(low).toBeLessThan(0); expect(low).toBeGreaterThan(-0.02); now(); quit()
  })
} })
// What he taps on is the first soft one he sees.
onlyTaps('soup', 24, ({ k }) => { const { q, brew } = k.cook, c = q.cubes.find((v: any) => v.in && !v.gone && S.isSoft(v)), g = brew.m.parent; if (!c) return null; const [x, y] = k.pixels(g.localToWorld(g.position.clone().set(c.x / 1000, brew.deep, c.z / 1000))); return [x, y + 20] })
