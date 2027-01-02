import { describe, expect, it, vi } from 'vitest'
// @ts-ignore: plain JS game module
import { ITEMS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { STEPS } from '../../sever/data.js'
// @ts-ignore: plain JS game module
import { BITE, RIDE, ROADS, RUN, canShoot, fair, feelOf, finishRun, firstLock, foesOf, isClear, isRun, lockOf, opensWith, left, progressOf, returned, startRun, stepRun, total, trip, widened } from '../../sever/roads.js'
// @ts-ignore: plain JS game module
import { NARROW, PATTERN_NAMES, THINGS, widthAt } from '../../sever/crowd.js'
// @ts-ignore: plain JS game module
import { go } from '../../sever/tools/robot.js'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

const { bor, quarry, depot, farm, hospital, town } = ROADS as any, runs = (Object.values(ROADS) as any[]).filter(isRun), sum = (l: number[]) => l.reduce((a, b) => a + b, 0)
// Hundreds of whole runs in one go: between them the one who counts the tests wants to be heard.
const breathe = () => new Promise((done) => setTimeout(done))
const everybody = (road: any) => road.groups.flatMap(foesOf), cleared = (...list: any[]) => Object.fromEntries(list.map((r) => [r.id, { dead: everybody(r) }]))
// A run without a crowd: whoever is needed is put into the field by hand.
function empty(road = bor, hero: object = {}, back = false) {
  const run = startRun({}, road, back, 7, hero)
  Object.assign(run, { next: Infinity, foes: [], near: [], things: [] })
  return run
}
function add(run: any, how: string, x: number, away: number, more: object = {}) {
  const n = run.foes.length, f = { id: 'f' + n, n, look: 'walker', do: how, x, z: run.m + away, side: 1, vx: 0, state: 'hidden', hit: false, aim: null, t: 0, r: RUN.touch, v: 1.5, wake: 10, deaf: false, turn: 0, closes: false, loud: false, close: false, gone: false, least: 9, fell: 0, from: 0, wide: 0, start: 0, ...more }
  run.foes.push(f)
  run.near.push(f)
  return f as any
}
const steps = (run: any, sec: number, input: any = {}) => { const log: any[] = []; for (let t = 0; t < sec && run.state === 'run'; t += RUN.step) log.push(...stepRun(run, typeof input === 'function' ? input(run) : input)); return log }

describe('Sever fields in the fog', () => {
  it('are wide open, long enough for a minute, and closed only by what grows at their edges', () => {
    expect(RUN.side * 2).toBeGreaterThanOrEqual(32)
    expect(runs.map((r) => r.by)).toEqual(['foot', 'moto', 'foot', 'cycle', 'car', 'moto', 'cycle', 'cycle', 'moto', 'moto', 'car', 'car'])
    for (const r of runs) {
      const sec = r.length / feelOf(r).speed
      // In the car everything goes by faster, and it cannot take so much of it.
      // The same for the roads that were made for a bicycle and are ridden with an engine now: they are over sooner.
      expect(sec, r.id).toBeGreaterThan(r.by === 'car' ? 26 : r.by === 'moto' ? 36 : 49)
      expect(sec, r.id).toBeLessThan(70)
      expect(widthAt(r, r.length / 2, RUN.side)).toBe(RUN.side)
      // He starts and arrives between the posts of a gate.
      expect(widthAt(r, r.length, RUN.side)).toBe(NARROW)
      // The four landmarks lie along the way, and everybody of the crowd is known.
      expect(r.groups.map((g: any) => g.at)).toEqual([...r.groups.map((g: any) => g.at)].sort((a, b) => a - b))
      expect(r.groups.at(-1).at).toBeLessThan(r.length - 30)
      for (const g of r.groups) for (const k of g.look) { expect(BITE[k], k).toBeGreaterThan(20); expect(BITE[k], k).toBeLessThan(60) }
      for (const [, , , kinds] of r.field) for (const k of kinds) expect(THINGS[k], k).toBeTruthy()
    }
    // The edge stops him softly, wherever he presses.
    const run = empty()
    steps(run, 8, { dir: 1 })
    expect(run.x).toBeCloseTo(RUN.side, 5)
    expect([run.hp, run.state]).toEqual([100, 'run'])
  })

  it('give him a little weight: half a second to get out of the way, and he slides on for a moment', () => {
    const run = empty()
    steps(run, 0.5, { dir: 1 })
    expect(run.x).toBeGreaterThan(1.8)
    expect(run.x).toBeLessThan(3)
    const at = run.x
    steps(run, 0.5)
    expect(run.x - at).toBeGreaterThan(0.4)
    expect(run.x - at).toBeLessThan(1.4)
    expect(run.vx).toBe(0)
    // A bicycle is faster and heavier.
    const ride = empty(depot), first = startRun({}, bor, false, 3, { quick: 1.25 })
    steps(ride, 0.4, { dir: 1 })
    expect([ride.m > 4, RIDE.speed > RUN.speed * 1.7, ride.x < 1.8]).toEqual([true, true, true])
    steps(first, 0.5, { dir: 1 })
    expect(first.x).toBeGreaterThan(at * 1.2)
  })

  it('are full: sixty and more in a run, a dozen in sight, never the same twice and always the same for one seed', async () => {
    const seen = new Set<string>(), names = new Set<string>()
    for (let seed = 1; seed <= 12; seed++) {
      await breathe()
      const { run, most } = go(bor, { kind: 'good', seed, hp: 1e5, max: 1e5 })
      expect(run.foes.length).toBeGreaterThanOrEqual(60)
      expect(run.foes.length).toBeLessThanOrEqual(120)
      expect(most).toBeGreaterThanOrEqual(8)
      expect(most).toBeLessThanOrEqual(RUN.most)
      seen.add(run.foes.map((f: any) => f.do[0] + f.z.toFixed(0)).join())
      run.song.forEach((n: string) => names.add(n))
      // Nobody waits in the last metres, and nobody stands beyond the edge.
      for (const f of run.foes) { expect(f.n).toBe(run.foes.indexOf(f)); if (f.state === 'hidden') expect(f.z).toBeLessThanOrEqual(bor.length - RUN.quiet) }
    }
    expect(seen.size).toBe(12)
    expect(names.size).toBeGreaterThanOrEqual(9)
    const twice = [1, 2].map(() => { const { run } = go(quarry, { seed: 5 }); return [run.m, run.x, run.hp, run.foes.length] })
    expect(twice[0]).toEqual(twice[1])
    // All kinds of trouble come up somewhere.
    for (const seed of [1, 2, 3, 4, 5, 6]) go(ROADS.oak, { seed, by: 'foot', hp: 1e5, max: 1e5 }).run.song.forEach((n: string) => names.add(n))
    // Four of them come only for a car, see severGrom.test.ts. Who rides has other company, see severChase.test.ts.
    for (const seed of [1, 2, 3]) go(town, { seed, by: 'grom', car: { hp: 100, kit: { ram: 1, plates: 1 } } }).run.song.forEach((n: string) => names.add(n))
    expect([...names].sort()).toEqual([...PATTERN_NAMES].sort())
  }, 60000)

  it('catch everybody who only runs on or holds one finger down', () => {
    for (const road of runs) {
      let through = 0
      for (const back of [false, true]) for (const dir of [0, -1, 1]) for (let seed = 1; seed <= 6; seed++) {
        const { run } = go(road, { dir, seed, back, armor: 17 }), name = `${road.id} ${back} ${dir} ${seed}`
        // On foot the first one who gets him is the last one.
        if (road.by === 'foot') expect([run.state, run.m < 100], name).toEqual(['lost', true])
        else if (run.state === 'done') through++
      }
      // A car breaks through the first ones and is stopped later. On two wheels few of them come, and once in many somebody is lucky.
      expect(through, road.id).toBeLessThanOrEqual(road.by === 'car' || road.by === 'foot' ? 0 : 2)
    }
  })

  it('are fair: nobody is caught without a fault of his own, who sees them all in time comes through without a scratch', async () => {
    for (const road of [bor, quarry]) {
      let ok = 0
      for (let seed = 1; seed <= 25; seed++, await breathe()) ok += go(road, { seed, react: 0.1, sees: 27, err: 0, kind: 'best' }).run.state === 'done' ? 1 : 0
      expect(ok, road.id).toBeGreaterThanOrEqual(24)
    }
    // A gap has to be wide enough, and near enough for the time that is left.
    const row = (from: number, to: number) => Array.from({ length: Math.round((to - from) / 1.2) + 1 }, (_, i) => ({ x: from + i * 1.2 }))
    expect(fair(0, [{ x: 0 }], 1)).toBe(true)
    expect(fair(0, row(-16, 16), 3)).toBe(false)
    const door = [...row(-16, 6), ...row(9.6, 16.8)]
    expect(fair(0, door, 2)).toBe(true)
    expect(fair(-12, door, 2)).toBe(false)
    expect(fair(-12, door, 3.2)).toBe(true)
  }, 60000)

  it('are as hard as they should be: the first one nine times out of ten, the next one three out of four, with a knife nine out of ten', async () => {
    const N = 50, share = async (road: any, o: object) => { let ok = 0; for (let seed = 1; seed <= N; seed++, await breathe()) ok += go(road, { seed, back: seed % 2 === 0, ...o }).run.state === 'done' ? 1 : 0; return ok / N }
    // Without a knife, without armour, without a gun: one touch and it is over.
    const first = await share(bor, { kind: 'normal' }), next = await share(quarry, { kind: 'normal' })
    expect(first).toBeGreaterThan(0.8)
    expect(next).toBeGreaterThan(0.6)
    expect(next).toBeLessThan(0.92)
    // The knife is worth it, and that of the army still more.
    const knife = await share(quarry, { kind: 'normal', knife: 1 }), army = await share(quarry, { kind: 'normal', knife: 2 })
    expect(knife).toBeGreaterThan(Math.max(0.84, next))
    expect(army).toBeGreaterThanOrEqual(knife)
    // Whoever looks where he runs gets there nearly always, whoever dreams hardly does.
    expect(await share(quarry, { kind: 'good' })).toBeGreaterThan(0.86)
    expect(await share(bor, { kind: 'sleepy' })).toBeLessThan(first - 0.25)
    expect(await share(quarry, { kind: 'sleepy' })).toBeLessThan(0.45)
  }, 240000)

  it('leave room between two of them: shoulder to shoulder, or wide enough for somebody who runs', () => {
    for (const road of [bor, quarry]) for (let seed = 1; seed <= 8; seed++) {
      const run = startRun({}, road, false, seed, { by: 'foot' }), from = new Set<any>()
      let traps = 0, pairs = 0
      for (let i = 0; i < 2600 && run.state === 'run'; i++) {
        run.mercy = 9
        for (const f of run.near) if (!from.has(f)) {
          from.add(f)
          if (f.do !== 'stand') continue
          // Who stands in one row with him, and nobody between the two of them.
          const row = run.near.filter((o: any) => o !== f && o.do === 'stand' && Math.abs(o.z - f.z) < 1.2).map((o: any) => Math.abs(o.x - f.x)).sort((a: number, b: number) => a - b)
          if (!row.length) continue
          pairs++
          if (row[0] > 1.9 && row[0] < 3.4) traps++
        }
        stepRun(run)
      }
      expect(pairs).toBeGreaterThan(8)
      expect(traps / pairs, road.id + seed).toBeLessThan(0.12)
    }
  })

  it('never send more than three of them after him at once on foot, two on the first road', () => {
    for (const [road, most] of [[bor, 2], [quarry, 3]] as const) for (let seed = 1; seed <= 6; seed++) {
      const run = startRun({}, road, false, seed, { by: 'foot' })
      let n = 0
      while (run.state === 'run') { run.mercy = 9; stepRun(run); n = Math.max(n, run.near.filter((f: any) => ['turn', 'hunt'].includes(f.do) && f.state === 'seen' && f.z > run.m).length) }
      expect(n, road.id).toBeLessThanOrEqual(most + 1)
      expect(n, road.id).toBeGreaterThan(0)
    }
  })
})

describe('Sever crowd', () => {
  it('turns round when it hears him, and comes', () => {
    const run = empty(), f = add(run, 'stand', 3, 20), log = steps(run, 2.5)
    expect(log.filter((e) => e.id === f.id).map((e) => e.t)).toEqual(['seen', 'wake', 'grab'])
    expect(f.do).toBe('hunt')
    expect(f.x).toBeLessThan(3)
    // Who hears nothing stays where he is.
    const deaf = empty(), g = add(deaf, 'stand', 3, 20, { deaf: true })
    expect(steps(deaf, 3.4).map((e) => e.t)).toEqual(['seen'])
    expect([g.x, deaf.hp]).toEqual([3, 100])
    // Unless he brushes past him.
    const near = empty(), h = add(near, 'stand', 1, 20, { deaf: true })
    expect(steps(near, 4).map((e) => e.t)).toEqual(['seen', 'grab', 'caught', 'lost'])
    expect(h.x).toBeLessThan(1)
    // And whoever has not noticed him when he is as good as there lets him pass: who comes for him he has seen in time.
    const late = empty(), d = add(late, 'stand', 2.5, RUN.settled - 0.5, { wake: 30 })
    expect(steps(late, 3).map((e) => e.t)).toEqual(['seen', 'past'])
    expect(d.do).toBe('stand')
  })

  it('can be heard before it is seen when it runs, and runs past somebody who swerves in time', () => {
    const run = empty(), f = add(run, 'charge', 4, 44, { v: 5, look: 'sprinter' }), log = steps(run, 1.4)
    expect(log.map((e) => e.t)).toEqual(['howl'])
    expect(f.state).toBe('hidden')
    expect(steps(run, 4).map((e) => e.t)).toEqual(['seen', 'grab', 'caught', 'lost'])
    const quick = empty()
    add(quick, 'charge', 0.5, 44, { v: 5, look: 'sprinter' })
    steps(quick, 6, (r: any) => ({ dir: r.foes[0].state === 'grab' ? 1 : 0 }))
    expect([quick.hp, quick.state]).toEqual([100, 'run'])
  })

  it('lies in the grass: a hand for his legs, or one of the dead who gets up', () => {
    const run = empty(), f = add(run, 'crawl', 0.4, 12)
    expect(steps(run, 2.4).map((e) => e.t)).toEqual(['seen', 'grab', 'caught', 'lost'])
    expect(f.hit).toBe(true)
    const next = empty(), g = add(next, 'lie', 6, 20, { wake: 12 })
    steps(next, 1.1)
    expect(g.do).toBe('lie')
    steps(next, 0.5)
    expect(g.do).toBe('rise')
    steps(next, 1.2)
    expect(g.do).toBe('hunt')
  })

  it('kills whoever it gets hold of, however healthy he is and whatever he wears', () => {
    for (const hero of [{}, { hp: 20 }, { hp: 200, max: 200 }, { hp: 100, armor: 90 }]) {
      const run = empty(bor, hero), f = add(run, 'stand', 0, 8, { deaf: true }), log = steps(run, 3)
      expect(log.map((e) => e.t)).toEqual(['seen', 'grab', 'caught', 'lost'])
      expect([run.state, run.hp, run.taken, log.at(-1).t]).toEqual(['lost', 0, f.id, 'lost'])
    }
    // Only what bursts beside him and what he stumbles over costs health, and that is never the end of a healthy man.
    expect(Math.max(...(Object.values(BITE) as number[])) * 0.3 + RUN.knock * 2).toBeLessThan(40)
  })

  it('catches him on the very last step as well', () => {
    const run = empty(bor)
    run.m = bor.length - 0.05
    add(run, 'hunt', 0, 0.05, { state: 'grab', aim: 0 })
    expect(stepRun(run).map((e: any) => e.t)).toEqual(['caught', 'lost'])
    expect(run.state).toBe('lost')
  })

  it('never lets him run through a zombie between two pictures', () => {
    const run = empty()
    add(run, 'stand', 0.1, 9, { deaf: true })
    let hurt = 0
    // Three pictures a second still touch.
    while (run.state === 'run' && run.m < 14) hurt += stepRun(run, {}, 0.35).filter((e: any) => e.t === 'caught').length
    expect(hurt).toBe(1)
  })

  it('lets a hero of iron health get up once', () => {
    const run = empty(bor, { hp: 5, max: 120, rise: true }), log: string[] = []
    add(run, 'stand', 0, 3, { deaf: true })
    log.push(...steps(run, 1).map((e) => e.t))
    expect([run.hp, run.state, run.mercy > 1]).toEqual([60, 'run', true])
    // Right behind that one stands the next: for a moment nobody touches him. The one after that has him.
    add(run, 'stand', run.x, 4, { deaf: true })
    add(run, 'stand', run.x, 22, { deaf: true })
    log.push(...steps(run, 6).map((e) => e.t))
    expect([run.hp, run.state]).toEqual([0, 'lost'])
    expect(log.filter((t) => ['caught', 'rise', 'lost'].includes(t))).toEqual(['caught', 'rise', 'caught', 'lost'])
  })

  it('is held off once with the knife, twice with that of the army, and only if he uses it in time', () => {
    const into = (stab: boolean, knife = 1) => {
      const run = empty(bor, { knife }), log: any[] = []
      for (const [i, z] of [6, 26, 46].entries()) add(run, 'stand', 0, z, { deaf: true, look: i ? 'medic' : 'walker' })
      log.push(...steps(run, 14, (r: any) => ({ stab: stab && r.held?.t > 0.4 })))
      return { run, log: log.filter((e) => ['held', 'stab', 'caught', 'lost'].includes(e.t)).map((e) => e.t + (e.left ?? '')) }
    }
    const saved = into(true)
    // The next one finds him without a knife.
    expect(saved.log).toEqual(['held', 'stab0', 'caught', 'lost'])
    expect([saved.run.hp, saved.run.knife, saved.run.killed]).toEqual([0, 0, ['f0']])
    const army = into(true, 2)
    expect(army.log).toEqual(['held', 'stab1', 'held', 'stab0', 'caught', 'lost'])
    expect([army.run.knife, army.run.killed]).toEqual([0, ['f0', 'f1']])
    // Too late: the knife is still in his hand, and that is all.
    const slow = into(false)
    expect(slow.log).toEqual(['held', 'caught', 'lost'])
    expect([slow.run.knife, slow.run.killed.length]).toEqual([1, 0])
    expect(into(true, 0).log).toEqual(['caught', 'lost'])
    // Free again he is as healthy as before.
    const one = empty(bor, { knife: 1, hp: 70 })
    add(one, 'stand', 0, 5, { deaf: true })
    steps(one, 3, (r: any) => ({ stab: r.held?.t > 0.4 }))
    expect([one.hp, one.state]).toEqual([70, 'run'])
    // In the grip nothing else moves, whatever he presses.
    const run = empty(bor, { knife: 1 })
    add(run, 'stand', 0, 5, { deaf: true })
    while (!run.held) stepRun(run)
    const at = [run.m, run.x]
    for (let i = 0; i < 30; i++) stepRun(run, { dir: 1, shoot: 'f0', armed: 6 })
    expect([run.m, run.x, run.shots]).toEqual([...at, 0])
  })

  it('takes its time over a bandage: he is half as fast as long as he puts it on, and is healed only at the end', () => {
    const run = empty(), go = (sec: number, input: object = {}) => { const log: string[] = []; for (let i = 0; i < Math.round(sec * 60); i++) log.push(...stepRun(run, i ? { ...input, heal: 0 } : input).map((e: any) => e.t)); return log }
    run.hp = 40
    const m0 = run.m
    go(1)
    const fast = run.m - m0, m1 = run.m
    expect([go(1.9, { heal: 25, long: 2 }), run.hp]).toEqual([['cure'], 40])
    // A little of it goes by until he has slowed down.
    expect((run.m - m1) / 1.9 / fast).toBeGreaterThan(0.48)
    expect((run.m - m1) / 1.9 / fast).toBeLessThan(0.62)
    // A second tap meanwhile changes nothing.
    expect(go(0.05, { heal: 25, long: 2 })).toEqual([])
    expect([go(0.1), run.hp, run.cure]).toEqual([['heal'], 65, null])
    go(1)
    const m2 = run.m
    go(1)
    expect(run.m - m2).toBeCloseTo(fast, 1)
    // To the side he gets as well, but not as quickly.
    const side = (input: object) => { const q = empty(); q.hp = 40; for (let i = 0; i < 60; i++) stepRun(q, { dir: 1, ...(i ? {} : input) }); return q.x }
    expect(side({ heal: 25, long: 2 }) / side({})).toBeGreaterThan(0.6)
    expect(side({ heal: 25, long: 2 }) / side({})).toBeLessThan(0.85)
    // The more it heals, the longer it takes.
    const kits = ['bandage', 'med', 'kit'].map((k) => ITEMS[k])
    expect(kits.map((k: any) => k.tend)).toEqual([2, 3, 4.5])
    expect(kits.map((k: any) => k.hp)).toEqual([25, 60, 120])
  })

  it('has the bandage torn off by whoever gets hold of him, and lets go of it himself for a shot: both times it is still his', () => {
    const held = empty(bor, { knife: 1 }), seen: string[] = []
    held.hp = 60
    add(held, 'stand', 0, 6, { deaf: true })
    for (let i = 0; i < 240 && !seen.includes('torn'); i++) seen.push(...stepRun(held, i ? {} : { heal: 25, long: 3 }).map((e: any) => e.t))
    expect([seen[0], seen.at(-1), seen.includes('heal'), held.cure, held.hp]).toEqual(['cure', 'torn', false, null, 60])
    const run = empty(bor), one = add(run, 'stand', 0, 12, { deaf: true })
    run.hp = 40
    stepRun(run, { heal: 25, long: 2 })
    steps(run, 0.4)
    const log = stepRun(run, { shoot: one?.id || 'f0', armed: 6 }).map((e: any) => e.t)
    expect([log.some((t: string) => t === 'shot' || t === 'miss'), run.cure, run.hp]).toEqual([true, null, 40])
    // He is at full speed again and can begin anew at once.
    expect(stepRun(run, { heal: 25, long: 2 }).map((e: any) => e.t)).toContain('cure')
  })

  it('leaves room for a bandage, one at a time and never more than he has room for', () => {
    const run = empty(), step = (input: object) => stepRun(run, input).map((e: any) => e.t)
    expect(step({ heal: 25 })).toEqual([])
    run.hp = 40
    expect(step({ heal: 25 })).toEqual(['heal'])
    expect(run.hp).toBe(65)
    // The next one has to wait a moment, so a nervous finger does not waste it.
    expect(step({ heal: 25 })).toEqual([])
    steps(run, RUN.salve + 0.1)
    expect(step({ heal: 60 })).toEqual(['heal'])
    expect(run.hp).toBe(100)
  })

  it('can be shot as long as it is seen, one round each, and the noise wakes the others', () => {
    const run = empty(), a = add(run, 'stand', 0, RUN.range + 1, { deaf: true }), b = add(run, 'stand', 6, RUN.range + 3, { deaf: true }), far = add(run, 'stand', -15, RUN.range + 14, { deaf: true })
    stepRun(run)
    expect(canShoot(run, a)).toBe(false)
    expect(stepRun(run, { shoot: a.id, armed: 6 }).some((e: any) => e.t === 'shot')).toBe(false)
    steps(run, 0.3)
    expect(stepRun(run, { shoot: a.id, armed: 0 }).some((e: any) => e.t === 'shot')).toBe(false)
    const log = stepRun(run, { shoot: a.id, armed: 6 }).map((e: any) => e.t + e.id)
    expect(log).toEqual(['shotf0', 'wakef1'])
    expect([a.state, b.do, far.do]).toEqual(['down', 'turn', 'stand'])
    // The gun has to get ready first.
    expect(stepRun(run, { shoot: b.id, armed: 5 }).some((e: any) => e.t === 'shot')).toBe(false)
    expect([run.shots, run.killed.length]).toEqual([1, 1])
    // A quiet one wakes nobody.
    const calm = empty(bor, { noisy: 5 }), c = add(calm, 'stand', 0, 10, { deaf: true }), d = add(calm, 'stand', 6, 12, { deaf: true })
    stepRun(calm)
    stepRun(calm, { shoot: c.id, armed: 6 })
    expect([c.state, d.do]).toEqual(['down', 'stand'])
  })
})

describe('Sever things in the field', () => {
  const put = (run: any, k: string, x: number, away: number) => { const o = { k, x, z: run.m + away, ...THINGS[k], high: THINGS[k].high || 0, hit: false, bumped: false, turn: 0, n: 0 }; run.things.push(o); return o }
  it('cost him a little health and half a second, once', () => {
    const free = empty(), run = empty()
    put(run, 'log', 0.3, 6)
    const log = steps(run, 3)
    steps(free, 3)
    expect(log.map((e) => [e.t, e.thing, e.high])).toEqual([['trip', 'log', false]])
    expect(run.hp).toBe(100 - RUN.knock)
    const lost = (free.m - run.m) / RUN.speed
    expect(lost).toBeGreaterThan(0.2)
    expect(lost).toBeLessThan(0.6)
    // It hurts, but it does not kill.
    const weak = empty(bor, { hp: 2 })
    put(weak, 'log', 0, 4)
    steps(weak, 2)
    expect([weak.hp, weak.state]).toEqual([1, 'run'])
  })
  it('have to be passed when they are high, and nobody gets stuck there', () => {
    for (const k of Object.keys(THINGS).filter((v) => THINGS[v].high)) for (const x of [-0.2, 0, 0.3]) for (const dir of [-1, 0, 1]) {
      const run = empty(), o = put(run, k, x, 8)
      let inside = false
      steps(run, 4, (r: any) => { inside ||= Math.abs(r.x - o.x) < o.w && Math.abs(r.m - o.z) < o.d; return { dir } })
      expect(inside, k).toBe(false)
      expect(run.m, k).toBeGreaterThan(17)
    }
  })
  it('never close the field, and turn round with him on the way back', () => {
    // What stands along the way of a ride belongs to that ride, see severChase.test.ts.
    for (const road of runs.filter((r) => ['foot', 'car'].includes(r.by))) for (let seed = 1; seed <= 5; seed++) {
      const there = startRun({}, road, false, seed), back = startRun({}, road, true, seed)
      // And what stands at the edge and in the middle for those who jump on to the car, see severBoard.test.ts.
      for (const run of [there, back]) run.things = run.things.filter((o: any) => !o.post && !o.gate)
      expect(there.things.length).toBeGreaterThan(20)
      for (const run of [there, back]) for (const o of run.things) { expect(Math.abs(o.x) + o.w).toBeLessThan(widthAt(road, o.z, RUN.side)); expect(o.z).toBeGreaterThan(14) }
      const a = there.things.map((o: any) => [o.k, +o.z.toFixed(3), +o.x.toFixed(3)].join()), b = back.things.map((o: any) => [o.k, +(road.length - o.z).toFixed(3), +(-o.x).toFixed(3)].join()).reverse()
      if (road.by === 'foot') expect(b).toEqual(a)
      // For the car some of it has made room for what stands right in its way on that ride. All the rest is the same.
      else { const both = a.filter((v: string) => b.includes(v)); expect(both).toEqual(b.filter((v: string) => a.includes(v))); expect(both.length, road.id).toBeGreaterThan(Math.max(a.length, b.length) * 0.6) }
    }
  })
})

describe('Sever roads that get free', () => {
  // A finished run on which he got so many, all of them somewhere on the way.
  const got = (s: object, road: any, n: number, seed: number, back = false) => {
    const run = startRun(s, road, back, seed)
    run.killed = Array.from({ length: n }, (_, i) => { const id = 'k' + i; run.foes.push({ id, z: (road.length * (i + 0.5)) / Math.max(1, n) }); return id })
    run.state = 'done'
    return { run, result: finishRun(s, run) }
  }
  it('count everybody he gets, whoever it was, and only when he arrives', () => {
    const s = {}
    expect(runs.map(total)).toEqual([16, 40, 20, 44, 60, 56, 36, 44, 48, 48, 72, 64])
    // The story asks for all of them on the first road, not for half.
    expect(STEPS.flatMap((v: any) => v.tasks).find((v: any) => v.key === 'clear:bor').n).toBe(total(bor))
    const lost = startRun(s, bor, false, 5)
    Object.assign(lost, { killed: ['f0', 'f1'], state: 'lost' })
    expect(finishRun(s, lost)).toBeNull()
    expect(sum(left(s, bor))).toBe(16)
    const { run, result } = got(s, bor, 7, 6)
    expect([result.killed, sum(result.left), result.freed]).toEqual([7, 9, false])
    // A finish counts once.
    const state = JSON.stringify(s)
    expect(finishRun(s, run)).toEqual(result)
    expect(JSON.stringify(s)).toBe(state)
    expect(progressOf(s, bor).been).toBe(true)
    // They fall around the landmark where he got them, also on the way back.
    const near = {}, one = startRun(near, bor, true, 9)
    one.foes.push({ id: 'x', z: bor.length - bor.groups[0].at })
    Object.assign(one, { killed: ['x'], state: 'done' })
    expect(finishRun(near, one).left).toEqual([3, 4, 4, 4])
  })

  it('get thinner with everybody who is gone, but the crowd stays a crowd to the end', async () => {
    const placed = async (dead: number) => { let n = 0; for (let seed = 1; seed <= 6; seed++, await breathe()) n += go(bor, { kind: 'good', seed, hp: 1e5, max: 1e5, s: { roads: { bor: { dead: everybody(bor).slice(0, dead) } } } }).run.foes.length; return n / 6 }
    const all = await placed(0), half = await placed(8), one = await placed(15)
    expect(half).toBeLessThan(all)
    expect(one).toBeLessThan(half)
    expect(one).toBeGreaterThan(all * 0.45)
  }, 60000)

  it('are free for ever with the last one, but this run he plays to its end: nobody makes way for him', () => {
    const s: any = { roads: { bor: { dead: everybody(bor).slice(1) } } }
    const run = startRun(s, bor, false, 3)
    while (!run.near.some((f: any) => canShoot(run, f))) stepRun(run)
    const f = run.near.find((v: any) => canShoot(run, v))
    stepRun(run, { shoot: f.id, armed: 1 })
    expect(run.free).toBe(true)
    // They go on coming for him: whoever does not look where he runs is caught as before.
    const after: string[] = []
    run.knife = 99
    while (run.state === 'run') for (const e of stepRun(run, { stab: !!run.held })) after.push(e.t)
    expect([run.state, after.includes('held')]).toEqual(['done', true])
    run.killed.length = 1
    expect(finishRun(s, run)).toMatchObject({ killed: 1, freed: true })
    expect(isClear(s, bor)).toBe(true)
    expect(startRun(s, bor, false, 99).foes).toEqual([])
    expect(trip(s, 0, 1)).toEqual({ road: null, back: false, stop: 1, free: 1 })
  })

  it('are filled again once for games from before, and places that were open stay open', () => {
    // As the first version wrote it: three or four at each of four landmarks, and no word of how many there were in all.
    const LIVED: Record<string, number[]> = { bor: [3, 3, 3, 3], farm: [3, 3, 3, 3], quarry: [3, 3, 3, 3], depot: [3, 3, 4, 3], hospital: [3, 4, 4, 4], town: [4, 4, 4, 4] }
    const old = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { v: 1, been: true, dead: ROADS[id].groups.flatMap((g: any, q: number) => Array.from({ length: LIVED[id][q] }, (_, i) => g.id + (i + 1))), queue: {} }]))
    // Whatever he had opened then is open now, on every way through the district.
    for (const [ids, places] of [[['bor'], [1, 2, 3]], [['bor', 'depot'], [1, 2, 3, 4]], [['bor', 'quarry'], [1, 2, 3, 4]], [['bor', 'quarry', 'farm'], [1, 2, 3, 4, 5, 6]], [['bor', 'quarry', 'farm', 'hospital', 'depot'], [1, 2, 3, 4, 5, 6]]] as [string[], number[]][]) {
      const q: any = { roads: old(...ids) }
      expect(returned(q), ids.join()).toBe(true)
      expect([1, 2, 3, 4, 5, 6].filter((i) => !lockOf(q, i)), ids.join()).toEqual(places)
      for (const r of runs) expect(isClear(q, r), ids.join() + r.id).toBe(false)
    }
    // The same for a game that knows the wide fields already, when the district has grown.
    const wide: any = { roads: { bor: { v: 2, of: 24, dead: Array.from({ length: 24 }, (_, i) => 'x' + i) }, quarry: { v: 2, of: 40, dead: Array.from({ length: 40 }, (_, i) => 'y' + i) } } }
    expect([4, 5, 6].filter((i) => !lockOf(wide, i))).toEqual([])
    widened(wide)
    expect([4, 5, 6].filter((i) => !lockOf(wide, i))).toEqual([4])
    // One was left on the first road: then nothing was open behind it.
    const nearly: any = { roads: old('bor') }
    nearly.roads.bor.dead.pop()
    returned(nearly)
    expect([1, 2, 3, 4, 5, 6].filter((i) => !lockOf(nearly, i))).toEqual([1])
    const s: any = { roads: old('bor', 'quarry') }
    expect(returned(s)).toBe(true)
    expect(s.fog).toBe(2)
    for (const r of runs) expect(isClear(s, r)).toBe(false)
    expect([sum(left(s, bor)), sum(left(s, quarry))]).toEqual([16, 20])
    expect([1, 2, 3, 4, 5, 6].filter((i) => !lockOf(s, i))).toEqual([1, 2, 3, 4])
    expect(progressOf(s, bor).been).toBe(true)
    // What was closed opens as before.
    s.roads.farm.dead = everybody(farm)
    expect(lockOf(s, 5)).toBeNull()
    // Somebody who has never left his yard has nothing to be told.
    expect([returned({}), returned({ roads: 'x' }), returned({ roads: { bor: {} } })]).toEqual([false, false, false])
    // If one day more or fewer live on a road, the share he has got stays.
    const more = { roads: { bor: { v: 2, of: 12, dead: ['fence1', 'fence2', 'hay1'] }, quarry: { v: 2, of: 12, dead: Array.from({ length: 12 }, (_, i) => 'x' + i) } } }
    expect([sum(left(more, bor)), isClear(more, quarry)]).toEqual([12, true])
  })

  it('lead everywhere only through the fog, until they are free', () => {
    const s: any = {}
    for (const [to, road] of [[1, bor], [2, quarry], [4, farm], [6, hospital]] as const) {
      expect(trip(s, 0, to)).toMatchObject({ road, back: false, stop: to })
      expect(trip(s, to, 0)).toMatchObject({ road, back: true, stop: 0 })
    }
    // Two dangerous roads: he comes out in between.
    expect(trip(s, 0, 3)).toMatchObject({ road: bor, back: false, stop: 1 })
    expect(trip(s, 1, 3)).toMatchObject({ road: depot, back: false, stop: 3 })
    expect(trip(s, 0, 5)).toMatchObject({ road: town, back: false, stop: 5 })
    expect(trip(s, 6, 5)).toMatchObject({ road: hospital, back: true, stop: 0 })
    expect(trip(s, 4, 1)).toMatchObject({ road: farm, back: true, stop: 0 })
    // Behind a free road the next one begins at once, and he comes out where he wanted to go.
    s.roads = cleared(bor)
    expect(trip(s, 0, 1)).toEqual({ road: null, back: false, stop: 1, free: 1 })
    expect(trip(s, 0, 3)).toMatchObject({ road: depot, back: false, stop: 3 })
    expect(trip(s, 3, 0)).toMatchObject({ road: depot, back: true, stop: 0 })
    expect(trip(s, 1, 4)).toMatchObject({ road: farm, back: false, stop: 4 })
    s.roads = cleared(...runs)
    for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) expect(trip(s, a, b).road).toBeNull()
  })

  it('open the places one after the other', () => {
    const s: any = {}, open = () => [0, 1, 2, 3, 4, 5, 6].filter((i) => !lockOf(s, i)), clear = (r: any) => { s.roads = { ...s.roads, ...cleared(r) } }
    // In the beginning there is only the forest.
    expect(open()).toEqual([0, 1])
    expect([lockOf(s, 3), firstLock(s, 3), firstLock(s, 5), firstLock(s, 1)]).toEqual([bor, bor, bor, null])
    // One zombie left on the road keeps everything closed.
    clear(bor)
    s.roads.bor.dead.pop()
    expect(open()).toEqual([0, 1])
    clear(bor)
    expect(open()).toEqual([0, 1, 2, 3])
    expect([opensWith(bor), lockOf(s, 5), firstLock(s, 5), lockOf(s, 10)]).toEqual([[2, 3, 9], farm, depot, quarry])
    clear(quarry)
    expect([open(), lockOf(s, 10)]).toEqual([[0, 1, 2, 3], null])
    clear(depot)
    expect(open()).toEqual([0, 1, 2, 3, 4])
    clear(farm)
    expect(open()).toEqual([0, 1, 2, 3, 4, 5])
    clear(town)
    expect(open()).toEqual([0, 1, 2, 3, 4, 5, 6])
    // The road to the farm could be cleared before there were locks: it stays open and leads on.
    const old = { roads: { farm: s.roads.farm } }
    expect([0, 1, 2, 3, 4, 5, 6].filter((i) => !lockOf(old, i))).toEqual([0, 1, 4, 5])
    // Every place is opened by exactly one road, and no road waits for itself.
    expect(runs.flatMap((r) => opensWith(r)).sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 9, 10, 11])
    for (const r of runs) { const seen = new Set(); for (let q = r; q?.after; q = (ROADS as any)[q.after]) { expect(seen.has(q.id)).toBe(false); seen.add(q.id) } }
  })

  it('survive a damaged save and lead as far as the airfield', () => {
    const s = { roads: { bor: { dead: ['fence1', 'nobody', 'fence1', 7, null], queue: { hay: ['hay3', 'x'], tree: null } } } }
    expect(left(s, bor)).toEqual([3, 4, 4, 4])
    // Numbers and words where lists belong.
    for (const roads of [5, 'x', [1], { bor: 7 }, { bor: 'x' }, { bor: { dead: 'fence1', of: 'many' } }, { bor: { dead: 3, of: -4 } }, { bor: null }]) expect(left({ roads }, bor)).toEqual([4, 4, 4, 4])
    expect([ROADS.air.by, isRun(ROADS.air), ROADS.air.to]).toEqual(['car', true, 12])
  })
})
