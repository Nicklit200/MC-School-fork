import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import { LOW, NEAR, TALL, stop, stuffOf } from '../../sever/cover.js'
// @ts-ignore: plain JS game module
import { FIRST, POST, TOLD_SENTRY, createTrail } from '../../sever/sentry.js'
// @ts-ignore: plain JS game module
import { HEROES, duel, many, yard } from '../../sever/tools/postduel.js'

// Shoot-outs with the sentries: the rules, without a picture and without the game. How it goes in the real game is in severPostPlay.test.ts.
const box = (x: number, z: number, hw: number, hd: number, h: number, more = {}) => ({ x, z, hw, hd, c: 1, s: 0, h, ...more })
const at = (x: number, z: number, l = 0) => ({ x, z, l })
// The hero stands at nought, the one who shoots eight metres away.
const gun = at(0, 8), he = at(0, 0), ends = (world: any, up = false, b = he, a = gun) => { const q = stop(world, a, b, up); return q ? +q.far.toFixed(1) : null }

describe('Sever: what stops a bullet', () => {
  it('everything from half a metre on, as long as he is right behind it, and nothing of it while he looks over it', () => {
    for (const h of [0.5, 0.78, 0.86, 1, 1.3]) {
      const w = yard([box(0, 0.8, 1, 0.24, h)])
      expect([ends(w), ends(w, true)], 'height ' + h).toEqual([expect.closeTo(8 - 0.8 - 0.24, 0), null])
    }
    expect(ends(yard([box(0, 0.8, 1, 0.24, 0.4)])), 'a kerb').toBeNull()
    // A cleft and a pond are 0.05 high for everybody who walks.
    expect(ends(yard([box(0, 3, 3, 1, 0.05)]))).toBeNull()
    expect([LOW, TALL]).toEqual([0.5, 1.3])
  })
  it('a wall and a car stop it always, wherever they stand', () => {
    for (const z of [0.9, 4, 7]) { const w = yard([box(0, z, 2, 0.3, 1.45)]); expect([ends(w), ends(w, true)]).toEqual([expect.any(Number), expect.any(Number)]) }
  })
  it('bags help whoever is right behind them: neither somebody far behind, nor the one whose barrel looks over them', () => {
    expect(NEAR).toBe(2.2)
    expect(ends(yard([box(0, 2.2, 1, 0.24, 0.8)]))).toBeCloseTo(5.6, 0)
    expect(ends(yard([box(0, 3, 1, 0.24, 0.8)])), 'three metres behind it').toBeNull()
    // His own bags, and both before the same wall: it belongs to the one who stands nearer to it.
    expect(ends(yard([box(0, 7.2, 1.2, 0.24, 0.8)]))).toBeNull()
    const both = yard([box(0, 1.5, 1.2, 0.24, 0.8)])
    expect([!!stop(both, at(0, 2.3), he), !!stop(both, he, at(0, 2.3))]).toEqual([false, true])
  })
  it('behind a trunk he is hidden until he leans out of it, and a trunk that stands between them stops everything', () => {
    const tree = (x: number, z: number) => yard([], [{ t: 'oak', x, z, r: 0.5, size: 1, l: 0 }] as any)
    expect([!!ends(tree(0, 0.8)), !!ends(tree(0, 0.8), true)]).toEqual([true, false])
    expect([!!ends(tree(0, 4)), !!ends(tree(0, 4), true)]).toEqual([true, true])
    expect(!!ends(tree(0, 7.2)), 'his own').toBe(false)
    expect(!!ends(tree(0.6, 0.8)), 'beside him').toBe(false)
  })
  it('knows the things that come and go, and that a bicycle, a fire and another storey are none', () => {
    const thing = (t: string, more = {}) => yard([], [{ t, x: 0, z: 0.9, r: 0.6, size: 1, l: 0, ...more }] as any)
    for (const t of ['rock', 'ore', 'coal', 'titan', 'crate', 'cache', 'barrel']) expect(!!ends(thing(t)), t).toBe(true)
    for (const t of ['bike', 'fire', 'bush', 'stick', 'sign', 'print', 'friend']) expect(!!ends(thing(t)), t).toBe(false)
    expect(!!ends(thing('container', { r: 0, hw: 1.3, hd: 2.8 }), true)).toBe(true)
    expect(!!ends(thing('rock', { l: 1 }))).toBe(false)
    expect(ends(yard([]), false, at(0, 0, 1)), 'from one storey to another').toBe(0)
  })
  it('says where he has to go down, and where a wall is high enough to stand', () => {
    const down = (h: number, d = 0.8) => stop(yard([box(0, d, 1, 0.24, h)]), gun, he)?.down
    expect([down(0.8), down(1.45), down(2.6)]).toEqual([true, true, false])
    expect(stop(yard([box(0, 4, 1, 0.24, 1.45)]), gun, he)?.down, 'a car far before him').toBe(false)
  })
  it('knows what flies when it is hit', () => {
    expect(['crate', 'car', 'rock', 'oak'].map((t) => stuffOf({ t }))).toEqual(['wood', 'iron', 'stone', 'wood'])
    expect([stuffOf({ stuff: 'sand' }), stuffOf({ name: 'desk' }), stuffOf(null)]).toEqual(['sand', 'wood', 'stone'])
  })
})

describe('Sever: where somebody was a moment ago', () => {
  it('remembers a good half second', () => {
    const t = createTrail()
    for (let i = 0; i <= 60; i++) t.put(i / 60, i, -i)
    expect([t.was(1).x, t.was(0.6).x, t.was(0.6).z]).toEqual([60, 36, -36])
    t.clear(); t.put(5, 1, 2)
    expect([t.was(4.6).x, t.was(4.6).z]).toEqual([1, 2])
  })
})

describe('Sever: the beat of a shoot-out', () => {
  // Everything that happens in a fight, with its time.
  const heard = (o: any, H: any = HEROES.his) => {
    const list: [number, number, string][] = [], was = new Map(), two = { turns: 0 }
    let hp = H.hp
    const r = duel(H, { ...o, watch(_: any, foes: any[], t: number, s: any) {
      foes.forEach((f, i) => { if (was.get(i) !== f.do && f.hp > 0) { was.set(i, f.do); list.push([+t.toFixed(3), i, f.do || 'waits']) } })
      two.turns = Math.max(two.turns, foes.filter((f) => f.hp > 0 && (f.do === 'lift' || f.do === 'burst')).length)
      // A blow with the butt takes less than a bullet.
      if (s.hp < hp) { list.push([+t.toFixed(3), -1, hp - s.hp > 15 ? 'hit' : 'butt']); hp = s.hp }
    } })
    return { r, list, two }
  }
  const only = (list: any[], what: string, i?: number) => list.filter((v) => v[2] === what && (i === undefined || v[1] === i)).map((v) => v[0])
  it('he comes up, one long burst, then he goes down and loads; half a second later it is the turn of the next one', () => {
    const { list } = heard({ n: 2, manner: 'hides', cover: true, long: 8, seed: 5 }), ups = only(list, 'lift'), bursts = only(list, 'burst'), loads = only(list, 'load')
    expect(bursts[0] - ups[0]).toBeCloseTo(POST.lift, 1)
    expect(loads[0] - bursts[0]).toBeCloseTo(POST.n * POST.every, 1)
    expect(ups[1] - loads[0]).toBeCloseTo(POST.gap, 1)
    expect(new Set(list.filter((v) => v[2] === 'lift').slice(0, 2).map((v) => v[1])).size).toBe(2)
    expect(POST.n * POST.every).toBeCloseTo(1.68, 2)
  })
  it('never two of them have him at once, no burst hits him twice, and none before the row has come up to him', () => {
    for (const n of [1, 2, 3]) for (const [manner, cover] of [['stand', false], ['strafe', false], ['stand', true], ['charge', true]] as [string, boolean][]) for (let seed = 1; seed < 14; seed++) {
      const { list, two } = heard({ n, manner, cover, seed, long: 40 }), name = [n, manner, seed].join(' ')
      expect(two.turns, name).toBeLessThan(2)
      let since = -9, hits = 0
      for (const [t, , what] of list) { if (what === 'burst') { since = t; hits = 0 } else if (what === 'hit' && t - since < 1.8) { hits++; expect(t - since, name).toBeGreaterThanOrEqual(POST.beside) } }
      expect(hits, name).toBeLessThan(2)
    }
  })
  it('the first one of his life takes more time for everything', () => {
    const { list } = heard({ n: 1, first: true, manner: 'hides', cover: true, long: 7, seed: 5 })
    expect(only(list, 'burst')[0] - only(list, 'lift')[0]).toBeCloseTo(0.7, 1)
    expect([FIRST.hp, FIRST.beside, FIRST.load, FIRST.every]).toEqual([90, 1.1, 3, POST.every])
    // And as long as he is there nobody else fires, whoever is awake.
    const q = heard({ n: 3, first: true, manner: 'hides', cover: true, long: 9, seed: 5 })
    expect(new Set(q.list.filter((v) => v[2] === 'lift' && v[0] < only(q.list, 'lift')[0] + 5).map((v) => v[1])).size).toBe(1)
  })
  it('whoever does not see him for five seconds comes to look for him, one of them and not all', () => {
    const { list } = heard({ n: 3, manner: 'hides', cover: true, long: 14, seed: 9 }), seeks = only(list, 'seek')
    expect(seeks[0]).toBeGreaterThan(POST.seek - 0.1)
    expect(seeks[0]).toBeLessThan(POST.seek + 2)
    let most = 0
    duel(HEROES.his, { n: 3, manner: 'hides', cover: true, long: 9, seed: 9, watch: (_: any, foes: any[]) => { most = Math.max(most, foes.filter((f) => f.do === 'seek' || f.do === 'stare').length) } })
    expect(most).toBe(1)
  })
  it('he fires at where he has seen him last, and not at where he has crept to', () => {
    let where = 99, sees = false, far = 0
    duel(HEROES.his, { n: 1, manner: 'hides', cover: true, long: 4.6, seed: 4, eyes: 1.15, watch(_: any, foes: any[], t: number, s: any) {
      // He has looked out once, and then he creeps four metres to the side, out of his eyes.
      if (t < 0.05) foes[0].spot = { x: 0, z: 0, l: 0 }
      if (t > 0.3) s.x = Math.min(4, s.x + 0.1)
      sees ||= foes[0].sees
      if (foes[0].do === 'burst') { where = Math.min(where, Math.hypot(foes[0].spot.x, foes[0].spot.z)); far = Math.max(far, Math.hypot(s.x - foes[0].spot.x, s.z - foes[0].spot.z)) }
    } })
    expect([sees, where < 0.5, far > 3.5], where + ' ' + far).toEqual([false, true, true])
  })
  it('a burst has the same number of bullets however fast the pictures come', () => {
    for (const dt of [1 / 20, 1 / 30, 1 / 60, 1 / 120]) {
      let most = 0, from = 0, to = 0
      duel(HEROES.his, { n: 1, manner: 'hides', cover: true, long: 3.4, seed: 4, dt, watch(_: any, foes: any[], t: number) { if (foes[0].do === 'burst') { from ||= t; most = Math.max(most, foes[0].fired) } else if (foes[0].do === 'load') to ||= t } })
      expect([most, Math.abs(to - from - POST.n * POST.every) < dt * 2], 'at ' + dt).toEqual([POST.n, true])
    }
  })
  it('the first body stops the bullet, whoever it is', () => {
    const r = duel(HEROES.his, { n: 1, manner: 'stand', long: 3.2, seed: 2, crowd: [{ x: 0, z: 4, hp: 400, speed: 0 }] })
    expect(r.hits).toBe(0)
    expect(duel(HEROES.his, { n: 1, manner: 'stand', long: 3.2, seed: 2 }).hits).toBe(1)
    // A weak one that stands there is mown down.
    expect(duel({ ...HEROES.his, sure: () => 0 }, { n: 1, manner: 'stand', long: 3.2, seed: 2, crowd: [{ x: 0, z: 4, hp: 60, speed: 0 }] }).crowd).toBe(1)
  })
  it('the last one of them is told of, and a fight without a scratch counts more', () => {
    const end = (seed: number, manner: string, cover: boolean) => duel(HEROES.his, { n: 1, manner, cover, seed }).end
    expect(end(3, 'pre', true)).toEqual({ big: 'Ни одной пули', more: 30 })
    expect(end(3, 'stand', false)).toEqual({ big: '', more: 0 })
  })
  it('says what he has to know in one line', () => {
    for (const t of TOLD_SENTRY) { expect(t.length).toBeLessThanOrEqual(48); expect(t).not.toMatch(/[—–]/) }
  })
})

// Each of them many times over: what it costs him, and how long it takes. The designer's own table is in check50/cover/PLAN_THUMB.json.
describe('Sever: shoot-outs by the thousand', () => {
  const N = 150, run = (H: any, o: any, seed = 21) => many(H, { long: 60, ...o }, N, seed), { his, legs5, green } = HEROES, open = { cover: false }, behind = { cover: true }
  it('behind something, with a thumb that lets go when it bangs, he loses next to nothing', () => {
    expect(run(his, { ...behind, n: 2 }).lost).toBeLessThan(5)
    const slow = run(his, { ...behind, n: 2, react: [0.7, 1] })
    expect([slow.lost > 8, slow.lost < 60], 'a slow thumb pays: ' + slow.lost).toEqual([true, true])
    // Somebody who has just begun, with a plain pistol and without the roll, beats two.
    expect(run(green, { ...behind, n: 2 }).won).toBeGreaterThan(0.95)
  })
  it('nothing but the first bullet tells him, and whoever runs for cover then gets there', () => {
    // Every shot of four out of five has to go beside him, also when his own gun was still going off. away: metres to the block.
    for (const H of [his, green]) for (const away of [1, 2, 3]) for (const shoots of [false, true]) {
      let fine = 0
      for (let i = 0; i < 60; i++) fine += +(duel(H, { manner: 'flees', cover: true, away, shoots, long: 3.2, seed: 100 + i }).hits === 0)
      expect(fine / 60, [away, shoots].join(' ')).toBeGreaterThan(0.8)
    }
    // Out in the open it costs him no more than a third of his health, as long as he runs when they fall.
    expect(run(his, { ...open, manner: 'rhythm', long: 30 }).lost).toBeLessThan(115 / 3)
  })
  it('in the open and with the button held it costs a third of his health against one, and walking sideways a fifth', () => {
    expect(run(his, { ...open, manner: 'stand' }).lost).toBeGreaterThan(115 / 3)
    for (const H of [his, legs5]) expect(run(H, { ...open, manner: 'strafe', long: 30 }).lost).toBeGreaterThan(115 / 5)
    // With trained legs and every set of clothes it is still too dear to be a habit.
    for (const guard of [0.17, 0.41, 0.66]) expect(run({ ...his, guard }, { ...open, manner: 'strafe', long: 30 }).hits, 'hits at ' + guard).toBeGreaterThan(1)
  })
  it('whoever never lets go still wins behind something, and pays for it', () => {
    const one = run(his, { ...behind, manner: 'stand' }), three = run(his, { ...behind, manner: 'stand', n: 3 })
    expect([one.won > 0.95, one.lost > 8, one.lost < 30]).toEqual([true, true, true])
    expect([three.won > 0.8, three.lost > 30]).toEqual([true, true])
  })
  it('whoever runs around the bags while he loads finds him with the magazine in his hand', () => {
    const q = run(his, { ...behind, manner: 'charge' })
    expect([q.won, q.lost < 6, q.sec < 8]).toEqual([1, true, true])
    expect(run(HEROES.machete, { ...behind, manner: 'charge' }).won).toBe(1)
    expect(run(his, { ...behind, manner: 'charge', n: 2 }).lost).toBeGreaterThan(8)
  })
})
