import { describe, expect, it } from 'vitest'
// @ts-ignore: plain JS game module
import { BITE, ROADS, RUN, fair, finishRun, firstLock, isClear, lockOf, opensWith, left, progressOf, startRun, stepRun, total, trip } from '../../sever/roads.js'

type Input = { dir?: number; shoot?: string | null; armed?: number }
const farm = ROADS.farm, sum = (l: number[]) => l.reduce((a, b) => a + b, 0)

// Steps aside from everybody, or shoots the groups it is told to.
function play(s: object, back: boolean, seed: number, shots: string[] = [], ammo = 6) {
  const run = startRun(s, farm, back, seed), log: string[] = []
  for (let i = 0; i < 60 * 40 && run.state === 'run'; i++) {
    const next = run.foes.find((f: any) => f.state === 'seen' || f.state === 'grab'), input: Input = { armed: ammo }
    if (next) {
      const free = next.aim ?? run.x
      if (shots.includes(next.group) && next.z - run.m < RUN.range - 0.5) input.shoot = next.id
      else if (Math.abs(next.x - run.x) < 1.3 || Math.abs(free - run.x) < 1.3) input.dir = run.x > 2.4 ? -1 : run.x < -2.4 ? 1 : next.x > run.x ? -1 : 1
    }
    for (const e of stepRun(run, input)) { log.push(e.t); if (e.t === 'shot') ammo-- }
  }
  return { run, log, ammo, result: finishRun(s, run) }
}

describe('Sever road to the farm', () => {
  it('can be run without a weapon in half a minute, and nobody is gone afterwards', () => {
    const s = {}
    for (const [i, back] of [false, true, false].entries()) {
      const { run } = play(s, back, i + 1)
      expect(run.state).toBe('done')
      expect(run.hp).toBe(100)
      expect(run.t).toBeCloseTo(farm.length / RUN.speed, 0)
      expect(left(s, farm)).toEqual([3, 3, 3, 3])
    }
    expect(progressOf(s, farm).been).toBe(true)
    expect(isClear(s, farm)).toBe(false)
  })

  it('teaches on the first trip only, afterwards a finger that never moves is no way through', () => {
    // In the clothes he wakes up in, on every road.
    const hold = (s: object, back: boolean, dir: number, seed: number, road = farm) => { const run = startRun(s, road, back, seed, { armor: 17 }); while (run.state === 'run') stepRun(run, { dir }); return run.state }
    const s: any = {}
    expect(startRun(s, farm, false, 1).foes.find((f: any) => f.group === 'fence').aim).toBe(0)
    play(s, false, 1)
    for (let seed = 1; seed <= 40; seed++) for (const back of [false, true]) for (const dir of [-1, 1]) expect(hold(s, back, dir, seed)).toBe('lost')
    for (const road of (Object.values(ROADS) as any[]).filter((r) => r.by === 'foot')) for (let seed = 1; seed <= 12; seed++) for (const back of [false, true]) for (const dir of [-1, 1]) expect(hold({ roads: { [road.id]: { been: true } } }, back, dir, seed, road), road.id + back + dir).toBe('lost')
  })

  it('lets a hasty player through who only taps once per zombie', () => {
    const luck = (a: number) => () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff }
    const arrives = (shortest: number, longest: number) => {
      let ok = 0
      for (let seed = 1; seed <= 400; seed++) {
        const r = luck(seed * 7919), s = { roads: { farm: { been: true } } }, run = startRun(s, farm, seed % 2 === 0, seed), taps = new Map<string, any>()
        while (run.state === 'run') {
          let dir = 0
          for (const f of run.foes) {
            if (f.state !== 'seen' && f.state !== 'grab') continue
            const tap = taps.get(f.id) ?? { at: run.t + 0.4 + r() * 0.4, len: shortest + r() * (longest - shortest), dir: 0 }
            taps.set(f.id, tap)
            if (run.t < tap.at) continue
            // Away from him, unless the edge of the road is there.
            tap.dir ||= run.x > 2.4 ? -1 : run.x < -2.4 ? 1 : f.x > run.x ? -1 : 1
            if (run.t < tap.at + tap.len) dir = tap.dir
          }
          stepRun(run, { dir })
        }
        ok += run.state === 'done' ? 1 : 0
      }
      return ok / 400
    }
    expect(arrives(0.3, 0.9)).toBeGreaterThan(0.8)
    expect(arrives(0.2, 0.5)).toBeGreaterThan(0.35)
  })

  it('is free after three exact runs with a weapon', () => {
    const s = {}, all = farm.groups.map((g: any) => g.id), counts = [true, false, true].map((back, i) => { play(s, back, 10 + i, all); return sum(left(s, farm)) })
    expect(counts).toEqual([8, 4, 0])
    expect(isClear(s, farm)).toBe(true)
    expect(startRun(s, farm, false, 99).foes).toEqual([])
  })

  it('keeps the one who was passed at the hay, and only him', () => {
    const s = {}
    play(s, true, 1, ['fence', 'hay', 'tree', 'cart'])
    play(s, false, 2, ['fence', 'tree', 'cart'])
    expect(left(s, farm)).toEqual([1, 2, 1, 1])
    play(s, true, 3, ['fence', 'hay', 'tree', 'cart'])
    expect(left(s, farm)).toEqual([0, 1, 0, 0])
    const last = startRun(s, farm, false, 4)
    expect(last.foes.map((f: any) => f.group)).toEqual(['hay'])
    expect(play(s, false, 4, ['hay']).result.freed).toBe(true)
    expect(isClear(s, farm)).toBe(true)
  })

  it('sends somebody else after one was passed', () => {
    const s = {}, first = startRun(s, farm, false, 1).foes.map((f: any) => f.id)
    play(s, false, 1)
    const second = startRun(s, farm, false, 2).foes.map((f: any) => f.id)
    expect(second.some((id: string) => first.includes(id))).toBe(false)
  })

  it('counts nothing when the run is lost or left, and a finish only once', () => {
    const s = {}, run = startRun(s, farm, false, 5)
    while (run.state === 'run') { const f = run.foes.find((o: any) => o.state === 'grab'); stepRun(run, { dir: f ? Math.sign(f.x - run.x) : 0, shoot: run.foes[0].id, armed: 1 }) }
    expect(run.state).toBe('lost')
    expect(run.killed.length).toBe(1)
    expect(finishRun(s, run)).toBeNull()
    expect(sum(left(s, farm))).toBe(total(farm))

    const won = play(s, false, 6, ['fence'])
    const state = JSON.stringify(s)
    expect(finishRun(s, won.run)).toEqual(won.result)
    expect(JSON.stringify(s)).toBe(state)
  })

  it('is lost when the last bit of health goes on the very last step', () => {
    const run = startRun({}, farm, false, 7), f = run.foes.at(-1)
    Object.assign(run, { m: farm.length - 0.05, hp: 1 })
    run.foes.slice(0, -1).forEach((o: any) => { o.state = 'past' })
    Object.assign(f, { state: 'grab', z: farm.length, x: 0, aim: 0 })
    expect(stepRun(run).map((e: any) => e.t)).toEqual(['hurt', 'lost'])
    expect(run.state).toBe('lost')
  })

  it('takes health when he runs into somebody, less through armour, then leaves him a second', () => {
    const meet = (hero: object) => {
      const run = startRun({}, farm, false, 7, hero)
      let hurt = 0
      while (run.state === 'run' && run.m < 40) hurt += stepRun(run, { dir: Math.sign(run.foes[0].x - run.x) * (Math.abs(run.foes[0].x - run.x) > 0.1 ? 1 : 0) }).filter((e: any) => e.t === 'hurt').length
      expect(hurt).toBe(1)
      return { hp: run.hp, bite: BITE[run.foes[0].look] }
    }
    const bare = meet({ hp: 80, max: 120 })
    expect(bare.hp).toBe(80 - bare.bite)
    expect(meet({ hp: 80, max: 120, armor: 50 }).hp).toBe(80 - bare.bite / 2)
    // Whoever bites on these roads is known, and nobody kills a healthy hero with one bite.
    for (const r of Object.values(ROADS) as any[]) for (const g of r.groups) for (const k of g.look) { expect(BITE[k], k).toBeGreaterThan(20); expect(BITE[k], k).toBeLessThan(60) }
  })

  it('lets everybody bite as he looks, also the fourth one at a landmark', () => {
    for (const road of Object.values(ROADS) as any[]) for (const g of road.groups) {
      expect(g.look.length, road.id + ' ' + g.id).toBe(g.n)
      const s = {}, seen: string[] = []
      for (let i = 0; i < g.n; i++) {
        const run = startRun(s, road, false, i + 1), f = run.foes.find((o: any) => o.group === g.id)
        seen.push(f.look)
        Object.assign(run, { state: 'done', killed: [f.id] })
        finishRun(s, run)
      }
      expect(seen.sort()).toEqual([...g.look].sort())
    }
  })

  it('lets a hero of iron health get up once', () => {
    const run = startRun({}, farm, false, 7, { hp: 5, max: 120, rise: true }), f = run.foes[0], log: string[] = []
    const bitten = () => { run.held = { id: f.id, t: RUN.hold }; log.push(...stepRun(run).map((e: any) => e.t)) }
    bitten()
    expect([run.hp, run.state]).toEqual([60, 'run'])
    run.hp = 5
    bitten()
    expect([run.hp, run.state]).toEqual([0, 'lost'])
    expect(log).toEqual(['hurt', 'rise', 'hurt', 'lost'])
  })

  it('saves him once with the knife, and only if he uses it in time', () => {
    const into = (run: any, stab: boolean, to: number) => {
      const log: string[] = []
      while (run.state === 'run' && run.m < to) {
        const f = run.foes.find((o: any) => o.state === 'seen' || o.state === 'grab')
        for (const e of stepRun(run, { dir: f && Math.abs(f.x - run.x) > 0.15 ? Math.sign(f.x - run.x) : 0, stab: stab && run.held?.t > 0.4 })) log.push(e.t)
      }
      return log.filter((t) => ['held', 'stab', 'hurt'].includes(t))
    }
    const saved = startRun({}, farm, false, 7, { knife: true })
    expect(into(saved, true, 40)).toEqual(['held', 'stab'])
    expect([saved.hp, saved.knife, saved.killed]).toEqual([100, 0, [saved.foes[0].id]])
    // The next one finds him without a knife.
    expect(into(saved, true, 70)).toEqual(['hurt'])
    expect(saved.hp).toBe(100 - BITE[saved.foes[1].look])

    const slow = startRun({}, farm, false, 7, { knife: true })
    expect(into(slow, false, 40)).toEqual(['held', 'hurt'])
    expect([slow.hp, slow.knife, slow.killed.length]).toEqual([100 - BITE[slow.foes[0].look], 1, 0])
    expect(into(startRun({}, farm, false, 7), true, 40)).toEqual(['hurt'])
  })

  it('heals with a bandage, one at a time and never more than he has room for', () => {
    const run = startRun({}, farm, false, 5), step = (input: object) => stepRun(run, input).map((e: any) => e.t)
    expect(step({ heal: 25 })).toEqual([])
    run.hp = 40
    expect(step({ heal: 25 })).toEqual(['heal'])
    expect(run.hp).toBe(65)
    // The next one has to wait a moment, so a nervous finger does not waste it.
    expect(step({ heal: 25 })).toEqual([])
    for (let t = 0; t < RUN.salve + 0.1; t += RUN.step) step({})
    expect(step({ heal: 60 })).toEqual(['heal'])
    expect(run.hp).toBe(100)
    // In the grip only the knife helps.
    run.hp = 10
    run.balm = 0
    run.held = { id: run.foes[0].id, t: 0 }
    expect(step({ heal: 60 })).toEqual([])
    expect(run.hp).toBe(10)
  })

  it('stands still in the grip, whatever he presses', () => {
    const run = startRun({}, farm, false, 7, { knife: true })
    while (!run.held) stepRun(run, { dir: Math.abs(run.foes[0].x - run.x) > 0.15 ? Math.sign(run.foes[0].x - run.x) : 0 })
    const at = [run.m, run.x]
    for (let i = 0; i < 30; i++) stepRun(run, { dir: 1, shoot: run.foes[0].id, armed: 6 })
    expect([run.m, run.x, run.shots]).toEqual([...at, 0])
  })

  it('never lets him run through a zombie between two pictures', () => {
    const run = startRun({}, farm, false, 7)
    let hurt = 0
    // Ten pictures a second and slower still touch.
    while (run.state === 'run' && run.m < 40) hurt += stepRun(run, { dir: Math.abs(run.foes[0].x - run.x) > 0.3 ? Math.sign(run.foes[0].x - run.x) : 0 }, 0.35).filter((e: any) => e.t === 'hurt').length
    expect(hurt).toBe(1)
  })

  it('shoots only who can be seen, one round each and not too fast', () => {
    const run = startRun({}, farm, true, 8), [a] = run.foes
    expect(stepRun(run, { shoot: a.id, armed: 6 })).toEqual([])
    while (a.z - run.m > RUN.range - 0.1) stepRun(run)
    expect(stepRun(run, { shoot: a.id, armed: 0 }).some((e: any) => e.t === 'shot')).toBe(false)
    expect(stepRun(run, { shoot: a.id, armed: 6 }).some((e: any) => e.t === 'shot')).toBe(true)
    expect(stepRun(run, { shoot: a.id, armed: 5 })).toEqual([])
    expect([run.shots, run.killed.length]).toEqual([1, 1])
  })

  it('always leaves a way around', () => {
    for (let seed = 1; seed < 60; seed++) for (const back of [false, true]) {
      const run = startRun({}, farm, back, seed)
      while (run.state === 'run') {
        const before = run.foes.filter((f: any) => f.state === 'seen')
        stepRun(run, { dir: [-1, 0, 1][Math.floor(run.t / 0.7 + seed) % 3] })
        for (const f of before) if (f.state === 'grab') expect(fair(run.x, [{ x: f.x + Math.max(-1.56, Math.min(1.56, f.aim - f.x)) }], (f.z - run.m) / RUN.speed), `seed ${seed} ${f.group}`).toBe(true)
        run.hp = run.max
      }
    }
  })

  it('leads everywhere only through the fog, until a road is free', () => {
    const s = {}, { bor, quarry, depot, hospital, town } = ROADS as any
    const clear = (...list: any[]) => Object.assign(s, { roads: { ...(s as any).roads, ...Object.fromEntries(list.map((r) => [r.id, { dead: r.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) }])) } })
    for (const [to, road] of [[1, bor], [2, quarry], [4, farm], [6, hospital]] as const) {
      expect(trip(s, 0, to)).toMatchObject({ road, back: false, stop: to })
      expect(trip(s, to, 0)).toMatchObject({ road, back: true, stop: 0 })
    }
    // Two dangerous roads: he comes out in between.
    expect(trip(s, 0, 3)).toMatchObject({ road: bor, back: false, stop: 1 })
    expect(trip(s, 1, 3)).toMatchObject({ road: depot, back: false, stop: 3 })
    expect(trip(s, 0, 5)).toMatchObject({ road: hospital, back: false, stop: 6 })
    expect(trip(s, 6, 5)).toMatchObject({ road: town, back: false, stop: 5 })
    expect(trip(s, 4, 1)).toMatchObject({ road: farm, back: true, stop: 0 })
    // Behind a free road the next one begins at once, and he comes out where he wanted to go.
    clear(bor)
    expect(trip(s, 0, 1)).toEqual({ road: null, back: false, stop: 1, free: 1 })
    expect(trip(s, 0, 3)).toMatchObject({ road: depot, back: false, stop: 3 })
    expect(trip(s, 3, 0)).toMatchObject({ road: depot, back: true, stop: 0 })
    expect(trip(s, 1, 4)).toMatchObject({ road: farm, back: false, stop: 4 })
    clear(quarry, depot, farm, hospital, town)
    for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) expect(trip(s, a, b).road).toBeNull()
  })

  it('opens the places one after the other, each with a road that is free', () => {
    const s = {}, { bor, quarry, hospital } = ROADS as any, open = () => [0, 1, 2, 3, 4, 5, 6].filter((i) => !lockOf(s, i))
    const clear = (r: any) => Object.assign(s, { roads: { ...(s as any).roads, [r.id]: { dead: r.groups.flatMap((g: any) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1))) } } })
    // In the beginning there is only the forest.
    expect(open()).toEqual([0, 1])
    expect([lockOf(s, 3), firstLock(s, 3), firstLock(s, 5), firstLock(s, 1)]).toEqual([bor, bor, bor, null])
    // One zombie left on the road keeps everything closed.
    clear(bor)
    ;(s as any).roads.bor.dead.pop()
    expect(open()).toEqual([0, 1])
    clear(bor)
    expect(open()).toEqual([0, 1, 2, 3])
    expect([opensWith(bor), lockOf(s, 5), firstLock(s, 5)]).toEqual([[2, 3], hospital, quarry])
    clear(quarry)
    expect(open()).toEqual([0, 1, 2, 3, 4])
    clear(farm)
    expect(open()).toEqual([0, 1, 2, 3, 4, 6])
    clear(hospital)
    expect(open()).toEqual([0, 1, 2, 3, 4, 5, 6])
    // The road to the farm could be cleared before there were locks: it stays open and leads on.
    const old = { roads: { farm: (s as any).roads.farm } }
    expect([0, 1, 2, 3, 4, 5, 6].filter((i) => !lockOf(old, i))).toEqual([0, 1, 4, 6])
    // Every place is opened by exactly one road, and no road waits for itself.
    const all = Object.values(ROADS).filter((r: any) => r.by === 'foot') as any[]
    expect(all.flatMap((r) => opensWith(r)).sort()).toEqual([2, 3, 4, 5, 6])
    for (const r of all) { const seen = new Set(); for (let q = r; q?.after; q = (ROADS as any)[q.after]) { expect(seen.has(q.id)).toBe(false); seen.add(q.id) } }
  })

  it('survives a damaged save and does not know a road beyond the motorcycle', () => {
    const s = { roads: { farm: { dead: ['fence1', 'nobody', 'fence1'], queue: { hay: ['hay3', 'x'], tree: null } } } }
    expect(left(s, farm)).toEqual([2, 3, 3, 3])
    expect(progressOf(s, farm).queue.hay[0]).toBe('hay3')
    // Numbers and words where lists belong.
    for (const roads of [5, 'x', [1], { farm: 7 }, { farm: 'x' }, { farm: { dead: 'fence1', queue: 'hay' } }, { farm: { dead: 3, queue: { hay: 'hay1', cart: 9 } } }]) expect(left({ roads }, farm)).toEqual([3, 3, 3, 3])
    expect(ROADS.air.by).toBe('bike')
    expect(ROADS.air.needs[0]).toBe('Мотоцикл')
  })
})
