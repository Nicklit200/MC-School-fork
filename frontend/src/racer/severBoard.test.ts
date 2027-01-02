// Those who jump on to «Гром»: crouch, leap, hold on, beat and pull, and how the driver gets rid of them.
import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import { AGAIN, GATES, POSTS, LEAP, SLOTS, WEIGHT, aboard, lead, many, scraper, shootable } from '../../sever/boarders.js'
// @ts-ignore: plain JS game module
import { THINGS, widthAt } from '../../sever/crowd.js'
// @ts-ignore: plain JS game module
import { CAR, ROADS, RUN, canShoot, finishRun, left, startRun, stepRun } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { break8 } from '../../sever/ramming.js'
// @ts-ignore: plain JS game module
import { go } from '../../sever/tools/robot.js'

const { hospital, city, air } = ROADS as any, cars = [hospital, city, air], breathe = () => new Promise((ok) => setTimeout(ok))
// A road to the hospital without a crowd and without anything on it. Whoever is needed is put there by hand.
const empty = (kit: object = {}, hp = 100, more: object = {}) => {
  const run = Object.assign(startRun({}, hospital, false, 7, { by: 'grom', car: { hp, kit }, ...more }) as any, { next: Infinity, foes: [], near: [], things: [], m: LEAP.first + 20 })
  run.board.gap = 0
  return run
}
const add = (run: any, x: number, away: number, look = 'walker', more: object = {}) => {
  const n = run.foes.length, f = { id: 'f' + n, n, look, do: 'stand', x, z: run.m + away, side: 1, vx: 0, state: 'hidden', hit: false, aim: null, t: 0, r: CAR.touch, v: 1, wake: 0, deaf: true, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0, ...more } as any
  run.foes.push(f); run.near.push(f)
  return f
}
const thing = (run: any, k: string, x: number, away: number) => { const o = { k, x, z: run.m + away, w: (THINGS as any)[k].w, d: (THINGS as any)[k].d, high: (THINGS as any)[k].high, hit: false, bumped: false, turn: 0, n: 0 } as any; run.things.push(o); run.things.sort((a: any, b: any) => a.z - b.z); return o }
const until = (run: any, done: () => any, input: any = {}, sec = 20) => { const log: any[] = []; for (let t = 0; t < sec && run.state === 'run' && !done(); t += RUN.step) log.push(...stepRun(run, input)); return log }
const steps = (run: any, sec: number, input: any = {}) => until(run, () => false, input, sec)
const names = (log: any[]) => log.map((e) => e.t).filter((t) => !['seen', 'laid', 'heard'].includes(t))
// So many of them hang on that side already, and no more come.
const hung = (run: any, s: number, n = 1) => { const l: any[] = []; for (let i = 0; i < n; i++) { const f = add(run, run.x + s * (CAR.touch + 0.3), 0, 'walker', { state: 'seen' }); Object.assign(f, { board: 'on', do: 'cling', side: s, slot: [1, 2, 0][i], t: 0, beat: WEIGHT.first, hit: true }); run.board.on[s].push(f); l.push(f) } run.board.gap = 1e9; return l }

describe('who jumps on to the car', () => {
  it('presses himself down first, leaps, and holds on to its side', () => {
    for (const s of [-1, 1]) {
      const run = empty(), f = add(run, s * 2.8, 40), log = until(run, () => aboard(run, s).length)
      expect(names(log)).toEqual(['crouch8', 'leap8', 'aboard'])
      expect([f.do, f.side, f.slot, log.at(-1).side, many(run), aboard(run, -s).length]).toEqual(['cling', s, 1, s, 1, 0])
      // He can be seen doing it: a third of a second down there, and about as long in the air.
      expect(LEAP.sign + LEAP.air).toBeGreaterThan(0.6)
      // And there he is, at its side, wherever it goes.
      steps(run, 1, { dir: -s })
      expect(Math.abs(f.x - run.x)).toBeCloseTo(1.02, 1)
      expect(run.m - f.z).toBeCloseTo(1.26 - SLOTS[1], 1)
      expect([run.hp, run.killed]).toEqual([100, []])
    }
  })

  it('misses a car that turns away from him in the last moment, and is run over by one that turns to him', () => {
    const meet = (dir: number) => { const run = empty(), f = add(run, 3.4, 40), log = until(run, () => f.board === 'leap'); run.vx = dir * 7; log.push(...steps(run, 1, { dir })); return [names(log), run.killed.length, run.car.hp, many(run)] }
    expect([meet(-1), meet(1)]).toEqual([[['crouch8', 'leap8', 'missed8'], 0, 100, 0], [['crouch8', 'leap8', 'knock8'], 1, 100, 0]])
  })

  it('is never a big one, never stands too far away, and never more than three hang on one side', () => {
    const one = (x: number, look = 'walker') => { const run = empty(); add(run, x, 40, look); return names(steps(run, 2.4)) }
    expect([one(2.6, 'heavy').includes('crouch8'), one(LEAP.reach + 0.6).includes('crouch8'), one(2.6).includes('aboard')]).toEqual([false, false, true])
    const run = empty()
    hung(run, 1, 3)
    run.board.gap = 0
    add(run, 2.6, 30)
    expect(names(steps(run, 1.6)).filter((t) => t === 'crouch8')).toEqual([])
  })

  it('leaves the car alone at the beginning of the road and at its end, and comes more often further on', () => {
    const gaps = [0.2, 0.9].map((u) => { let sum = 0; for (let seed = 1; seed < 20; seed++) { const run = empty({}, 100, {}); run.m = hospital.length * u; for (let i = 0; i < 3; i++) add(run, 2.6, 30 + i); until(run, () => run.board.gap > 0, {}, 3); sum += run.board.gap } return sum / 19 })
    expect(gaps[1]).toBeLessThan(gaps[0])
    const run = empty()
    run.m = 20
    add(run, 2.6, 30)
    expect(names(steps(run, 1.5)).includes('crouch8')).toBe(false)
  })
})

describe('what they do to the car', () => {
  it('each of them beats on the tin, and plates take half of it', () => {
    const lost = (kit: object) => { const run = empty(kit); hung(run, 1); hung(run, -1); const log = steps(run, 4.5), n = log.filter((e) => e.t === 'bang8'); expect(n.every((e) => Math.abs(e.side) === 1 && e.n > 0)).toBe(true); return [n.length, +(100 - run.car.hp).toFixed(2)] }
    const [n, bare] = lost({})
    expect([n, bare]).toEqual([6, +(6 * WEIGHT.dent).toFixed(2)])
    expect(lost({ plates: 1 })).toEqual([6, +(bare / 2).toFixed(2)])
  })

  it('on one side they tip it over, the more of them the sooner, and as many on both sides hold each other', () => {
    const time = (n: number, more = 0) => { const run = empty({}, 1e6); hung(run, 1, n); if (more) hung(run, -1, more); const t = run.t, log = until(run, () => run.wreck || run.t > t + 24, {}, 30); return [names(log).includes('tipped'), run.t - t] as [boolean, number] }
    const [one, two, three] = [time(1), time(2), time(3)]
    expect([one[0], two[0], three[0], time(2, 2)[0]]).toEqual([true, true, true, false])
    expect([one[1] > 12, one[1] < 18, two[1] > 7, two[1] < 11, three[1] > 5, three[1] < 8], [one, two, three].join(' | ')).toEqual(Array(6).fill(true))
  })

  it('pull it to their side and take a little of its speed', () => {
    const go3 = (n: number) => { const run = empty({}, 1e6); if (n) hung(run, 1, n); const m = run.m; steps(run, 3); return [run.x, run.m - m] }
    const [x0, m0] = go3(0), [x3, m3] = go3(3)
    expect([x0, x3 > 2, m3 < m0 * 0.96, m3 > m0 * 0.85]).toEqual([0, true, true, true])
  })

  it('overturned it is broken: who hung below is dead, he climbs out and goes on on foot, and nobody hangs there any more', () => {
    const run = empty({}, 80), l = hung(run, -1, 3), log = until(run, () => run.wreck)
    expect([log.at(-1).t, log.at(-1).side, run.car.hp, run.wreck.tip, run.killed]).toEqual(['tipped', -1, 0, -1, l.map((f) => f.id)])
    const rest = until(run, () => run.by === 'foot', {}, 6)
    expect([names(rest).at(-1), run.by, run.board, run.hp, run.state]).toEqual(['alight', 'foot', null, 100, 'run'])
    steps(run, 1)
    expect(run.m).toBeGreaterThan(150)
    // They count for the road, and the car needs the workshop.
    const s: any = {}, before = left(s, hospital).reduce((a: number, b: number) => a + b, 0)
    run.state = 'done'
    expect([finishRun(s, run).killed, before - left(s, hospital).reduce((a: number, b: number) => a + b, 0)]).toEqual([3, 3])
  })
})

describe('how he gets rid of them', () => {
  it('leads them close past a wreck: it takes them along, the car gets nothing of it, and they are dead', () => {
    for (const s of [-1, 1]) for (const k of ['wreck', 'tree', 'barrier'].filter((v) => (THINGS as any)[v]?.high)) {
      const run = empty(), l = hung(run, s, 3), o = thing(run, k, 0, 9)
      // Three of them draw it to that side.
      o.x = s * (o.w + 1.9)
      const log = steps(run, 1), torn = log.filter((e) => e.t === 'torn8')
      expect([torn.length, torn.every((e) => e.side === s && e.o === o && e.thing === k), many(run), run.car.hp], k).toEqual([3, true, 0, 100])
      expect(run.killed.slice().sort()).toEqual(l.map((f) => f.id).sort())
      expect(names(log)).not.toContain('scrape')
    }
  })

  it('not on the other side, not too far away, and not by something low', () => {
    const past = (x: number, k = 'wreck', s = 1) => { const run = empty({}, 1e6); hung(run, s); const o = thing(run, k, 0, 30); o.x = x; steps(run, 1.9); return many(run) }
    const w = (THINGS as any).wreck.w
    expect([past(w + 1.3), past(-w - 1.3), past(w + 0.9 + WEIGHT.scrape + 0.9), past(w + 1.3, 'wreck', -1)]).toEqual([0, 1, 1, 1])
    const low = Object.keys(THINGS).find((k) => !(THINGS as any)[k].high && (THINGS as any)[k].w < 1.5)!
    expect(past((THINGS as any)[low].w + 1.2, low)).toBe(1)
  })

  it('what bursts under the bonnet takes along who hangs in front, and everybody on the side where it stood', () => {
    const run = empty({ ram: 1 }, 1e6), r = hung(run, 1, 3), l = hung(run, -1, 3)
    thing(run, 'crates', 0.3, 30)
    const log = steps(run, 1.5)
    expect(names(log)).toContain('burst8')
    expect([aboard(run, 1).length, aboard(run, -1).length]).toEqual([0, 2])
    expect(run.killed.slice().sort()).toEqual([...r.map((f) => f.id), l[2].id].sort())
  })

  it('fire from the pipes throws all of them off, one after the other, and nobody leaps at it', () => {
    const run = empty({ turbo: 1 }, 1e6)
    hung(run, 1, 3); hung(run, -1, 2)
    const log = steps(run, 0.6, { boost: true })
    expect([log.filter((e) => e.t === 'shed8').length, many(run), run.killed.length]).toEqual([5, 0, 5])
    run.board.gap = 0
    add(run, 2.6, 36)
    expect(names(until(run, () => run.car.boost <= 0.2, {}, break8.FIRE)).includes('aboard')).toBe(false)
  })

  it('out of the window he shoots who hangs there, first on the side where more of them are, and nobody else', () => {
    const run = empty({}, 1e6), r = hung(run, 1, 3), l = hung(run, -1, 1), far = add(run, 0.4, 30, 'walker', { state: 'seen' })
    expect([canShoot(run, far), canShoot(run, r[0]), canShoot(run, l[0])]).toEqual([false, true, true])
    const order: any[] = [], shoot = (f: any) => { run.wait = 0; return stepRun(run, { shoot: f.id, armed: 9 }).filter((e: any) => ['shot', 'hit8', 'miss'].includes(e.t)).map((e: any) => [e.t, e.id]) }
    // A pistol has to hit him twice, a shotgun once.
    for (let i = 0; i < 4; i++) {
      const f = shootable(run)!
      order.push(f)
      run.punch = ITEMS[i < 2 ? 'pistol' : 'shotgun'].dmg
      if (i < 2) { expect(shoot(f)).toEqual([['hit8', f.id]]); expect([f.board, shootable(run), run.wait]).toEqual(['on', f, AGAIN]) }
      expect(shoot(f)).toEqual([['shot', f.id]])
      expect([f.state, f.board, run.killed.includes(f.id)]).toEqual(['down', '', true])
    }
    // The window is at the front: from there to the back, and the other side as soon as as many hang there.
    expect(order).toEqual([r[2], r[0], expect.anything(), expect.anything()])
    expect(new Set(order)).toEqual(new Set([...r, ...l]))
    expect([many(run), shootable(run), run.shots]).toEqual([0, null, 6])
  })

  it('beside spikes nobody holds out for long, but at the boot there are none', () => {
    const run = empty({ spikes: 1 }, 1e6), l = hung(run, 1, 3)
    steps(run, WEIGHT.spikes + 0.3)
    expect(aboard(run, 1)).toEqual([l[1]])
  })

  it('the next thing that would take them along is known on each side', () => {
    const run = empty(), a = thing(run, 'wreck', 0.4, 24)
    thing(run, 'wreck', -5, 90)
    // Right before him: whoever hangs on his right is taken along when he passes it on its left, and the other way round.
    expect([scraper(run, 1), scraper(run, -1), lead(run)]).toEqual([a, a, 0])
    run.board.on[1].push({ slot: 0 }); expect(lead(run)).toBe(-1)
    run.board.on[-1].push({ slot: 0 }, { slot: 1 }); expect(lead(run)).toBe(1)
    run.board.on[-1].length = 0; run.x = 0.4 - THINGS.wreck.w - 1.5; expect(lead(run)).toBe(0)
    // No room between it and the edge, or too far to the side to get there in time.
    run.x = 0; a.x = CAR.side - 0.5; expect([scraper(run, -1), scraper(run, 1)]).toEqual([null, null])
    a.x = 0.4; a.hit = true
    expect(scraper(run, 1)).toBe(null)
  })
})

describe('the roads for the car', () => {
  it('have most of what is high in the middle of the way, every two seconds, something along both edges, and room to get through', () => {
    for (const road of cars) for (const back of [false, true]) for (const seed of [1, 2, 3, 4]) {
      const run = startRun({}, road, back, seed, { by: 'grom', car: { hp: 100, kit: {} } }) as any, name = [road.id, back, seed].join(' ')
      for (const s of [-1, 1]) {
        const l = run.things.filter((o: any) => o.high && o.x * s > 1.5).map((o: any) => o.z)
        let gap = 0
        for (let i = 1; i < l.length; i++) gap = Math.max(gap, l[i] - l[i - 1])
        expect([l.length > road.length / 110, gap < POSTS[1] * 2.2], name + ' ' + s + ' ' + Math.round(gap)).toEqual([true, true])
      }
      // Whoever has one of them on him never waits long for the next thing.
      const mid = run.things.filter((o: any) => o.high && Math.abs(o.x) < 8), z = mid.map((o: any) => o.z)
      for (let i = 1; i < z.length; i++) expect(z[i] - z[i - 1], name).toBeLessThan(GATES[1] + 2)
      expect([z[0] < 125, z.at(-1)! > road.length - CAR.quiet * 0.8 - GATES[1] - 2], name).toEqual([true, true])
      // And past each of them there is room for the car.
      for (const o of run.things.filter((q: any) => q.gate)) {
        const row = run.things.filter((q: any) => q.high && Math.abs(q.z - o.z) < 5), W = widthAt(road, o.z, CAR.side) - 0.5
        let free = 0
        for (let x = -W; x <= W; x += 0.1) if (row.every((q: any) => Math.abs(x - q.x) > q.w + 0.9)) free += 0.1
        expect(free, name + ' ' + o.k).toBeGreaterThan(5)
      }
      for (const o of run.things) expect(Math.abs(o.x), name).toBeLessThan(widthAt(road, o.z, CAR.side) + 1)
      expect(run.things.every((o: any, i: number) => o.n === i && (!i || run.things[i - 1].z <= o.z)), name).toBe(true)
    }
  })

  it('nobody is stuck behind something that stands at the edge, neither in the car nor on foot', () => {
    for (const by of ['grom', 'foot']) for (const s of [-1, 1]) {
      const run = Object.assign(startRun({}, hospital, false, 7, { by, car: { hp: 100, kit: {} } }) as any, { next: Infinity, foes: [], near: [], things: [], m: 140 }), w = THINGS.wreck.w, W = widthAt(hospital, 170, run.feel.side), o = thing(run, 'wreck', s * (W - w * 0.6 - 0.2), 30)
      if (run.board) run.board.gap = 1e9
      run.x = s * W
      const log = until(run, () => run.m > o.z + 8, { dir: s }, 20)
      expect([run.m > o.z + 8, Math.abs(run.x) <= W + 0.2, names(log).filter((t) => t === 'crash8').length < 2], by + ' ' + s + ' ' + run.m.toFixed(0) + ' ' + run.x.toFixed(1)).toEqual([true, true, true])
    }
  })

  it('nobody jumps on a road that is free, and nobody on to a bicycle or on to him', () => {
    const s: any = { roads: { hospital: { dead: hospital.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) } } }
    expect([(startRun(s, hospital, false, 3, { by: 'grom', car: { hp: 100, kit: {} } }) as any).board || null, (startRun({}, ROADS.town, false, 3, { by: 'moto' }) as any).board || null, (startRun({}, hospital, false, 3, { by: 'foot' }) as any).board || null]).toEqual([null, null, null])
  })

  it('somebody who drives gets there, somebody who only holds one finger down does not', async () => {
    const share = async (road: any, more: object, N = 10) => { let ok = 0; for (let seed = 1; seed <= N; seed++, await breathe()) { const { run } = go(road, { seed, by: 'grom', car: { hp: 100, kit: {} }, ...more }); ok += run.by === 'grom' && run.state === 'done' ? 1 : 0 } return ok / N }
    for (const dir of [0, -1, 1]) expect(await share(hospital, { dir }, 4), 'dir ' + dir).toBe(0)
    expect(await share(hospital, { kind: 'normal' })).toBeGreaterThan(0.45)
    expect(await share(hospital, { kind: 'good' })).toBeGreaterThan(0.65)
  }, 120000)
})
